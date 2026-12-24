import { useState } from 'react';
import { ScrollView, useWindowDimensions } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { SecondaryButton, StatusBanner, Subtitle } from '@/components/ui';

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
        style={{ maxHeight: Math.max(280, Math.round(height * 0.58)) }}
        contentContainerStyle={{ gap: 8, paddingBottom: 8 }}>
        {actions.map((action) => (
          <SecondaryButton
            key={action.id}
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
        ))}
      </ScrollView>
      <StatusBanner>{status}</StatusBanner>
    </BottomSheet>
  );
}
