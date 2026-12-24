import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';

import { PhotoStrip } from '@/components/PhotoStrip';
import { Card, ErrorText, Field, Money, Pill, PrimaryButton, Screen, SecondaryButton, Subtitle } from '@/components/ui';
import { getJob, getQuoteForJob, listPriceItems, saveQuote } from '@/db/repository';
import { isQuoteLocked } from '@/domain/quoteSign';
import { notice } from '@/services/notice';
import { formatCad } from '@/domain/money';
import type { QuoteDraft } from '@/domain/types';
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
  const canGenerate = Boolean(notes.trim() || photos.length > 0 || voiceUri);

  useEffect(() => {
    AudioModule.requestRecordingPermissionsAsync();
    setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
  }, []);

  async function toggleRecord() {
    if (recorderState.isRecording) {
      await recorder.stop();
      setVoiceUri(recorder.uri ?? null);
      return;
    }
    await recorder.prepareToRecordAsync();
    recorder.record();
  }

  async function generate() {
    if (!canGenerate) {
      setError('Add a voice note, typed notes, or at least one photo before generating a draft.');
      return;
    }
    setError('');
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
  }

  async function applyDraft() {
    if (!id || !draft) return;
    const existing = await getQuoteForJob(db, id);
    if (isQuoteLocked(existing)) {
      notice('Quote locked', 'This quote is signed and cannot be replaced.');
      return;
    }
    const job = await getJob(db, id);
    await saveQuote(
      db,
      id,
      job?.hstEnabled ?? true,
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
    refresh();
    router.replace(`/jobs/${id}/quote`);
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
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
          {voiceUri ? <Text style={{ color: theme.textSecondary }}>Voice note saved on this phone.</Text> : null}
          <Field
            label="Typed notes"
            hint="Useful if the site is too loud for a voice note."
            value={notes}
            onChangeText={setNotes}
            multiline
            style={{ minHeight: 96, textAlignVertical: 'top' }}
          />
          <PhotoStrip uris={photos} onAdd={(uri) => setPhotos((current) => [...current, uri])} />
        </Card>
        <ErrorText>{error}</ErrorText>
        <PrimaryButton
          label="Generate editable draft"
          icon="sparkles-outline"
          disabled={!canGenerate}
          onPress={generate}
        />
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
            <PrimaryButton label="Review and edit quote" icon="arrow-forward" onPress={applyDraft} />
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
