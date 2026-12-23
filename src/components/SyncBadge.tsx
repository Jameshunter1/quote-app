import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

export function SyncBadge() {
  const theme = useTheme();
  const { syncStatus, localMode } = useAppState();
  const color =
    syncStatus === 'Offline' ? theme.offline : syncStatus === 'Pending Sync' ? theme.pending : theme.synced;
  const wash =
    syncStatus === 'Offline' ? '#FDE8EE' : syncStatus === 'Pending Sync' ? '#FDE8D8' : '#E5F4EA';

  return (
    <View style={[styles.badge, { backgroundColor: wash, borderColor: color }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <View>
        <Text style={[styles.label, { color }]}>{syncStatus}</Text>
        <Text style={[styles.caption, { color: theme.textSecondary }]}>
          {localMode ? 'Saved on this phone' : 'Cloud sync on'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  label: {
    fontSize: 13,
    fontWeight: '800',
  },
  caption: {
    fontSize: 11,
    fontWeight: '600',
  },
});
