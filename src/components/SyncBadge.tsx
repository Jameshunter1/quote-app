import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

export function SyncBadge() {
  const theme = useTheme();
  const { syncStatus, localMode } = useAppState();
  const color =
    syncStatus === 'Offline' ? theme.offline : syncStatus === 'Pending Sync' ? theme.pending : theme.synced;

  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <Text style={[styles.label, { color }]}>{syncStatus}</Text>
      {localMode ? <Text style={[styles.caption, { color: theme.textSecondary }]}>Local mode</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 2,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: 14,
    fontWeight: '800',
  },
  caption: {
    fontSize: 12,
    fontWeight: '600',
  },
});
