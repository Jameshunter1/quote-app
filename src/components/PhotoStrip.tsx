import { Image } from 'expo-image';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { pickFromLibrary, takePhoto } from '@/services/photos';
import { SecondaryButton } from './ui';

export function PhotoStrip({
  uris,
  onAdd,
  locked,
}: {
  uris: string[];
  onAdd: (uri: string) => Promise<void> | void;
  locked?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);

  async function add(fromCamera: boolean) {
    try {
      setError(null);
      const uri = fromCamera ? await takePhoto() : await pickFromLibrary();
      if (uri) {
        await onAdd(uri);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not attach photo');
    }
  }

  return (
    <View style={styles.wrap}>
      <ScrollView horizontal contentContainerStyle={styles.row}>
        {uris.map((uri) => (
          <Image key={uri} source={{ uri }} style={styles.photo} contentFit="cover" />
        ))}
      </ScrollView>
      {locked ? null : (
        <View style={styles.actions}>
          <SecondaryButton label="Take photo" onPress={() => add(true)} />
          <SecondaryButton label="Choose photo" onPress={() => add(false)} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  row: { gap: 8 },
  photo: { width: 112, height: 112, borderRadius: 8, backgroundColor: '#E5E7EB' },
  actions: { gap: 8 },
  error: { color: '#991B1B', fontWeight: '700' },
});
