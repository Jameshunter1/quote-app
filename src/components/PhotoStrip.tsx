import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { pickFromLibrary, takePhoto } from '@/services/photos';
import { useTheme } from '@/hooks/use-theme';

export function PhotoStrip({
  uris,
  onAdd,
  locked,
  emptyLabel = 'Add photos so the work is easy to prove later.',
}: {
  uris: string[];
  onAdd: (uri: string) => Promise<void> | void;
  locked?: boolean;
  emptyLabel?: string;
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
      {uris.length === 0 ? (
        <View style={[styles.empty, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
          <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>
            {locked ? 'No photos on this record.' : emptyLabel}
          </Text>
        </View>
      ) : (
        <ScrollView horizontal contentContainerStyle={styles.row}>
          {uris.map((uri) => (
            <Image key={uri} source={{ uri }} style={styles.photo} contentFit="cover" />
          ))}
        </ScrollView>
      )}
      {locked ? null : (
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => add(true)}
            style={[styles.action, { backgroundColor: theme.ink }]}>
            <Text style={styles.actionLabel}>Take photo</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => add(false)}
            style={[styles.action, styles.secondary, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
            <Text style={[styles.actionLabel, { color: theme.text }]}>Choose photo</Text>
          </Pressable>
        </View>
      )}
      {error ? <Text style={[styles.error, { color: theme.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  row: { gap: 10 },
  photo: { width: 120, height: 120, borderRadius: 16, backgroundColor: '#E7E0D4' },
  empty: {
    minHeight: 88,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  actions: { flexDirection: 'row', gap: 10 },
  action: {
    flex: 1,
    minHeight: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondary: { borderWidth: 1.5 },
  actionLabel: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  error: { fontWeight: '700' },
});
