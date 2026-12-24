import { StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

export function SyncBadge() {
  const theme = useTheme();
  const { syncStatus, localMode } = useAppState();
  const color =
    syncStatus === 'Offline' ? theme.offline : syncStatus === 'Pending Sync' ? theme.pending : theme.synced;
  const wash =
    syncStatus === 'Offline' ? '#FEF2F2' : syncStatus === 'Pending Sync' ? '#FFFBEB' : '#F0FDF4';

  return (
    <View style={[styles.badge, { backgroundColor: wash, borderColor: theme.border }]}>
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
    gap: Spacing.sm,
    borderRadius: Radius.card,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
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
