import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { PhotoStrip } from '@/components/PhotoStrip';
import { Card, ErrorText, Field, Money, PrimaryButton, Screen, SecondaryButton, Subtitle } from '@/components/ui';
import { addChangeOrderPhoto, createChangeOrder, getJob } from '@/db/repository';
import { applyHst, formatCad, parseMoneyInput } from '@/domain/money';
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
  const theme = useTheme();
  const deltaCents = parseMoneyInput(delta);
  const preview = deltaCents === null ? null : applyHst(deltaCents, hstEnabled);

  useEffect(() => {
    if (!id) return;
    getJob(db, id).then((job) => {
      if (job) setHstEnabled(job.hstEnabled);
    });
  }, [db, id]);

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
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
          contentContainerStyle={{ gap: 16, paddingBottom: 20 }}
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
              style={{ minHeight: 80, textAlignVertical: 'top' }}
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
        <View style={{ gap: 8, paddingTop: 8, paddingBottom: 16, flexShrink: 0 }}>
          <ErrorText>{error}</ErrorText>
          <PrimaryButton label="Save and get signature" icon="create-outline" onPress={() => save('sign')} />
          <SecondaryButton label="Save draft change order" icon="save-outline" onPress={() => save('draft')} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
