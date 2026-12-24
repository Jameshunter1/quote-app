import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { BottomNav } from '@/components/BottomNav';
import { Icon } from '@/components/Icon';
import { SyncBadge } from '@/components/SyncBadge';
import { EmptyState, Money, Pill, Screen, Surface, Tappable, Title } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { listSignedProofRecords, type SignedProofRecord } from '@/db/repository';
import { formatRelativeTime } from '@/domain/jobActivity';
import { formatCad } from '@/domain/money';
import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

export default function ProofScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const { revision } = useAppState();
  const [records, setRecords] = useState<SignedProofRecord[]>([]);

  useEffect(() => {
    listSignedProofRecords(db).then(setRecords);
  }, [db, revision]);

  return (
    <View style={{ flex: 1 }}>
      <Screen edges={['top', 'left', 'right']} style={{ paddingBottom: 0 }}>
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 4 }}>
            <Title>Proof</Title>
            <Text style={{ color: theme.textSecondary, fontSize: 15, lineHeight: 22 }}>
              Signed change orders locked on this phone.
            </Text>
          </View>
          <SyncBadge compact />
        </View>
        <FlatList
          data={records}
          keyExtractor={(item) => item.id}
          style={{ flex: 1 }}
          contentContainerStyle={{ gap: Spacing.md, paddingBottom: Spacing.xxl }}
          ListEmptyComponent={
            <EmptyState
              icon="shield-checkmark-outline"
              title="No signed changes yet"
              body="After the customer signs, the locked proof record lives here."
            />
          }
          renderItem={({ item }) => (
            <Tappable onPress={() => router.push(`/jobs/${item.jobId}/change/${item.id}`)} style={{ width: '100%' }}>
              <Surface style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={[styles.iconWrap, { backgroundColor: theme.signedWash }]}>
                    <Icon name="lock-closed" size={16} color={theme.signed} />
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={[styles.title, { color: theme.text }]}>{item.title}</Text>
                    <Text style={{ color: theme.textSecondary }}>
                      {item.clientName}
                      {item.siteAddress ? ` · ${item.siteAddress}` : ''}
                    </Text>
                  </View>
                </View>
                <View style={styles.metaRow}>
                  <Pill label="Signed" icon="lock-closed" tone="success" />
                  <Text style={[styles.when, { color: theme.signed, flex: 1 }]}>
                    Signed {item.signedAtUtc ? formatRelativeTime(item.signedAtUtc) : 'on this phone'}
                    {item.customerName ? ` · ${item.customerName}` : ''}
                  </Text>
                </View>
                <Money style={{ color: theme.textSecondary, fontWeight: '700' }}>
                  {formatCad(item.priceDeltaCents)} before HST
                </Money>
              </Surface>
            </Tappable>
          )}
        />
      </Screen>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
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
