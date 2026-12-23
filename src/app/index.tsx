import { Link, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { SyncBadge } from '@/components/SyncBadge';
import { Card, PrimaryButton, Screen, Subtitle, Title } from '@/components/ui';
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

  return (
    <Screen>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 6 }}>
          <Title>SiteProof</Title>
          <Subtitle>Quote it on site. Sign the change on the spot.</Subtitle>
        </View>
        <SyncBadge />
      </View>
      <PrimaryButton label="New job" onPress={() => router.push('/jobs/new')} />
      <View style={styles.links}>
        <Link href="/price-list" style={[styles.link, { color: theme.text }]}>
          Price list
        </Link>
        <Link href="/settings" style={[styles.link, { color: theme.text }]}>
          Settings
        </Link>
      </View>
      <FlatList
        data={jobs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ gap: Spacing.two, paddingBottom: 40 }}
        ListEmptyComponent={<Subtitle>No jobs yet. Create one on site, even with no signal.</Subtitle>}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/jobs/${item.id}`)}>
            <Card>
              <Text style={[styles.jobName, { color: theme.text }]}>{item.clientName}</Text>
              <Text style={{ color: theme.textSecondary, fontSize: 16 }}>{item.siteAddress || 'No site address'}</Text>
              <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
                Running total {formatCad(totals[item.id] ?? 0)}
              </Text>
            </Card>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  links: { flexDirection: 'row', gap: 16 },
  link: { fontSize: 17, fontWeight: '800', textDecorationLine: 'underline' },
  jobName: { fontSize: 20, fontWeight: '800' },
});
