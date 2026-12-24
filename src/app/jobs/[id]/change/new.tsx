import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { PhotoStrip } from '@/components/PhotoStrip';
import { Card, ErrorText, Field, FormKeyboard, LoadingState, MissingState, Money, PrimaryButton, Screen, SecondaryButton, Subtitle, useRevealFormError } from '@/components/ui';
import { addChangeOrderPhoto, createChangeOrder, getJob, getQuoteForJob } from '@/db/repository';
import { applyHst, formatCad, parseMoneyInput } from '@/domain/money';
import { canCreateChangeOrder } from '@/domain/quoteSign';
import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

function ViewlessPreview({
  before,
  hst,
  after,
  color,
  muted,
}: {
  before: string;
  hst: string;
  after: string;
  color: string;
  muted: string;
}) {
  return (
    <>
      <Subtitle>Running-total impact after the customer signs</Subtitle>
      <Money style={{ color: muted }}>Before HST {before}</Money>
      <Money style={{ color: muted }}>HST {hst}</Money>
      <Money style={{ color, fontWeight: '800', fontSize: 18 }}>Change total {after}</Money>
    </>
  );
}

export default function NewChangeOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const { refresh } = useAppState();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [delta, setDelta] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [hstEnabled, setHstEnabled] = useState(true);
  const [quoteSigned, setQuoteSigned] = useState(false);
  const [jobMissing, setJobMissing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const scrollRef = useRevealFormError(error);
  const theme = useTheme();
  const deltaCents = parseMoneyInput(delta);
  const preview = deltaCents === null ? null : applyHst(deltaCents, hstEnabled);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const job = await getJob(db, id);
        const quote = await getQuoteForJob(db, id);
        setJobMissing(!job);
        if (job) setHstEnabled(job.hstEnabled);
        setQuoteSigned(canCreateChangeOrder(quote));
        setLoadError('');
      } catch {
        setLoadError('Could not load this job on this device. Try again.');
      } finally {
        setLoaded(true);
      }
    })();
  }, [db, id, reloadKey]);

  async function save(next: 'draft' | 'sign') {
    if (!id || !title.trim()) {
      setError('Give the change a short title the customer will recognize.');
      return;
    }
    const priceDeltaCents = parseMoneyInput(delta);
    if (priceDeltaCents === null) {
      setError('Enter a positive extra or a negative credit, in Canadian dollars.');
      return;
    }
    try {
      const order = await createChangeOrder(db, {
        jobId: id,
        title: title.trim(),
        description: description.trim(),
        priceDeltaCents,
      });
      for (const uri of photos) {
        await addChangeOrderPhoto(db, order.id, uri);
      }
      refresh();
      router.replace(next === 'sign' ? `/jobs/${id}/sign/${order.id}` : `/jobs/${id}/change/${order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this change order.');
    }
  }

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

  if (!loaded) {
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

  if (jobMissing) {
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

  if (!quoteSigned) {
    return (
      <Screen>
        <MissingState
          title="Sign the quote first"
          body="Change orders attach to a signed quote so the extra stays easy to prove."
          actionLabel="Back to job"
          onPress={() => router.replace(`/jobs/${id}`)}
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
          contentContainerStyle={{ gap: 12, paddingBottom: 72 }}
          keyboardShouldPersistTaps="handled">
          <Subtitle>Write the extra or credit in plain language, then add photos before asking for a signature.</Subtitle>
          <Card>
            <Field
              label="What changed"
              hint="Example: Extra pot lights in the kitchen"
              value={title}
              onChangeText={(value) => {
                setTitle(value);
                setError('');
              }}
              placeholder="Extra pot lights in the kitchen"
            />
            <Field
              label="Details for the customer"
              value={description}
              onChangeText={setDescription}
              multiline
              placeholder="What the customer should see on the proof"
              style={{ minHeight: 64, textAlignVertical: 'top' }}
            />
            <Field
              label="Price difference before HST (C$)"
              hint="Use a minus sign for a credit, such as -150."
              value={delta}
              onChangeText={(value) => {
                setDelta(value);
                setError('');
              }}
              keyboardType="numbers-and-punctuation"
              placeholder="165 or -150"
            />
            {preview ? (
              <ViewlessPreview
                before={formatCad(preview.subtotalCents)}
                hst={hstEnabled ? formatCad(preview.hstCents) : 'Not applied'}
                after={formatCad(preview.totalCents)}
                color={theme.ink}
                muted={theme.textSecondary}
              />
            ) : (
              <Subtitle>
                If Ontario HST is on, 13% is added to this amount in the job running total after the customer signs.
              </Subtitle>
            )}
          </Card>
          <PhotoStrip uris={photos} onAdd={(uri) => setPhotos((current) => [...current, uri])} />
        </ScrollView>
        <View style={{ gap: 8, paddingTop: 8, paddingBottom: 12, flexShrink: 0 }}>
          <ErrorText>{error}</ErrorText>
          <PrimaryButton label="Save and get signature" icon="create-outline" onPress={() => save('sign')} />
          <SecondaryButton label="Save draft change order" icon="save-outline" onPress={() => save('draft')} />
        </View>
      </FormKeyboard>
    </Screen>
  );
}
