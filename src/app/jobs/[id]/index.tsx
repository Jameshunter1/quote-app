import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PhotoStrip } from '@/components/PhotoStrip';
import { SyncBadge } from '@/components/SyncBadge';
import { Body, Card, PrimaryButton, Screen, SecondaryButton, Subtitle, Title } from '@/components/ui';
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
import type { ChangeOrder, Job, JobPhoto, Quote, QuoteLineItem } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { notice } from '@/services/notice';
import { buildQuoteHtml, sharePdf } from '@/services/pdf';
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

  async function shareQuote() {
    if (!job || !quote) {
      notice('No quote yet', 'Build the quote before sharing a PDF.');
      return;
    }
    const settings = await getSettings(db);
    const html = await buildQuoteHtml({ job, quote, lines, photos, settings, changeOrders: orders });
    await sharePdf(html, `${job.clientName}-quote.pdf`);
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 48 }}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Title>{job.clientName}</Title>
            <Subtitle>{job.siteAddress || 'No site address'}</Subtitle>
          </View>
          <SyncBadge />
        </View>
        <Body>
          {job.clientPhone || 'No phone'} · {job.clientEmail || 'No email'}
        </Body>
        {job.notes ? <Body>{job.notes}</Body> : null}

        <Card>
          <Text style={[styles.totalLabel, { color: theme.textSecondary }]}>Live running total</Text>
          <Text style={[styles.total, { color: theme.text }]}>{formatCad(totals.runningTotalCents)}</Text>
          <Text style={{ color: theme.textSecondary }}>
            Quote {formatCad(totals.quote.totalCents)}
            {quote?.hstEnabled ?? job.hstEnabled ? ' incl. 13% HST' : ''} · Signed changes{' '}
            {formatCad(totals.signedChangeTotalCents)}
          </Text>
        </Card>

        <PrimaryButton label="Build / edit quote" onPress={() => router.push(`/jobs/${job.id}/quote`)} />
        <SecondaryButton label="AI quote draft" onPress={() => router.push(`/jobs/${job.id}/ai-draft`)} />
        <SecondaryButton label="Log change order" onPress={() => router.push(`/jobs/${job.id}/change/new`)} />
        <SecondaryButton label="Share quote PDF" onPress={shareQuote} />
        <SecondaryButton label="Edit job" onPress={() => router.push(`/jobs/${job.id}/edit`)} />

        <Text style={[styles.section, { color: theme.text }]}>Job photos</Text>
        <PhotoStrip
          uris={photos.map((photo) => photo.localUri)}
          onAdd={async (uri) => {
            await addJobPhoto(db, job.id, uri);
            refresh();
          }}
        />

        <Text style={[styles.section, { color: theme.text }]}>Timeline</Text>
        <Card>
          <Text style={[styles.itemTitle, { color: theme.text }]}>Original quote</Text>
          <Text style={{ color: theme.textSecondary }}>
            {quote ? `${lines.length} line items · ${formatCad(totals.quote.totalCents)}` : 'No quote saved yet'}
          </Text>
        </Card>
        {orders.map((order) => (
          <PressableCard
            key={order.id}
            title={order.title}
            detail={`${order.status === 'signed' ? 'Signed and locked' : 'Draft'} · ${formatCad(order.priceDeltaCents)}`}
            onPress={() => router.push(`/jobs/${job.id}/change/${order.id}`)}
          />
        ))}
      </ScrollView>
    </Screen>
  );
}

function PressableCard({ title, detail, onPress }: { title: string; detail: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Card>
      <Text onPress={onPress} style={[styles.itemTitle, { color: theme.text }]}>
        {title}
      </Text>
      <Text onPress={onPress} style={{ color: theme.textSecondary }}>
        {detail}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  totalLabel: { fontSize: 14, fontWeight: '700' },
  total: { fontSize: 32, fontWeight: '800' },
  section: { fontSize: 20, fontWeight: '800', marginTop: 8 },
  itemTitle: { fontSize: 18, fontWeight: '800' },
});
