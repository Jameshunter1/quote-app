import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

export function SyncBadge({ compact = false }: { compact?: boolean }) {
  const theme = useTheme();
  const { syncStatus, localMode } = useAppState();
  const color =
    syncStatus === 'Offline' ? theme.offline : syncStatus === 'Pending Sync' ? theme.pending : theme.synced;
  const wash =
    syncStatus === 'Offline' ? theme.offlineWash : syncStatus === 'Pending Sync' ? theme.pendingWash : theme.syncedWash;
  const icon = syncStatus === 'Offline' ? 'cloud-offline-outline' : syncStatus === 'Pending Sync' ? 'sync-outline' : 'checkmark-circle';

  return (
    <View style={[styles.badge, compact ? styles.compact : null, { backgroundColor: wash, borderColor: theme.border }]}>
      <Icon name={icon} size={compact ? 14 : 16} color={color} />
      <View>
        <Text style={[styles.label, { color }]}>{syncStatus}</Text>
        {compact ? null : (
          <Text style={[styles.caption, { color: theme.textSecondary }]}>
            {localMode ? 'Saved on this phone' : 'Cloud sync on'}
          </Text>
        )}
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
  compact: {
    borderRadius: 999,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '800',
  },
  caption: {
    fontSize: 11,
    fontWeight: '600',
  },
});
