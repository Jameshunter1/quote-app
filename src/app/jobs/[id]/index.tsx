import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ExportSheet } from '@/components/ExportSheet';
import { PhotoStrip } from '@/components/PhotoStrip';
import { SyncBadge } from '@/components/SyncBadge';
import { AnimatedMoney, FadeSlideIn, PressScale } from '@/components/motion';
import { Body, Card, Pill, PrimaryButton, Screen, SecondaryButton, SectionLabel, Subtitle, Title } from '@/components/ui';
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
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 48 }}>
        <FadeSlideIn>
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 4 }}>
              <Title>{job.clientName}</Title>
              <Subtitle>{job.siteAddress || 'No site address yet'}</Subtitle>
            </View>
            <SyncBadge />
          </View>
        </FadeSlideIn>
        <Body>
          {job.clientPhone || 'No phone'} · {job.clientEmail || 'No email'}
        </Body>
        {job.notes ? <Body>{job.notes}</Body> : null}

        <LinearGradient colors={[theme.ink, theme.inkSoft]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <Text style={styles.totalLabel}>Live running total</Text>
          <AnimatedMoney value={formatCad(totals.runningTotalCents)} style={styles.total} />
          <Text style={styles.totalMeta}>
            Quote {formatCad(totals.quote.totalCents)}
            {quote?.hstEnabled ?? job.hstEnabled ? ' incl. 13% HST' : ''} · Signed changes{' '}
            {formatCad(totals.signedChangeTotalCents)}
          </Text>
        </LinearGradient>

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
        <FadeSlideIn index={1}>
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
        </FadeSlideIn>
        {orders.length === 0 ? (
          <Subtitle>No change orders yet. Log an extra or credit when the job changes.</Subtitle>
        ) : (
          orders.map((order, index) => (
            <FadeSlideIn key={order.id} index={index + 2}>
              <PressScale onPress={() => router.push(`/jobs/${job.id}/change/${order.id}`)}>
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
              </PressScale>
            </FadeSlideIn>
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
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  hero: { borderRadius: 22, padding: 18, gap: 6 },
  totalLabel: { color: '#D6D3D1', fontSize: 14, fontWeight: '700' },
  total: { color: '#FFFFFF', fontSize: 34, fontWeight: '800' },
  totalMeta: { color: '#E7E5E4', fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemTitle: { fontSize: 18, fontWeight: '800' },
});
