import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BottomNav } from '@/components/BottomNav';
import { Icon } from '@/components/Icon';
import { SyncBadge } from '@/components/SyncBadge';
import {
  Chip,
  EmptyState,
  Money,
  Pill,
  PrimaryButton,
  Screen,
  SearchField,
  Subtitle,
  Tappable,
  Title,
} from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { getJobRunningTotalCents, getQuoteForJob, listChangeOrders, listJobs } from '@/db/repository';
import { formatCad } from '@/domain/money';
import type { Job } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

type JobStatus = 'Draft' | 'Quoted' | 'Signed Changes';
type JobFilter = 'All' | JobStatus;

interface JobCard extends Job {
  totalCents: number;
  status: JobStatus;
  awaitingSignature: boolean;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (
    parts
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'J'
  );
}

export default function JobsScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const { revision } = useAppState();
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<JobFilter>('All');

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
          awaitingSignature: orders.some((order) => order.status !== 'signed'),
        });
      }
      setJobs(cards);
    })();
  }, [db, revision]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return jobs.filter((job) => {
      const matchesFilter = filter === 'All' || job.status === filter;
      const matchesQuery =
        !needle ||
        [job.clientName, job.siteAddress, job.clientPhone].some((value) => value.toLowerCase().includes(needle));
      return matchesFilter && matchesQuery;
    });
  }, [jobs, query, filter]);

  const draftCount = jobs.filter((job) => job.status === 'Draft').length;
  const signatureCount = jobs.filter((job) => job.awaitingSignature).length;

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
        {jobs.length > 0 ? (
          <View style={[styles.summary, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
            <Text style={[styles.summaryText, { color: theme.text }]}>
              {jobs.length} {jobs.length === 1 ? 'job' : 'jobs'}
            </Text>
            <Text style={[styles.summaryText, { color: theme.warning }]}>{draftCount} draft</Text>
            <Text style={[styles.summaryText, { color: theme.quote }]}>{signatureCount} to sign</Text>
          </View>
        ) : null}
        <SearchField value={query} onChangeText={setQuery} placeholder="Search client, address, or phone" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filters}>
          {(['All', 'Draft', 'Quoted', 'Signed Changes'] as JobFilter[]).map((item) => (
            <Chip key={item} label={item} active={filter === item} onPress={() => setFilter(item)} />
          ))}
        </ScrollView>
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
                  : 'Try another status, client name, street, or phone number.'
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
                      label={item.awaitingSignature ? 'Needs signature' : item.status}
                      icon={
                        item.awaitingSignature
                          ? 'create-outline'
                          : item.status === 'Signed Changes'
                            ? 'lock-closed'
                            : item.status === 'Quoted'
                              ? 'checkmark-circle'
                              : 'time-outline'
                      }
                      tone={
                        item.awaitingSignature
                          ? 'warning'
                          : item.status === 'Signed Changes'
                            ? 'success'
                            : item.status === 'Quoted'
                              ? 'quote'
                              : 'warning'
                      }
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
  summary: {
    borderWidth: 1,
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  summaryText: { fontSize: 13, fontWeight: '800' },
  filterScroll: { flexGrow: 0, flexShrink: 0 },
  filters: { gap: Spacing.sm, paddingRight: Spacing.sm, alignItems: 'center' },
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
