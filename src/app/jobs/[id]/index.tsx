import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { ExportSheet } from '@/components/ExportSheet';
import { Icon } from '@/components/Icon';
import { PhotoStrip } from '@/components/PhotoStrip';
import { SyncBadge } from '@/components/SyncBadge';
import {
  Card,
  HeroCard,
  LoadingState,
  MissingState,
  Money,
  Pill,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SectionLabel,
  Subtitle,
  Tappable,
} from '@/components/ui';
import { Radius, Spacing, tabularNums } from '@/constants/theme';
import {
  addJobPhoto,
  getJob,
  getQuoteForJob,
  getSettings,
  listChangeOrders,
  listJobPhotos,
  listQuoteLines,
} from '@/db/repository';
import { formatCad } from '@/domain/money';
import { runningTotals } from '@/domain/quoteMath';
import { isQuoteLocked } from '@/domain/quoteSign';
import type { AppSettings, ChangeOrder, Job, JobPhoto, Quote, QuoteLineItem } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { quoteExportActions } from '@/services/exportActions';
import { notice } from '@/services/notice';
import { openExternalUrl } from '@/services/openUrl';
import { useAppState } from '@/store/AppState';

export default function JobDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const theme = useTheme();
  const { revision, refresh } = useAppState();
  const [job, setJob] = useState<Job | null>(null);
  const [photos, setPhotos] = useState<JobPhoto[]>([]);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [lines, setLines] = useState<QuoteLineItem[]>([]);
  const [orders, setOrders] = useState<ChangeOrder[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [showExport, setShowExport] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const nextJob = await getJob(db, id);
        setJob(nextJob);
        setPhotos(await listJobPhotos(db, id));
        const nextQuote = await getQuoteForJob(db, id);
        setQuote(nextQuote);
        setLines(nextQuote ? await listQuoteLines(db, nextQuote.id) : []);
        setOrders(await listChangeOrders(db, id));
        setSettings(await getSettings(db));
        setLoadError('');
      } catch {
        setJob(null);
        setLoadError('Could not load this job on this device. Try again.');
      } finally {
        setLoaded(true);
      }
    })();
  }, [db, id, revision, reloadKey]);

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
        <LoadingState label="Loading job…" />
      </Screen>
    );
  }

  if (loadError) {
    return (
      <Screen>
        <MissingState
          title="Job could not load"
          body={loadError}
          actionLabel="Back to jobs"
          onPress={() => router.replace('/')}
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

  const totals = runningTotals(lines, quote?.hstEnabled ?? job.hstEnabled, orders);
  const unsigned = orders.find((order) => order.status !== 'signed');
  const quoteLocked = isQuoteLocked(quote);
  const quoteDone = Boolean(quote);
  const proofDone = quoteLocked && !unsigned;

  function openExport() {
    if (!quote) {
      notice('No quote yet', 'Build the quote before saving or exporting a PDF.');
      return;
    }
    setShowExport(true);
  }

  async function copyValue(label: string, value: string) {
    await Clipboard.setStringAsync(value);
    notice(`${label} copied`);
  }

  async function openContact(url: string, fallback: string) {
    await openExternalUrl(url, fallback);
  }

  const nextAction = !quote
    ? { label: 'Build the quote', icon: 'document-text-outline' as const, onPress: () => router.push(`/jobs/${job.id}/quote`) }
    : !quoteLocked
      ? {
          label: 'Get the quote signed',
          icon: 'create-outline' as const,
          onPress: () => router.push(`/jobs/${job.id}/sign-quote`),
        }
      : unsigned
        ? {
            label: 'Get the change signed',
            icon: 'create-outline' as const,
            onPress: () => router.push(`/jobs/${job.id}/change/${unsigned.id}`),
          }
        : { label: 'Save & Export', icon: 'share-outline' as const, onPress: openExport };

  const proofHref = !quote
    ? `/jobs/${job.id}/quote`
    : !quoteLocked
      ? `/jobs/${job.id}/sign-quote`
      : unsigned
        ? `/jobs/${job.id}/change/${unsigned.id}`
        : `/jobs/${job.id}/quote`;
  const steps = [
    { label: 'Details', done: true, href: `/jobs/${job.id}/edit` },
    { label: 'Quote', done: quoteDone, href: `/jobs/${job.id}/quote` },
    { label: 'Proof', done: proofDone, href: proofHref },
  ];

  return (
    <Screen style={{ paddingTop: 4 }}>
      <ScrollView
        style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
        contentContainerStyle={{ gap: Spacing.sm, paddingBottom: 72 }}>
        <View style={styles.header}>
          <View style={{ flex: 1, gap: Spacing.xs }}>
            <Text style={{ color: theme.text, fontSize: 24, lineHeight: 28, fontWeight: '800', letterSpacing: -0.4 }}>
              {job.clientName}
            </Text>
            <Tappable
              accessibilityRole="button"
              accessibilityLabel={job.siteAddress ? 'Copy site address' : 'No site address yet'}
              onPress={() => (job.siteAddress ? copyValue('Address', job.siteAddress) : undefined)}
              disabled={!job.siteAddress}
              style={{ minHeight: 48, justifyContent: 'center' }}>
              <Subtitle>{job.siteAddress || 'No site address yet'}</Subtitle>
            </Tappable>
          </View>
          <SyncBadge compact />
        </View>
        <View style={styles.steps}>
          {steps.map((step, index) => (
            <Tappable
              key={step.label}
              accessibilityRole="button"
              accessibilityLabel={step.label}
              onPress={() => router.push(step.href)}
              style={[
                styles.step,
                {
                  backgroundColor: step.done ? theme.signedWash : theme.backgroundElement,
                  borderColor: step.done ? theme.signed : theme.border,
                },
              ]}>
              {step.done ? (
                <Icon name="checkmark-circle" size={14} color={theme.signed} />
              ) : (
                <Text style={[styles.stepIndex, { color: theme.textSecondary }]}>{index + 1}</Text>
              )}
              <Text style={[styles.stepLabel, { color: theme.text }]}>{step.label}</Text>
            </Tappable>
          ))}
        </View>
        <View style={styles.metaRow}>
          {job.clientPhone ? (
            <Tappable
              accessibilityRole="button"
              accessibilityLabel={`Call ${job.clientPhone}`}
              onPress={() => openContact(`tel:${job.clientPhone}`, 'Could not start a call from this device.')}
              style={[styles.contact, { borderColor: theme.borderStrong, backgroundColor: theme.backgroundElement }]}>
              <Icon name="call-outline" size={16} color={theme.accent} />
              <Text style={{ color: theme.text, fontWeight: '700' }}>{job.clientPhone}</Text>
            </Tappable>
          ) : null}
          {job.clientPhone ? (
            <Tappable
              accessibilityRole="button"
              accessibilityLabel="Copy phone"
              onPress={() => copyValue('Phone', job.clientPhone)}
              style={[styles.iconAction, { borderColor: theme.borderStrong, backgroundColor: theme.backgroundElement }]}>
              <Icon name="copy-outline" size={16} color={theme.text} />
            </Tappable>
          ) : null}
          {job.clientEmail ? (
            <>
              <Tappable
                accessibilityRole="button"
                accessibilityLabel={`Email ${job.clientEmail}`}
                onPress={() => openContact(`mailto:${job.clientEmail}`, 'Could not open email from this device.')}
                style={[styles.contact, { borderColor: theme.borderStrong, backgroundColor: theme.backgroundElement }]}>
                <Icon name="mail-outline" size={16} color={theme.accent} />
                <Text style={{ color: theme.text, fontWeight: '700' }}>{job.clientEmail}</Text>
              </Tappable>
              <Tappable
                accessibilityRole="button"
                accessibilityLabel="Copy email"
                onPress={() => copyValue('Email', job.clientEmail)}
                style={[styles.iconAction, { borderColor: theme.borderStrong, backgroundColor: theme.backgroundElement }]}>
                <Icon name="copy-outline" size={16} color={theme.text} />
              </Tappable>
            </>
          ) : null}
          {!job.clientPhone && !job.clientEmail ? (
            <Text style={{ color: theme.textSecondary }}>No phone or email yet</Text>
          ) : null}
        </View>
        {job.notes ? <Text style={{ color: theme.text, lineHeight: 22 }}>{job.notes}</Text> : null}

        {quoteLocked ? (
          <View style={[styles.signedBanner, { backgroundColor: theme.signedWash, borderColor: theme.signed }]}>
            <Icon name="lock-closed" size={16} color={theme.signed} />
            <Text style={{ color: theme.signed, fontWeight: '800', flex: 1 }}>
              Quote signed · proof locked
            </Text>
          </View>
        ) : null}
        <HeroCard tone="hub" style={{ padding: Spacing.md }}>
          <Text style={[styles.totalLabel, { color: theme.heroMuted }]}>
            {quote ? 'Live running total' : 'Quote not started'}
          </Text>
          <Text style={[styles.total, tabularNums, { color: theme.heroText }]}>
            {quote ? formatCad(totals.runningTotalCents) : 'No total yet'}
          </Text>
          {quote ? (
            <>
              <Text style={[styles.totalMeta, tabularNums, { color: theme.heroMuted }]}>
                Quote {formatCad(totals.quote.totalCents)}
                {quote.hstEnabled ? ' incl. 13% HST' : ''}
              </Text>
              <Text style={[styles.totalMeta, tabularNums, { color: theme.heroMuted }]}>
                Signed changes {formatCad(totals.signedChangeTotalCents)}
              </Text>
            </>
          ) : (
            <Text style={[styles.totalMeta, { color: theme.heroMuted }]}>
              Add line items on site. The total updates as you type.
            </Text>
          )}
        </HeroCard>

        <PrimaryButton label={nextAction.label} icon={nextAction.icon} onPress={nextAction.onPress} />
        <View style={styles.actions}>
          {quote ? (
            <View style={{ flex: 1 }}>
              <SecondaryButton
                label={quoteLocked ? 'View quote' : 'Edit quote'}
                icon={quoteLocked ? 'document-text-outline' : 'create-outline'}
                onPress={() => router.push(`/jobs/${job.id}/quote`)}
              />
            </View>
          ) : null}
          {quote && (!quoteLocked || unsigned) ? (
            <View style={{ flex: 1 }}>
              <SecondaryButton label="Save & Export" icon="share-outline" onPress={openExport} />
            </View>
          ) : null}
        </View>
        {quoteLocked ? (
          <SecondaryButton
            label="Log a change"
            icon="add-circle-outline"
            onPress={() => router.push(`/jobs/${job.id}/change/new`)}
          />
        ) : (
          <SecondaryButton
            label="AI draft"
            icon="sparkles-outline"
            onPress={() => router.push(`/jobs/${job.id}/ai-draft`)}
          />
        )}
        <SecondaryButton label="Edit job" icon="pencil-outline" onPress={() => router.push(`/jobs/${job.id}/edit`)} />

        <SectionLabel>Timeline</SectionLabel>
        <Tappable onPress={() => router.push(`/jobs/${job.id}/quote`)} style={{ width: '100%' }}>
          <Card>
            <View style={styles.cardTop}>
              <View style={[styles.timelineIcon, { backgroundColor: theme.backgroundSelected }]}>
                <Icon name="document-text-outline" size={16} color={theme.accent} />
              </View>
              <Text style={[styles.itemTitle, { color: theme.text, flex: 1 }]}>Original quote</Text>
              <Pill
                label={quoteLocked ? 'Quote signed' : quote ? 'Needs signature' : 'Draft'}
                icon={quoteLocked ? 'lock-closed' : quote ? 'create-outline' : 'time-outline'}
                tone={quoteLocked ? 'success' : quote ? 'warning' : 'warning'}
              />
            </View>
            <Money style={{ color: theme.textSecondary }}>
              {quote
                ? `${lines.length} line ${lines.length === 1 ? 'item' : 'items'} · ${formatCad(totals.quote.totalCents)}`
                : 'No quote saved yet. Tap to build it.'}
            </Money>
            {quoteLocked && quote?.signatureSvg ? (
              <View style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: theme.cardFrom, padding: 8 }}>
                <SvgXml xml={quote.signatureSvg} width="100%" height={120} />
              </View>
            ) : null}
            {quoteLocked ? (
              <>
                <Text style={{ color: theme.signed, fontWeight: '800' }}>Signed by {quote?.customerName}</Text>
                <Text style={{ color: theme.signed, fontWeight: '700' }}>{quote?.signedAtLocal}</Text>
              </>
            ) : quote ? (
              <Text style={{ color: theme.warning, fontWeight: '800' }}>Hand this device over to lock this quote.</Text>
            ) : null}
          </Card>
        </Tappable>
        {orders.length === 0 ? (
          <Subtitle>No change orders yet.</Subtitle>
        ) : (
          orders.map((order) => (
            <Tappable key={order.id} onPress={() => router.push(`/jobs/${job.id}/change/${order.id}`)} style={{ width: '100%' }}>
              <Card>
                <View style={styles.cardTop}>
                  <View style={[styles.timelineIcon, { backgroundColor: order.status === 'signed' ? theme.signedWash : theme.warningWash }]}>
                    <Icon
                      name={order.status === 'signed' ? 'lock-closed' : 'alert-circle-outline'}
                      size={16}
                      color={order.status === 'signed' ? theme.signed : theme.warning}
                    />
                  </View>
                  <Text style={[styles.itemTitle, { color: theme.text, flex: 1 }]}>{order.title}</Text>
                  <Pill
                    label={order.status === 'signed' ? 'Change signed' : 'Needs signature'}
                    icon={order.status === 'signed' ? 'lock-closed' : 'create-outline'}
                    tone={order.status === 'signed' ? 'success' : 'warning'}
                  />
                </View>
                <Money style={{ color: theme.textSecondary }}>
                  {order.status === 'signed' ? 'Locked proof record' : 'Draft, still editable'} ·{' '}
                  {formatCad(order.priceDeltaCents)} before HST
                </Money>
              </Card>
            </Tappable>
          ))
        )}

        <SectionLabel>Job photos</SectionLabel>
        <PhotoStrip
          uris={photos.map((photo) => photo.localUri)}
          onAdd={async (uri) => {
            await addJobPhoto(db, job.id, uri);
            refresh();
          }}
        />
      </ScrollView>
      {quote && settings ? (
        <ExportSheet
          visible={showExport}
          title="Save & Export quote"
          onClose={() => setShowExport(false)}
          actions={quoteExportActions({ job, quote, lines, photos, settings, changeOrders: orders })}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  steps: { flexDirection: 'row', gap: Spacing.sm },
  step: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  stepIndex: { fontSize: 12, fontWeight: '800' },
  stepLabel: { fontSize: 13, fontWeight: '800' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, alignItems: 'center' },
  contact: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconAction: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalLabel: { fontSize: 13, fontWeight: '700' },
  total: { fontSize: 28, fontWeight: '800' },
  totalMeta: { fontSize: 14, lineHeight: 20 },
  signedBanner: {
    borderWidth: 1,
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  actions: { flexDirection: 'row', gap: Spacing.sm },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  timelineIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: { fontSize: 17, fontWeight: '800' },
});
