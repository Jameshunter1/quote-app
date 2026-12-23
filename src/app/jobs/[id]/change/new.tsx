import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ScrollView, Text } from 'react-native';

import { PhotoStrip } from '@/components/PhotoStrip';
import { Field, PrimaryButton, Screen, Subtitle } from '@/components/ui';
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
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 40 }}>
        <Subtitle>Log the extra or credit with photos before asking the customer to sign.</Subtitle>
        <Field label="Title" value={title} onChangeText={setTitle} />
        <Field
          label="Description"
          value={description}
          onChangeText={setDescription}
          multiline
          style={{ minHeight: 96, textAlignVertical: 'top' }}
        />
        <Field
          label="Price difference before HST (C$, use - for a credit)"
          value={delta}
          onChangeText={setDelta}
          keyboardType="numbers-and-punctuation"
        />
        <Text>If Ontario HST is on, 13% is added to this amount in the job running total.</Text>
        <PhotoStrip uris={photos} onAdd={(uri) => setPhotos((current) => [...current, uri])} />
        {error ? <Text style={{ color: '#991B1B', fontWeight: '700' }}>{error}</Text> : null}
        <PrimaryButton label="Save draft change order" onPress={save} />
      </ScrollView>
    </Screen>
  );
}
