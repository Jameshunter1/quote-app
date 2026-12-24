import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ExportSheet } from '@/components/ExportSheet';
import { PhotoStrip } from '@/components/PhotoStrip';
import { SyncBadge } from '@/components/SyncBadge';
import {
  Body,
  Card,
  Pill,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SectionLabel,
  Subtitle,
  Tappable,
  Title,
} from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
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
import type { AppSettings, ChangeOrder, Job, JobPhoto, Quote, QuoteLineItem } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { quoteExportActions } from '@/services/exportActions';
import { notice } from '@/services/notice';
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

  useEffect(() => {
    if (!id) return;
    (async () => {
      const nextJob = await getJob(db, id);
      setJob(nextJob);
      setPhotos(await listJobPhotos(db, id));
      const nextQuote = await getQuoteForJob(db, id);
      setQuote(nextQuote);
      setLines(nextQuote ? await listQuoteLines(db, nextQuote.id) : []);
      setOrders(await listChangeOrders(db, id));
      setSettings(await getSettings(db));
    })();
  }, [db, id, revision]);

  if (!job) {
    return (
      <Screen>
        <Subtitle>Loading job…</Subtitle>
      </Screen>
    );
  }

  const totals = runningTotals(lines, quote?.hstEnabled ?? job.hstEnabled, orders);
  const unsigned = orders.find((order) => order.status !== 'signed');

  function openExport() {
    if (!quote) {
      notice('No quote yet', 'Build the quote before saving or exporting a PDF.');
      return;
    }
    setShowExport(true);
  }

  const nextAction = !quote
    ? { label: 'Build the quote', onPress: () => router.push(`/jobs/${job.id}/quote`) }
    : unsigned
      ? { label: 'Get the change signed', onPress: () => router.push(`/jobs/${job.id}/change/${unsigned.id}`) }
      : { label: 'Save & Export', onPress: openExport };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: Spacing.lg, paddingBottom: Spacing.xxl }}>
        <View style={styles.row}>
          <View style={{ flex: 1, gap: Spacing.xs }}>
            <Title>{job.clientName}</Title>
            <Subtitle>{job.siteAddress || 'No site address yet'}</Subtitle>
          </View>
          <SyncBadge />
        </View>
        <Body>
          {job.clientPhone || 'No phone'} · {job.clientEmail || 'No email'}
        </Body>
        {job.notes ? <Body>{job.notes}</Body> : null}

        <View style={[styles.hero, { backgroundColor: theme.ink }]}>
          <Text style={styles.totalLabel}>Live running total</Text>
          <Text style={styles.total}>{formatCad(totals.runningTotalCents)}</Text>
          <Text style={styles.totalMeta}>
            Quote {formatCad(totals.quote.totalCents)}
            {quote?.hstEnabled ?? job.hstEnabled ? ' incl. 13% HST' : ''} · Signed changes{' '}
            {formatCad(totals.signedChangeTotalCents)}
          </Text>
        </View>

        <PrimaryButton label={nextAction.label} onPress={nextAction.onPress} />
        <View style={styles.actions}>
          {quote ? (
            <View style={{ flex: 1 }}>
              <SecondaryButton label="Edit quote" onPress={() => router.push(`/jobs/${job.id}/quote`)} />
            </View>
          ) : null}
          {quote && unsigned ? (
            <View style={{ flex: 1 }}>
              <SecondaryButton label="Save & Export" onPress={openExport} />
            </View>
          ) : null}
        </View>
        <View style={styles.actions}>
          <View style={{ flex: 1 }}>
            <SecondaryButton label="Log a change" onPress={() => router.push(`/jobs/${job.id}/change/new`)} />
          </View>
          <View style={{ flex: 1 }}>
            <SecondaryButton label="Draft quote" onPress={() => router.push(`/jobs/${job.id}/ai-draft`)} />
          </View>
        </View>
        <SecondaryButton label="Edit job" onPress={() => router.push(`/jobs/${job.id}/edit`)} />

        <SectionLabel>Timeline</SectionLabel>
        <Card>
          <View style={styles.cardTop}>
            <Text style={[styles.itemTitle, { color: theme.text, flex: 1 }]}>Original quote</Text>
            <Pill label={quote ? 'Saved' : 'Not started'} tone={quote ? 'quote' : 'warning'} />
          </View>
          <Text style={{ color: theme.textSecondary }}>
            {quote
              ? `${lines.length} line ${lines.length === 1 ? 'item' : 'items'} · ${formatCad(totals.quote.totalCents)}`
              : 'No quote saved yet'}
          </Text>
        </Card>
        {orders.length === 0 ? (
          <Subtitle>No change orders yet. Log an extra or credit when the job changes.</Subtitle>
        ) : (
          orders.map((order) => (
            <Tappable key={order.id} onPress={() => router.push(`/jobs/${job.id}/change/${order.id}`)}>
              <Card>
                <View style={styles.cardTop}>
                  <Text style={[styles.itemTitle, { color: theme.text, flex: 1 }]}>{order.title}</Text>
                  <Pill
                    label={order.status === 'signed' ? 'Signed' : 'Needs signature'}
                    tone={order.status === 'signed' ? 'locked' : 'warning'}
                  />
                </View>
                <Text style={{ color: theme.textSecondary }}>
                  {order.status === 'signed' ? 'Locked proof record' : 'Draft, still editable'} ·{' '}
                  {formatCad(order.priceDeltaCents)} before HST
                </Text>
              </Card>
            </Tappable>
          ))
        )}

        <SectionLabel>Job photos</SectionLabel>
        <PhotoStrip
          emptyLabel="Add site photos for this job."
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
  row: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  hero: { borderRadius: Radius.card, padding: Spacing.xl, gap: Spacing.sm },
  totalLabel: { color: '#CBD5E1', fontSize: 13, fontWeight: '700' },
  total: { color: '#FFFFFF', fontSize: 32, fontWeight: '800' },
  totalMeta: { color: '#E2E8F0', fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: Spacing.sm },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  itemTitle: { fontSize: 18, fontWeight: '800' },
});
