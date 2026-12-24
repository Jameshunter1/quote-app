import { Image } from 'expo-image';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { SecondaryButton } from '@/components/ui';
import { pickFromLibrary, takePhoto } from '@/services/photos';
import { useTheme } from '@/hooks/use-theme';

export function PhotoStrip({
  uris,
  onAdd,
  locked,
}: {
  uris: string[];
  onAdd: (uri: string) => Promise<void> | void;
  locked?: boolean;
}) {
  const theme = useTheme();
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
      {uris.length === 0 && locked ? (
        <View style={[styles.empty, { borderColor: theme.border, backgroundColor: theme.cardFrom }]}>
          <Icon name="images-outline" size={22} color={theme.textSecondary} />
          <Text style={{ color: theme.textSecondary, fontWeight: '600', textAlign: 'center' }}>
            No photos on this record.
          </Text>
        </View>
      ) : uris.length === 0 ? (
        <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>
          No photos yet. Add site photos so the work is easy to prove later.
        </Text>
      ) : null}
      {locked ? null : (
        <View style={styles.actions}>
          <View style={styles.action}>
            <SecondaryButton compact label="Take photo" icon="camera-outline" onPress={() => add(true)} />
          </View>
          <View style={styles.action}>
            <SecondaryButton compact label="Choose photo" icon="images-outline" onPress={() => add(false)} />
          </View>
        </View>
      )}
      {uris.length === 0 ? null : (
        <ScrollView horizontal contentContainerStyle={styles.row}>
          {uris.map((uri) => (
            <Image
              key={uri}
              source={{ uri }}
              style={[styles.photo, { backgroundColor: theme.surfaceMuted }]}
              contentFit="cover"
            />
          ))}
        </ScrollView>
      )}
      {error ? <Text style={[styles.error, { color: theme.text }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  row: { gap: 10 },
  photo: { width: 120, height: 120, borderRadius: 12 },
  empty: {
    minHeight: 76,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 8,
  },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, minWidth: 0 },
  error: { fontWeight: '700' },
});
