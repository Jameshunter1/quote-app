import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { SignaturePad } from '@/components/SignaturePad';
import { ErrorText, Field, HeroCard, Money, PrimaryButton, Screen } from '@/components/ui';
import { buildSignatureCapture, getChangeOrder, getJob, signAndLockChangeOrder } from '@/db/repository';
import { formatCad } from '@/domain/money';
import type { ChangeOrder } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

export default function SignChangeOrderScreen() {
  const { id, changeId } = useLocalSearchParams<{ id: string; changeId: string }>();
  const db = useSQLiteContext();
  const theme = useTheme();
  const { refresh } = useAppState();
  const [order, setOrder] = useState<ChangeOrder | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [signatureSvg, setSignatureSvg] = useState('');
  const [hasInk, setHasInk] = useState(false);
  const [error, setError] = useState('');
  const canApprove = Boolean(customerName.trim() && hasInk);

  useEffect(() => {
    if (!changeId) return;
    (async () => {
      setOrder(await getChangeOrder(db, changeId));
      if (id) {
        const job = await getJob(db, id);
        if (job?.clientName) {
          setCustomerName(job.clientName);
        }
      }
    })();
  }, [changeId, db, id]);

  async function sign() {
    if (!changeId || !id) return;
    if (!customerName.trim() || !hasInk) {
      setError('Enter the customer name and have them sign on the phone.');
      return;
    }
    try {
      await signAndLockChangeOrder(db, changeId, buildSignatureCapture(customerName, signatureSvg));
      refresh();
      router.replace(`/jobs/${id}/change/${changeId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign this change order.');
    }
  }

  return (
    <Screen>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: 16, paddingBottom: 16 }}
        keyboardShouldPersistTaps="handled">
        <HeroCard tone="hub">
          <Text style={{ color: theme.heroAccent, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 }}>
            CUSTOMER APPROVAL
          </Text>
          <Text style={{ color: theme.heroMuted, lineHeight: 22 }}>
            Hand the phone to the customer. After they sign, this change order locks and cannot be edited.
          </Text>
          {order ? (
            <>
              <Text style={{ color: theme.heroText, fontSize: 22, fontWeight: '800' }}>{order.title}</Text>
              <Text style={{ color: theme.heroMuted, lineHeight: 22 }}>{order.description || 'No extra details'}</Text>
              <Money style={{ color: theme.heroText, fontSize: 28, fontWeight: '800' }}>
                {formatCad(order.priceDeltaCents)} before HST
              </Money>
            </>
          ) : null}
        </HeroCard>
        <Field
          label="Customer name"
          value={customerName}
          onChangeText={(value) => {
            setCustomerName(value);
            setError('');
          }}
          autoCapitalize="words"
          placeholder="Name as it should appear on the proof"
        />
        <SignaturePad
          onChange={(svg, ink) => {
            setSignatureSvg(svg);
            setHasInk(ink);
            if (ink) {
              setError('');
            }
          }}
        />
        <ErrorText>{error}</ErrorText>
        {!canApprove ? (
          <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>
            Name and signature required to lock.
          </Text>
        ) : null}
      </ScrollView>
      <View style={{ paddingTop: 8, paddingBottom: 16 }}>
        <PrimaryButton
          label="Approve and lock change"
          icon="lock-closed"
          disabled={!canApprove}
          onPress={sign}
        />
      </View>
    </Screen>
  );
}
