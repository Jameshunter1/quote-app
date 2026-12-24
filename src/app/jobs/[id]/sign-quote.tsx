import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { SignaturePad } from '@/components/SignaturePad';
import { Card, ErrorText, Field, FormKeyboard, HeroCard, LoadingState, MissingState, Money, PrimaryButton, Screen } from '@/components/ui';
import { Spacing, tabularNums } from '@/constants/theme';
import { buildSignatureCapture, getJob, getQuoteForJob, listQuoteLines, signAndLockQuote } from '@/db/repository';
import { formatCad, lineTotalCents } from '@/domain/money';
import { quoteTotals } from '@/domain/quoteMath';
import { isQuoteLocked } from '@/domain/quoteSign';
import type { Job, Quote, QuoteLineItem } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

export default function SignQuoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const theme = useTheme();
  const { refresh } = useAppState();
  const [job, setJob] = useState<Job | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [lines, setLines] = useState<QuoteLineItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [signatureSvg, setSignatureSvg] = useState('');
  const [hasInk, setHasInk] = useState(false);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const nextJob = await getJob(db, id);
        const nextQuote = await getQuoteForJob(db, id);
        setJob(nextJob);
        setQuote(nextQuote);
        setLines(nextQuote ? await listQuoteLines(db, nextQuote.id) : []);
        if (nextJob?.clientName) {
          setCustomerName(nextJob.clientName);
        }
        setLoadError('');
      } catch {
        setLoadError('Could not load this quote on this device. Try again.');
      } finally {
        setLoaded(true);
      }
    })();
  }, [db, id, reloadKey]);

  async function sign() {
    if (!id) return;
    if (!customerName.trim() || !hasInk) {
      setError('Enter the customer name and have them sign on this device.');
      return;
    }
    try {
      await signAndLockQuote(db, id, buildSignatureCapture(customerName, signatureSvg));
      refresh();
      router.replace(`/jobs/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign this quote.');
    }
  }

  if (!id) {
    return (
      <Screen>
        <MissingState
          title="Job not found"
          body="This job is no longer on this device."
          actionLabel="Back to jobs"
          onPress={() => router.replace('/')}
        />
      </Screen>
    );
  }

  if (!loaded) {
    return (
      <Screen>
        <LoadingState label="Loading quote…" />
      </Screen>
    );
  }

  if (loadError) {
    return (
      <Screen>
        <MissingState
          title="Quote could not load"
          body={loadError}
          actionLabel="Back to job"
          onPress={() => router.replace(`/jobs/${id}`)}
          onRetry={() => {
            setLoaded(false);
            setLoadError('');
            setReloadKey((value) => value + 1);
          }}
        />
      </Screen>
    );
  }

  if (!job) {
    return (
      <Screen>
        <MissingState
          title="Job not found"
          body="This job is no longer on this device."
          actionLabel="Back to jobs"
          onPress={() => router.replace('/')}
        />
      </Screen>
    );
  }

  if (!quote) {
    return (
      <Screen>
        <MissingState
          title="No quote yet"
          body="Build the quote before asking the customer to sign."
          actionLabel="Back to quote"
          onPress={() => router.replace(`/jobs/${id}/quote`)}
        />
      </Screen>
    );
  }

  if (isQuoteLocked(quote)) {
    return (
      <Screen>
        <MissingState
          title="Quote already signed"
          body="This quote is locked and cannot be signed again."
          actionLabel="Back to job"
          onPress={() => router.replace(`/jobs/${id}`)}
        />
      </Screen>
    );
  }

  if (lines.length === 0) {
    return (
      <Screen>
        <MissingState
          title="Add a quote line first"
          body="Add at least one quote line before asking for a signature."
          actionLabel="Back to quote"
          onPress={() => router.replace(`/jobs/${id}/quote`)}
        />
      </Screen>
    );
  }

  const totals = quoteTotals(lines, quote.hstEnabled);

  return (
    <Screen>
      <FormKeyboard withHeader>
        <ScrollView
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
          contentContainerStyle={{ gap: Spacing.lg, paddingBottom: Spacing.lg }}
          keyboardShouldPersistTaps="handled">
          <HeroCard tone="hub">
            <Text style={{ color: theme.heroAccent, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 }}>
              CUSTOMER APPROVAL
            </Text>
            <Text style={{ color: theme.heroText, fontSize: 24, fontWeight: '800' }}>{job.clientName}</Text>
            <Text style={{ color: theme.heroMuted, lineHeight: 22 }}>
              {job.siteAddress || 'No site address'} · Review the quote, then sign to lock it.
            </Text>
            <Text style={[{ color: theme.heroText, fontSize: 32, fontWeight: '800' }, tabularNums]}>
              {formatCad(totals.totalCents)}
            </Text>
            <Text style={{ color: theme.heroMuted }}>
              {quote.hstEnabled ? 'Includes 13% HST' : 'HST not applied'} · {lines.length} line
              {lines.length === 1 ? '' : 's'}
            </Text>
          </HeroCard>
          <Card>
            {lines.map((line, index) => (
              <View
                key={line.id}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  gap: Spacing.md,
                  paddingVertical: 6,
                  borderBottomWidth: index === lines.length - 1 ? 0 : 1,
                  borderBottomColor: theme.border,
                }}>
                <Text style={{ color: theme.text, fontWeight: '700', flex: 1 }}>
                  {line.quantity} {line.unit} · {line.name}
                </Text>
                <Money style={{ color: theme.ink, fontWeight: '800' }}>
                  {formatCad(lineTotalCents(line.quantity, line.unitPriceCents))}
                </Money>
              </View>
            ))}
          </Card>
          {quote.notes ? <Text style={{ color: theme.textSecondary, lineHeight: 22 }}>{quote.notes}</Text> : null}
        </ScrollView>
        <View style={{ paddingTop: Spacing.sm, paddingBottom: Spacing.md, gap: Spacing.sm, flexShrink: 0 }}>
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
          {!customerName.trim() || !hasInk ? (
            <Text style={{ color: theme.text, fontWeight: '700' }}>
              Name and signature required to lock.
            </Text>
          ) : null}
          <PrimaryButton
            label="Approve and lock quote"
            icon="lock-closed"
            disabled={!customerName.trim() || !hasInk}
            onPress={sign}
          />
        </View>
      </FormKeyboard>
    </Screen>
  );
}
