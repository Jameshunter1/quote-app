import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { SignaturePad } from '@/components/SignaturePad';
import { ErrorText, Field, FormKeyboard, HeroCard, LoadingState, MissingState, Money, PrimaryButton, Screen } from '@/components/ui';
import { buildSignatureCapture, getChangeOrder, getJob, getQuoteForJob, signAndLockChangeOrder } from '@/db/repository';
import { applyHst, formatCad } from '@/domain/money';
import { isQuoteLocked } from '@/domain/quoteSign';
import type { ChangeOrder, Job } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

export default function SignChangeOrderScreen() {
  const { id, changeId } = useLocalSearchParams<{ id: string; changeId: string }>();
  const db = useSQLiteContext();
  const theme = useTheme();
  const { refresh } = useAppState();
  const [order, setOrder] = useState<ChangeOrder | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [hstEnabled, setHstEnabled] = useState(true);
  const [quoteSigned, setQuoteSigned] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [signatureSvg, setSignatureSvg] = useState('');
  const [hasInk, setHasInk] = useState(false);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const canApprove = Boolean(customerName.trim() && hasInk);

  useEffect(() => {
    if (!changeId) return;
    (async () => {
      try {
        const nextOrder = await getChangeOrder(db, changeId);
        setOrder(nextOrder);
        if (id) {
          const nextJob = await getJob(db, id);
          const quote = await getQuoteForJob(db, id);
          setJob(nextJob);
          setQuoteSigned(isQuoteLocked(quote));
          setHstEnabled(quote?.hstEnabled ?? nextJob?.hstEnabled ?? true);
          if (nextJob?.clientName) {
            setCustomerName(nextJob.clientName);
          }
        }
        setLoadError('');
      } catch {
        setLoadError('Could not load this change order on this device. Try again.');
      } finally {
        setLoaded(true);
      }
    })();
  }, [changeId, db, id, reloadKey]);

  async function sign() {
    if (!changeId || !id) return;
    if (!customerName.trim() || !hasInk) {
      setError('Enter the customer name and have them sign on this device.');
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

  if (!id || !changeId) {
    return (
      <Screen>
        <MissingState
          title="Change order not found"
          body="This change order is no longer on this device."
          actionLabel="Back to jobs"
          onPress={() => router.replace('/')}
        />
      </Screen>
    );
  }

  if (!loaded) {
    return (
      <Screen>
        <LoadingState label="Loading change order…" />
      </Screen>
    );
  }

  if (loadError) {
    return (
      <Screen>
        <MissingState
          title="Change order could not load"
          body={loadError}
          actionLabel="Back to job"
          onPress={() => router.replace(id ? `/jobs/${id}` : '/')}
          onRetry={() => {
            setLoaded(false);
            setLoadError('');
            setReloadKey((value) => value + 1);
          }}
        />
      </Screen>
    );
  }

  if (!job || !order || !id || !changeId || order.jobId !== id) {
    return (
      <Screen>
        <MissingState
          title="Change order not found"
          body="This change order is no longer on this device."
          actionLabel="Back to jobs"
          onPress={() => router.replace(id ? `/jobs/${id}` : '/')}
        />
      </Screen>
    );
  }

  if (order.locked || order.status === 'signed') {
    return (
      <Screen>
        <MissingState
          title="Change order already signed"
          body="This change order is locked and cannot be signed again."
          actionLabel="View proof"
          onPress={() => router.replace(`/jobs/${id}/change/${changeId}`)}
        />
      </Screen>
    );
  }

  if (!quoteSigned) {
    return (
      <Screen>
        <MissingState
          title="Sign the quote first"
          body="Lock the original quote before the customer signs a change order."
          actionLabel="Back to job"
          onPress={() => router.replace(`/jobs/${id}`)}
        />
      </Screen>
    );
  }

  const totals = applyHst(order.priceDeltaCents, hstEnabled);

  return (
    <Screen>
      <FormKeyboard withHeader>
        <ScrollView
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
          contentContainerStyle={{ gap: 16, paddingBottom: 16 }}
          keyboardShouldPersistTaps="handled">
          <HeroCard tone="hub">
            <Text style={{ color: theme.heroAccent, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 }}>
              CUSTOMER APPROVAL
            </Text>
            <Text style={{ color: theme.heroMuted, lineHeight: 22 }}>
              Hand this device to the customer. After they sign, this change order locks and cannot be edited.
            </Text>
            <Text style={{ color: theme.heroText, fontSize: 22, fontWeight: '800' }}>{order.title}</Text>
            <Text style={{ color: theme.heroMuted, lineHeight: 22 }}>{order.description || 'No extra details'}</Text>
            <Money style={{ color: theme.heroText, fontSize: 28, fontWeight: '800' }}>{formatCad(totals.totalCents)}</Money>
            <Text style={{ color: theme.heroMuted }}>
              {hstEnabled
                ? `${formatCad(order.priceDeltaCents)} before HST · includes 13% HST`
                : 'HST not applied'}
            </Text>
          </HeroCard>
        </ScrollView>
        <View style={{ paddingTop: 8, paddingBottom: 16, gap: 8, flexShrink: 0 }}>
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
            <Text style={{ color: theme.text, fontWeight: '700' }}>
              Name and signature required to lock.
            </Text>
          ) : null}
          <PrimaryButton
            label="Approve and lock change"
            icon="lock-closed"
            disabled={!canApprove}
            onPress={sign}
          />
        </View>
      </FormKeyboard>
    </Screen>
  );
}
