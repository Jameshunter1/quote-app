import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { BottomNav } from '@/components/BottomNav';
import { Icon } from '@/components/Icon';
import { SyncBadge } from '@/components/SyncBadge';
import { EmptyState, HeroCard, MissingState, Money, Pill, Screen, Surface, Tappable } from '@/components/ui';
import { BottomTabInset, Spacing } from '@/constants/theme';
import {
  listSignedProofRecords,
  listSignedQuoteProofRecords,
  type SignedProofRecord,
  type SignedQuoteProofRecord,
} from '@/db/repository';
import { formatRelativeTime } from '@/domain/jobActivity';
import { applyHst, formatCad } from '@/domain/money';
import { quoteTotals } from '@/domain/quoteMath';
import { listQuoteLines } from '@/db/repository';
import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

type ProofItem =
  | { kind: 'quote'; record: SignedQuoteProofRecord; totalCents: number }
  | { kind: 'change'; record: SignedProofRecord };

export default function ProofScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const { revision } = useAppState();
  const [quotes, setQuotes] = useState<(SignedQuoteProofRecord & { totalCents: number })[]>([]);
  const [changes, setChanges] = useState<SignedProofRecord[]>([]);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const signedQuotes = await listSignedQuoteProofRecords(db);
        const withTotals = [];
        for (const quote of signedQuotes) {
          const lines = await listQuoteLines(db, quote.id);
          withTotals.push({ ...quote, totalCents: quoteTotals(lines, quote.hstEnabled).totalCents });
        }
        setQuotes(withTotals);
        setChanges(await listSignedProofRecords(db));
        setLoadError('');
      } catch {
        setLoadError('Could not load signed records on this device. Try again.');
      }
    })();
  }, [db, revision, reloadKey]);

  const records = useMemo<ProofItem[]>(() => {
    const items: ProofItem[] = [
      ...quotes.map((record) => ({ kind: 'quote' as const, record, totalCents: record.totalCents })),
      ...changes.map((record) => ({ kind: 'change' as const, record })),
    ];
    return items.sort((a, b) => {
      const aTime = a.record.signedAtUtc ?? a.record.updatedAt;
      const bTime = b.record.signedAtUtc ?? b.record.updatedAt;
      return bTime.localeCompare(aTime);
    });
  }, [quotes, changes]);

  return (
    <View style={{ flex: 1 }}>
      <Screen edges={['top', 'left', 'right']} style={{ paddingBottom: 0, paddingTop: 8 }}>
        <HeroCard tone="proof" style={styles.hero}>
          <View style={styles.header}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.heroTitle, { color: theme.heroText }]}>Proof</Text>
            </View>
            <SyncBadge compact />
          </View>
          <Text style={{ color: theme.heroMuted, fontSize: 15, lineHeight: 22 }}>
            Signed quotes and change orders locked on this device.
          </Text>
        </HeroCard>
        {loadError ? (
          <MissingState
            title="Proof could not load"
            body={loadError}
            actionLabel="Back to jobs"
            onPress={() => router.replace('/')}
            onRetry={() => {
              setLoadError('');
              setReloadKey((value) => value + 1);
            }}
          />
        ) : (
        <FlatList
          data={records}
          keyExtractor={(item) => `${item.kind}-${item.record.id}`}
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
          contentContainerStyle={{ gap: Spacing.md, paddingBottom: BottomTabInset }}
          ListEmptyComponent={
            <EmptyState
              icon="shield-checkmark-outline"
              title="No signed records yet"
              body="After the customer signs a quote or change order, the locked proof lives here."
            />
          }
          renderItem={({ item }) => {
            const href =
              item.kind === 'quote'
                ? `/jobs/${item.record.jobId}/quote`
                : `/jobs/${item.record.jobId}/change/${item.record.id}`;
            const title = item.kind === 'quote' ? item.record.clientName : item.record.title;
            const amount =
              item.kind === 'quote'
                ? formatCad(item.totalCents)
                : formatCad(applyHst(item.record.priceDeltaCents, item.record.hstEnabled).totalCents);
            return (
              <Tappable
                accessibilityRole="button"
                accessibilityLabel={title}
                onPress={() => router.push(href)}
                style={{ width: '100%' }}>
                <Surface style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={[styles.iconWrap, { backgroundColor: theme.signedWash }]}>
                      <Icon name="lock-closed" size={16} color={theme.signed} />
                    </View>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
                      <Text style={{ color: theme.textSecondary }}>
                        {item.kind === 'quote'
                          ? item.record.siteAddress || 'Signed quote'
                          : `${item.record.clientName}${item.record.siteAddress ? ` · ${item.record.siteAddress}` : ''}`}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.metaRow}>
                    <Pill label={item.kind === 'quote' ? 'Quote signed' : 'Change signed'} icon="lock-closed" tone="success" />
                    <Text style={[styles.when, { color: theme.signed, flex: 1 }]}>
                      Signed {item.record.signedAtUtc ? formatRelativeTime(item.record.signedAtUtc) : 'on this device'}
                    </Text>
                  </View>
                  <Money style={{ color: theme.textSecondary, fontWeight: '700' }}>{amount}</Money>
                </Surface>
              </Tappable>
            );
          }}
        />
        )}
      </Screen>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { padding: Spacing.lg, gap: Spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heroTitle: { fontSize: 24, lineHeight: 28, fontWeight: '800', letterSpacing: -0.4 },
  card: { padding: Spacing.lg, gap: Spacing.sm },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 17, fontWeight: '800' },
  when: { fontSize: 13, fontWeight: '800' },
});
