import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { BottomNav } from '@/components/BottomNav';
import { SyncBadge } from '@/components/SyncBadge';
import { Card, Field, Pill, PrimaryButton, Screen, Subtitle, Tappable, Title } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getJobRunningTotalCents, listJobs } from '@/db/repository';
import { formatCad } from '@/domain/money';
import type { Job } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

export default function JobsScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const { revision } = useAppState();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [totals, setTotals] = useState<Record<string, number>>({});
  const [query, setQuery] = useState('');

  useEffect(() => {
    (async () => {
      const nextJobs = await listJobs(db);
      setJobs(nextJobs);
      const nextTotals: Record<string, number> = {};
      for (const job of nextJobs) {
        nextTotals[job.id] = await getJobRunningTotalCents(db, job);
      }
      setTotals(nextTotals);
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
            <SyncBadge />
          </View>
          <Title>Jobs</Title>
          <Subtitle>Quote on site. Sign the change before you leave.</Subtitle>
        </View>
        <PrimaryButton label="Start a new job" onPress={() => router.push('/jobs/new')} />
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
            <Card>
              <Text style={[styles.jobName, { color: theme.text }]}>
                {jobs.length === 0 ? 'No jobs yet' : 'No matching jobs'}
              </Text>
              <Subtitle>
                {jobs.length === 0
                  ? 'Create the first job on site. It stays on this phone even with no signal.'
                  : 'Try the client name, street, or phone number.'}
              </Subtitle>
            </Card>
          }
          renderItem={({ item }) => (
            <Tappable onPress={() => router.push(`/jobs/${item.id}`)}>
              <Card>
                <View style={styles.cardTop}>
                  <Text style={[styles.jobName, { color: theme.text, flex: 1 }]}>{item.clientName}</Text>
                  <Pill label={item.hstEnabled ? 'HST on' : 'No HST'} tone={item.hstEnabled ? 'success' : 'neutral'} />
                </View>
                <Text style={{ color: theme.textSecondary, fontSize: 16 }}>{item.siteAddress || 'No site address yet'}</Text>
                <Text style={{ color: theme.ink, fontSize: 20, fontWeight: '800' }}>
                  {formatCad(totals[item.id] ?? 0)}
                </Text>
              </Card>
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
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  jobName: { fontSize: 20, fontWeight: '800' },
});
