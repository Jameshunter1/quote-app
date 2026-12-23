import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { SecondaryButton, StatusBanner, Subtitle } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';

export interface ExportAction {
  id: string;
  label: string;
  hint: string;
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
      <Subtitle>Works offline. Save a PDF, share it, or export the record for a spreadsheet or backup.</Subtitle>
      <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
        {actions.map((action) => (
          <View key={action.id} style={{ gap: 4 }}>
            <SecondaryButton
              label={busy === action.id ? 'Working…' : action.label}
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
            />
            <Text style={{ color: theme.textSecondary, fontSize: 13 }}>{action.hint}</Text>
          </View>
        ))}
      </ScrollView>
      <StatusBanner>{status}</StatusBanner>
    </BottomSheet>
  );
}
