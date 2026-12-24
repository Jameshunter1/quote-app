import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';

import { PhotoStrip } from '@/components/PhotoStrip';
import { Card, ErrorText, Field, PrimaryButton, Screen, Subtitle } from '@/components/ui';
import { addChangeOrderPhoto, createChangeOrder } from '@/db/repository';
import { parseMoneyInput } from '@/domain/money';
import { useAppState } from '@/store/AppState';

export default function NewChangeOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const { refresh } = useAppState();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [delta, setDelta] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState('');

  async function save() {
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
    router.replace(`/jobs/${id}/change/${order.id}`);
  }

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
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
            />
            <Field
              label="Details for the customer"
              value={description}
              onChangeText={setDescription}
              multiline
              style={{ minHeight: 96, textAlignVertical: 'top' }}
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
            />
            <Subtitle>
              If Ontario HST is on, 13% is added to this amount in the job running total after the customer signs.
            </Subtitle>
          </Card>
          <PhotoStrip uris={photos} onAdd={(uri) => setPhotos((current) => [...current, uri])} />
          <ErrorText>{error}</ErrorText>
          <PrimaryButton label="Save draft change order" icon="save-outline" onPress={save} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
