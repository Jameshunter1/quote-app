import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { BottomNav } from '@/components/BottomNav';
import { Icon } from '@/components/Icon';
import { SyncBadge } from '@/components/SyncBadge';
import { EmptyState, Field, Money, Pill, PrimaryButton, Screen, Subtitle, Tappable, Title } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { getJobRunningTotalCents, getQuoteForJob, listChangeOrders, listJobs } from '@/db/repository';
import { formatCad } from '@/domain/money';
import type { Job } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

type JobStatus = 'Draft' | 'Quoted' | 'Signed Changes';

interface JobCard extends Job {
  totalCents: number;
  status: JobStatus;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'J';
}

export default function JobsScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const { revision } = useAppState();
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    (async () => {
      const nextJobs = await listJobs(db);
      const cards: JobCard[] = [];
      for (const job of nextJobs) {
        const quote = await getQuoteForJob(db, job.id);
        const orders = await listChangeOrders(db, job.id);
        const status: JobStatus = orders.some((order) => order.status === 'signed')
          ? 'Signed Changes'
          : quote
            ? 'Quoted'
            : 'Draft';
        cards.push({
          ...job,
          totalCents: await getJobRunningTotalCents(db, job),
          status,
        });
      }
      setJobs(cards);
    })();
  }, [db, revision]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return jobs;
    }
    return jobs.filter((job) =>
      [job.clientName, job.siteAddress, job.clientPhone].some((value) => value.toLowerCase().includes(needle)),
    );
  }, [jobs, query]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <Screen edges={['top', 'left', 'right']} style={{ paddingBottom: 0 }}>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <Text style={[styles.brand, { color: theme.accent }]}>SITEPROOF</Text>
            <SyncBadge compact />
          </View>
          <Title>Jobs</Title>
          <Subtitle>Quote on site. Sign the change before you leave.</Subtitle>
        </View>
        <PrimaryButton label="Start a new job" icon="add" onPress={() => router.push('/jobs/new')} />
        <Field
          label="Find a job"
          placeholder="Client, address, or phone"
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
        />
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          style={{ flex: 1 }}
          contentContainerStyle={{ gap: Spacing.md, paddingBottom: Spacing.xxl }}
          ListEmptyComponent={
            <EmptyState
              icon={jobs.length === 0 ? 'briefcase-outline' : 'search-outline'}
              title={jobs.length === 0 ? 'No jobs yet' : 'No matching jobs'}
              body={
                jobs.length === 0
                  ? 'Create the first job on site. It stays on this phone even with no signal.'
                  : 'Try the client name, street, or phone number.'
              }
            />
          }
          renderItem={({ item }) => (
            <Tappable onPress={() => router.push(`/jobs/${item.id}`)} style={{ width: '100%' }}>
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                    shadowColor: theme.shadow,
                  },
                ]}>
                <View style={[styles.avatar, { backgroundColor: theme.backgroundSelected }]}>
                  <Text style={[styles.avatarLabel, { color: theme.accent }]}>{initials(item.clientName)}</Text>
                </View>
                <View style={styles.cardBody}>
                  <View style={styles.cardTop}>
                    <Text style={[styles.jobName, { color: theme.text, flex: 1 }]} numberOfLines={1}>
                      {item.clientName}
                    </Text>
                    <Pill
                      label={item.status}
                      tone={item.status === 'Signed Changes' ? 'locked' : item.status === 'Quoted' ? 'quote' : 'warning'}
                    />
                  </View>
                  <Text style={{ color: theme.textSecondary, fontSize: 14 }} numberOfLines={1}>
                    {item.siteAddress || 'No site address yet'}
                  </Text>
                  <Money style={{ color: theme.ink, fontSize: 18, fontWeight: '800' }}>{formatCad(item.totalCents)}</Money>
                </View>
                <Icon name="chevron-forward" size={16} color={theme.textSecondary} />
              </View>
            </Tappable>
          )}
        />
      </Screen>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.xs },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  brand: { fontSize: 12, fontWeight: '800', letterSpacing: 1.2 },
  card: {
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLabel: { fontSize: 14, fontWeight: '800' },
  cardBody: { flex: 1, gap: 4 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  jobName: { fontSize: 17, fontWeight: '800' },
});
