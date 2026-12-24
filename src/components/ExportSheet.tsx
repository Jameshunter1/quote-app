import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { Icon, type IconName } from '@/components/Icon';
import { StatusBanner, Subtitle, Tappable } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface ExportAction {
  id: string;
  label: string;
  hint: string;
  icon: IconName;
  priority?: boolean;
  run: () => Promise<string>;
}

export function ExportSheet({
  visible,
  title,
  onClose,
  actions,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  actions: ExportAction[];
}) {
  const theme = useTheme();
  const { height } = useWindowDimensions();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  return (
    <BottomSheet
      visible={visible}
      title={title}
      onClose={() => {
        setStatus('');
        onClose();
      }}>
      <Subtitle>Works offline. Save a PDF, share it, or export for a spreadsheet or backup.</Subtitle>
      <ScrollView
        style={{ maxHeight: Math.max(320, Math.round(height * 0.62)) }}
        contentContainerStyle={[styles.list, { borderColor: theme.border, backgroundColor: theme.background }]}>
        {actions.map((action, index) => (
          <Tappable
            key={action.id}
            accessibilityRole="button"
            disabled={Boolean(busy)}
            onPress={async () => {
              try {
                setBusy(action.id);
                setStatus(await action.run());
              } catch (error) {
                setStatus(error instanceof Error ? error.message : 'Could not export this file.');
              } finally {
                setBusy(null);
              }
            }}
            style={[
              styles.row,
              {
                borderBottomColor: theme.border,
                borderBottomWidth: index === actions.length - 1 ? 0 : 1,
                backgroundColor: theme.backgroundElement,
              },
            ]}>
            <View
              style={[
                styles.badge,
                { backgroundColor: action.priority ? theme.backgroundSelected : theme.surfaceMuted },
              ]}>
              <Icon name={action.icon} size={18} color={action.priority ? theme.accent : theme.ink} />
            </View>
            <View style={styles.copy}>
              <Text style={[styles.title, { color: theme.text }]}>
                {busy === action.id ? 'Working…' : action.label}
              </Text>
              <Text style={[styles.hint, { color: theme.textSecondary }]}>{action.hint}</Text>
            </View>
            <Icon name="chevron-forward" size={16} color={theme.textSecondary} />
          </Tappable>
        ))}
      </ScrollView>
      <StatusBanner>{status}</StatusBanner>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: {
    borderWidth: 1,
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  row: {
    minHeight: 64,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
  },
  hint: {
    fontSize: 13,
    lineHeight: 18,
  },
});
