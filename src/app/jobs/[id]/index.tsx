import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ExportSheet } from '@/components/ExportSheet';
import { Icon } from '@/components/Icon';
import { PhotoStrip } from '@/components/PhotoStrip';
import { SyncBadge } from '@/components/SyncBadge';
import {
  Card,
  Money,
  Pill,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SectionLabel,
  Subtitle,
  Tappable,
  Title,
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
    ? { label: 'Build the quote', icon: 'document-text-outline' as const, onPress: () => router.push(`/jobs/${job.id}/quote`) }
    : unsigned
      ? {
          label: 'Get the change signed',
          icon: 'create-outline' as const,
          onPress: () => router.push(`/jobs/${job.id}/change/${unsigned.id}`),
        }
      : { label: 'Save & Export', icon: 'share-outline' as const, onPress: openExport };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: Spacing.lg, paddingBottom: Spacing.xxl }}>
        <View style={styles.header}>
          <View style={{ flex: 1, gap: Spacing.xs }}>
            <Title>{job.clientName}</Title>
            <Subtitle>{job.siteAddress || 'No site address yet'}</Subtitle>
          </View>
          <SyncBadge compact />
        </View>
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Icon name="call-outline" size={14} color={theme.textSecondary} />
            <Text style={{ color: theme.textSecondary }}>{job.clientPhone || 'No phone'}</Text>
          </View>
          <View style={styles.metaItem}>
            <Icon name="mail-outline" size={14} color={theme.textSecondary} />
            <Text style={{ color: theme.textSecondary }}>{job.clientEmail || 'No email'}</Text>
          </View>
        </View>
        {job.notes ? <Text style={{ color: theme.text, lineHeight: 22 }}>{job.notes}</Text> : null}

        <View style={[styles.hero, { backgroundColor: theme.ink }]}>
          <Text style={styles.totalLabel}>Live running total</Text>
          <Text style={[styles.total, tabularNums]}>{formatCad(totals.runningTotalCents)}</Text>
          <Text style={[styles.totalMeta, tabularNums]}>
            Quote {formatCad(totals.quote.totalCents)}
            {quote?.hstEnabled ?? job.hstEnabled ? ' incl. 13% HST' : ''} · Signed changes{' '}
            {formatCad(totals.signedChangeTotalCents)}
          </Text>
        </View>

        <PrimaryButton label={nextAction.label} icon={nextAction.icon} onPress={nextAction.onPress} />
        <View style={styles.actions}>
          {quote ? (
            <View style={{ flex: 1 }}>
              <SecondaryButton
                label="Edit quote"
                icon="create-outline"
                onPress={() => router.push(`/jobs/${job.id}/quote`)}
              />
            </View>
          ) : null}
          {quote && unsigned ? (
            <View style={{ flex: 1 }}>
              <SecondaryButton label="Save & Export" icon="share-outline" onPress={openExport} />
            </View>
          ) : null}
        </View>
        <View style={styles.actions}>
          <View style={{ flex: 1 }}>
            <SecondaryButton
              label="Log a change"
              icon="add-circle-outline"
              onPress={() => router.push(`/jobs/${job.id}/change/new`)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <SecondaryButton
              label="Draft quote"
              icon="sparkles-outline"
              onPress={() => router.push(`/jobs/${job.id}/ai-draft`)}
            />
          </View>
        </View>
        <SecondaryButton label="Edit job" icon="pencil-outline" onPress={() => router.push(`/jobs/${job.id}/edit`)} />

        <SectionLabel>Timeline</SectionLabel>
        <Card>
          <View style={styles.cardTop}>
            <View style={[styles.timelineIcon, { backgroundColor: theme.backgroundSelected }]}>
              <Icon name="document-text-outline" size={16} color={theme.accent} />
            </View>
            <Text style={[styles.itemTitle, { color: theme.text, flex: 1 }]}>Original quote</Text>
            <Pill
              label={quote ? 'Quoted' : 'Draft'}
              icon={quote ? 'checkmark-circle' : 'time-outline'}
              tone={quote ? 'quote' : 'warning'}
            />
          </View>
          <Money style={{ color: theme.textSecondary }}>
            {quote
              ? `${lines.length} line ${lines.length === 1 ? 'item' : 'items'} · ${formatCad(totals.quote.totalCents)}`
              : 'No quote saved yet'}
          </Money>
        </Card>
        {orders.length === 0 ? (
          <Subtitle>No change orders yet. Log an extra or credit when the job changes.</Subtitle>
        ) : (
          orders.map((order) => (
            <Tappable key={order.id} onPress={() => router.push(`/jobs/${job.id}/change/${order.id}`)} style={{ width: '100%' }}>
              <Card>
                <View style={styles.cardTop}>
                  <View style={[styles.timelineIcon, { backgroundColor: order.status === 'signed' ? '#ECFDF5' : '#FFFBEB' }]}>
                    <Icon
                      name={order.status === 'signed' ? 'lock-closed' : 'alert-circle-outline'}
                      size={16}
                      color={order.status === 'signed' ? theme.signed : theme.warning}
                    />
                  </View>
                  <Text style={[styles.itemTitle, { color: theme.text, flex: 1 }]}>{order.title}</Text>
                  <Pill
                    label={order.status === 'signed' ? 'Signed Changes' : 'Needs signature'}
                    icon={order.status === 'signed' ? 'lock-closed' : 'create-outline'}
                    tone={order.status === 'signed' ? 'locked' : 'warning'}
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
  header: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hero: { borderRadius: Radius.card, padding: Spacing.xl, gap: Spacing.sm },
  totalLabel: { color: '#CBD5E1', fontSize: 13, fontWeight: '700' },
  total: { color: '#FFFFFF', fontSize: 32, fontWeight: '800' },
  totalMeta: { color: '#E2E8F0', fontSize: 14, lineHeight: 20 },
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
