import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { SignaturePad } from '@/components/SignaturePad';
import { FadeSlideIn } from '@/components/motion';
import { Card, ErrorText, Field, PrimaryButton, Screen, Subtitle } from '@/components/ui';
import { buildSignatureCapture, signAndLockChangeOrder } from '@/db/repository';
import { useAppState } from '@/store/AppState';

export default function SignChangeOrderScreen() {
  const { id, changeId } = useLocalSearchParams<{ id: string; changeId: string }>();
  const db = useSQLiteContext();
  const { refresh } = useAppState();
  const [customerName, setCustomerName] = useState('');
  const [signatureSvg, setSignatureSvg] = useState('');
  const [hasInk, setHasInk] = useState(false);
  const [error, setError] = useState('');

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
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <FadeSlideIn>
          <Card>
            <Subtitle>Hand the phone to the customer. After they sign, this change order locks and cannot be edited.</Subtitle>
          </Card>
        </FadeSlideIn>
        <Field
          label="Customer name"
          value={customerName}
          onChangeText={(value) => {
            setCustomerName(value);
            setError('');
          }}
          autoCapitalize="words"
        />
        <FadeSlideIn index={1}>
        <SignaturePad
          onChange={(svg, ink) => {
            setSignatureSvg(svg);
            setHasInk(ink);
            if (ink) {
              setError('');
            }
          }}
        />
        </FadeSlideIn>
        <ErrorText>{error}</ErrorText>
        <PrimaryButton label="Approve and lock" onPress={sign} />
      </ScrollView>
    </Screen>
  );
}
