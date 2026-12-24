import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { PhotoStrip } from '@/components/PhotoStrip';
import { Card, ErrorText, Field, FormKeyboard, LoadingState, MissingState, Money, Pill, PrimaryButton, Screen, SecondaryButton, Subtitle, useRevealFormError } from '@/components/ui';
import { getJob, getQuoteForJob, listPriceItems, saveQuote } from '@/db/repository';
import { isQuoteLocked } from '@/domain/quoteSign';
import { notice } from '@/services/notice';
import { formatCad } from '@/domain/money';
import type { Job, QuoteDraft } from '@/domain/types';
import { quoteDraftService } from '@/services/aiDraft';
import { readSyncEnvironment } from '@/services/syncEngine';
import { useAppState } from '@/store/AppState';
import { useTheme } from '@/hooks/use-theme';

export default function AiDraftScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const theme = useTheme();
  const { refresh } = useAppState();
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, directory: 'document' });
  const recorderState = useAudioRecorderState(recorder);
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [voiceUri, setVoiceUri] = useState<string | null>(null);
  const [draft, setDraft] = useState<QuoteDraft | null>(null);
  const [error, setError] = useState('');
  const [job, setJob] = useState<Job | null>(null);
  const [quoteLocked, setQuoteLocked] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const scrollRef = useRevealFormError(error);
  const canGenerate = Boolean(notes.trim() || photos.length > 0 || voiceUri);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const nextJob = await getJob(db, id);
        const quote = await getQuoteForJob(db, id);
        setJob(nextJob);
        setQuoteLocked(isQuoteLocked(quote));
        if (nextJob?.notes) {
          setNotes(nextJob.notes);
        }
        setLoadError('');
      } catch {
        setLoadError('Could not load this job on this device. Try again.');
      } finally {
        setLoaded(true);
      }
    })();
  }, [db, id, reloadKey]);

  async function toggleRecord() {
    if (recorderState.isRecording) {
      await recorder.stop();
      setVoiceUri(recorder.uri ?? null);
      return;
    }
    const permission = await AudioModule.requestRecordingPermissionsAsync();
    if (!permission.granted) {
      setError('Allow microphone access to record a voice note.');
      return;
    }
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
  }

  async function generate() {
    if (!canGenerate) {
      setError('Add a voice note, typed notes, or at least one photo before generating a draft.');
      return;
    }
    setError('');
    try {
      const env = await readSyncEnvironment();
      const priceItems = await listPriceItems(db);
      const next = await quoteDraftService.generateDraft({
        notes,
        photoCount: photos.length,
        voiceNoteUri: voiceUri,
        priceItems,
        isOnline: env.isOnline,
      });
      setDraft(next);
    } catch {
      setError('Could not build a draft. Try again.');
    }
  }

  async function applyDraft() {
    if (!id || !draft) return;
    const existing = await getQuoteForJob(db, id);
    if (isQuoteLocked(existing)) {
      notice('Quote locked', 'This quote is signed and cannot be replaced.');
      return;
    }
    if (!job) {
      notice('Job not found', 'This job is no longer on this device.');
      return;
    }
    try {
      await saveQuote(
        db,
        id,
        job.hstEnabled,
        draft.notes,
        draft.lines.map((line, index) => ({
          priceItemId: null,
          name: line.name,
          unit: line.unit,
          quantity: line.quantity,
          unitPriceCents: line.unitPriceCents,
          sortOrder: index,
        })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this draft.');
      return;
    }
    refresh();
    router.replace(`/jobs/${id}/quote`);
  }

  if (!id || (!loaded && !job)) {
    if (!id) {
      return (
        <Screen>
          <MissingState
            title="Job not found"
            body="This job is no longer on this device."
            actionLabel="Back to jobs"
            onPress={() => router.replace('/')}
          />
        </Screen>
      );
    }
    return (
      <Screen>
        <LoadingState label="Loading job…" />
      </Screen>
    );
  }

  if (loadError) {
    return (
      <Screen>
        <MissingState
          title="Job could not load"
          body={loadError}
          actionLabel="Back to job"
          onPress={() => router.replace(`/jobs/${id}`)}
          onRetry={() => {
            setLoaded(false);
            setLoadError('');
            setReloadKey((value) => value + 1);
          }}
        />
      </Screen>
    );
  }

  if (!job) {
    return (
      <Screen>
        <MissingState
          title="Job not found"
          body="This job is no longer on this device."
          actionLabel="Back to jobs"
          onPress={() => router.replace('/')}
        />
      </Screen>
    );
  }

  if (quoteLocked) {
    return (
      <Screen>
        <MissingState
          title="Quote already signed"
          body="This quote is locked, so a new draft cannot replace it."
          actionLabel="Back to job"
          onPress={() => router.replace(`/jobs/${job.id}`)}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <FormKeyboard withHeader>
        <ScrollView
          ref={scrollRef}
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
          contentContainerStyle={{ gap: 16, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled">
          <Subtitle>
            Talk through the job or type notes. If you are offline, SiteProof still builds an editable draft from your notes
            and price list.
          </Subtitle>
          <Card>
            <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18 }}>1. Capture the job</Text>
            <Subtitle>Use any one of voice, notes, or photos. Offline drafts still use your price list.</Subtitle>
            <SecondaryButton
              label={recorderState.isRecording ? 'Stop voice note' : voiceUri ? 'Re-record voice note' : 'Record voice note'}
              icon={recorderState.isRecording ? 'stop-circle-outline' : 'mic-outline'}
              onPress={toggleRecord}
            />
            {voiceUri ? <Text style={{ color: theme.textSecondary }}>Voice note saved on this device.</Text> : null}
            <Field
              label="Typed notes"
              hint="Useful if the site is too loud for a voice note."
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="Describe the work, materials, and access"
              style={{ minHeight: 96, textAlignVertical: 'top' }}
            />
          </Card>
          <PhotoStrip uris={photos} onAdd={(uri) => setPhotos((current) => [...current, uri])} />
          {draft ? (
            <Card>
              <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18 }}>2. Review the draft</Text>
              <Pill
                label={draft.source === 'local-fallback' ? 'Local draft' : 'AI draft'}
                icon={draft.source === 'local-fallback' ? 'phone-portrait-outline' : 'sparkles-outline'}
                tone={draft.source === 'local-fallback' ? 'warning' : 'success'}
              />
              <Text style={{ color: theme.textSecondary }}>{draft.transcript}</Text>
              {draft.lines.map((line) => (
                <Money key={`${line.name}-${line.unit}`} style={{ color: theme.text }}>
                  {line.quantity} {line.unit} · {line.name} · {formatCad(line.unitPriceCents)}
                </Money>
              ))}
            </Card>
          ) : null}
        </ScrollView>
        <View style={{ gap: 8, paddingTop: 8, paddingBottom: 16, flexShrink: 0 }}>
          <ErrorText>{error}</ErrorText>
          {draft ? (
            <PrimaryButton label="Review and edit quote" icon="arrow-forward" onPress={applyDraft} />
          ) : (
            <PrimaryButton
              label="Generate editable draft"
              icon="sparkles-outline"
              disabled={!canGenerate}
              onPress={generate}
            />
          )}
        </View>
      </FormKeyboard>
    </Screen>
  );
}
