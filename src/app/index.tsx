import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { BottomNav } from '@/components/BottomNav';
import { SyncBadge } from '@/components/SyncBadge';
import { FadeSlideIn, PressScale } from '@/components/motion';
import { Card, Field, Pill, PrimaryButton, Screen, Subtitle, Title } from '@/components/ui';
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
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={[styles.brand, { color: theme.accent }]}>SITEPROOF</Text>
            <Title>Jobs</Title>
            <Subtitle>Quote on site. Sign the change before you leave.</Subtitle>
          </View>
          <SyncBadge />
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
          contentContainerStyle={{ gap: Spacing.two, paddingBottom: 24 }}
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
          renderItem={({ item, index }) => (
            <FadeSlideIn index={index}>
              <PressScale onPress={() => router.push(`/jobs/${item.id}`)}>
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
              </PressScale>
            </FadeSlideIn>
          )}
        />
      </Screen>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  brand: { fontSize: 12, fontWeight: '800', letterSpacing: 1.2 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  jobName: { fontSize: 20, fontWeight: '800' },
});
