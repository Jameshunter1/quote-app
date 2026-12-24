import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, StyleSheet, Text, View } from 'react-native';

import { BottomNav } from '@/components/BottomNav';
import { Icon, type IconName } from '@/components/Icon';
import { SyncBadge } from '@/components/SyncBadge';
import {
  Chip,
  EmptyState,
  HeroCard,
  Money,
  Pill,
  PrimaryButton,
  Screen,
  SearchField,
  Surface,
  Tappable,
} from '@/components/ui';
import { BottomTabInset, Radius, Spacing, tabularNums } from '@/constants/theme';
import { getQuoteForJob, getJobRunningTotalCents, listChangeOrders, listJobs, listQuoteLines } from '@/db/repository';
import { jobActivityLine, jobListStatus, jobScopeSummary, jobStatusPillLabel, quoteNeedsFollowUp, type JobListStatus } from '@/domain/jobActivity';
import { formatCad } from '@/domain/money';
import { isQuoteLocked } from '@/domain/quoteSign';
import type { Job } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { openExternalUrl } from '@/services/openUrl';
import { useAppState } from '@/store/AppState';

type JobFilter = 'All' | JobListStatus;

interface JobCard extends Job {
  totalCents: number;
  status: JobListStatus;
  quoteSigned: boolean;
  signedChangeCount: number;
  awaitingSignature: boolean;
  scope: string;
  activity: string;
  followUp: boolean;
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

function directionsUrl(address: string): string {
  const query = encodeURIComponent(address);
  if (Platform.OS === 'ios') {
    return `http://maps.apple.com/?q=${query}`;
  }
  if (Platform.OS === 'android') {
    return `geo:0,0?q=${query}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

async function openAction(url: string, missing: string) {
  await openExternalUrl(url, missing);
}

function QuickAction({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: IconName;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.quickAction,
        {
          borderColor: theme.border,
          backgroundColor: disabled ? theme.surfaceMuted : theme.backgroundElement,
          opacity: disabled ? 0.72 : 1,
        },
      ]}>
      <Icon name={icon} size={16} color={disabled ? theme.disabled : theme.accent} />
      <Text style={[styles.quickLabel, { color: disabled ? theme.disabled : theme.text }]}>{label}</Text>
    </Tappable>
  );
}

export default function JobsScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const { revision } = useAppState();
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<JobFilter>('All');
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const nextJobs = await listJobs(db);
        const cards: JobCard[] = [];
        for (const job of nextJobs) {
          const quote = await getQuoteForJob(db, job.id);
          const lines = quote ? await listQuoteLines(db, quote.id) : [];
          const orders = await listChangeOrders(db, job.id);
          const signed = orders.filter((order) => order.status === 'signed');
          const unsigned = orders.find((order) => order.status !== 'signed');
          const quoteLocked = isQuoteLocked(quote);
          const status = jobListStatus({
            hasQuote: Boolean(quote),
            quoteSigned: quoteLocked,
            signedChangeCount: signed.length,
          });
          const latestSigned = signed
            .map((order) => order.signedAtUtc)
            .filter((value): value is string => Boolean(value))
            .sort()
            .at(-1);
          const awaitingSignature = Boolean(unsigned) || Boolean(quote && !quoteLocked);
          cards.push({
            ...job,
            totalCents: await getJobRunningTotalCents(db, job),
            status,
            quoteSigned: quoteLocked,
            signedChangeCount: signed.length,
            awaitingSignature,
            scope: jobScopeSummary(
              job.notes,
              lines.map((line) => line.name),
            ),
            activity: jobActivityLine({
              hasQuote: Boolean(quote),
              quoteUpdatedAt: quote?.updatedAt,
              quoteSigned: quoteLocked,
              quoteSignedAt: quote?.signedAtUtc,
              createdAt: job.createdAt,
              awaitingSignature: Boolean(unsigned),
              unsignedSince: unsigned?.createdAt,
              signedAt: latestSigned,
            }),
            followUp: quoteNeedsFollowUp({
              hasQuote: Boolean(quote),
              quoteUpdatedAt: quote?.updatedAt,
              quoteSigned: quoteLocked,
              hasSignedChange: signed.length > 0,
              awaitingSignature: Boolean(unsigned),
            }),
          });
        }
        setJobs(cards);
        setLoadError('');
      } catch {
        setLoadError('Could not load jobs on this device. Try again.');
      }
    })();
  }, [db, revision, reloadKey]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return jobs.filter((job) => {
      const matchesFilter = filter === 'All' || job.status === filter;
      const matchesQuery =
        !needle ||
        [job.clientName, job.siteAddress, job.clientPhone, job.scope, job.notes].some((value) =>
          value.toLowerCase().includes(needle),
        );
      return matchesFilter && matchesQuery;
    });
  }, [jobs, query, filter]);

  const draftCount = jobs.filter((job) => job.status === 'Draft').length;
  const quotedCount = jobs.filter((job) => job.status === 'Quoted').length;
  const signedCount = jobs.filter((job) => job.status === 'Signed').length;
  const signatureCount = jobs.filter((job) => job.awaitingSignature).length;
  const followUps = jobs.filter((job) => job.followUp);
  const filterCounts: Record<JobFilter, number> = {
    All: jobs.length,
    Draft: draftCount,
    Quoted: quotedCount,
    Signed: signedCount,
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen edges={['top', 'left', 'right']} style={{ paddingBottom: 0, paddingTop: 8 }}>
        <HeroCard style={styles.hero}>
          <View style={styles.brandRow}>
            <View style={{ gap: 2, flex: 1 }}>
              <Text style={[styles.brand, { color: theme.heroAccent }]}>SITEPROOF</Text>
              <Text style={[styles.heroTitle, { color: theme.heroText }]}>Jobs</Text>
            </View>
            <SyncBadge compact />
          </View>
          {jobs.length > 0 ? (
            <View style={styles.summary}>
              <Text style={[styles.summaryText, tabularNums, { color: theme.heroText }]}>
                {jobs.length} {jobs.length === 1 ? 'job' : 'jobs'}
              </Text>
              <Text style={[styles.summaryText, tabularNums, { color: theme.heroWarn }]}>{draftCount} draft</Text>
              <View
                style={[
                  styles.signStat,
                  { backgroundColor: theme.cardFrom },
                ]}>
                <Text
                  style={[
                    styles.signStatText,
                    tabularNums,
                    { color: theme.accentDeep },
                  ]}>
                  {signatureCount} to sign
                </Text>
              </View>
            </View>
          ) : null}
        </HeroCard>
        <PrimaryButton label="Start a new job" icon="add" onPress={() => router.push('/jobs/new')} />
        {loadError ? (
          <>
            <EmptyState icon="alert-circle-outline" title="Jobs could not load" body={loadError} />
            <PrimaryButton label="Try again" icon="refresh-outline" onPress={() => setReloadKey((value) => value + 1)} />
          </>
        ) : null}
        {followUps.length > 0 ? (
          <Tappable
            accessibilityRole="button"
            accessibilityLabel={`Follow up on ${followUps[0].clientName}`}
            onPress={() => router.push(`/jobs/${followUps[0].id}`)}
            style={{ width: '100%' }}>
            <View style={[styles.nudge, { backgroundColor: theme.warningWash, borderColor: theme.warning }]}>
              <Icon name="alert-circle-outline" size={18} color={theme.warning} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.nudgeTitle, { color: theme.warning }]}>
                  {followUps.length === 1 ? 'Follow up on this job' : `${followUps.length} jobs need a follow-up`}
                </Text>
                <Text style={{ color: theme.text, fontWeight: '700' }}>
                  {followUps[0].clientName} · {followUps[0].activity}
                </Text>
              </View>
              <Icon name="chevron-forward" size={16} color={theme.warning} />
            </View>
          </Tappable>
        ) : null}
        {jobs.length > 0 ? (
          <>
            <SearchField value={query} onChangeText={setQuery} placeholder="Search client, address, phone, or scope" />
            <View style={styles.filters}>
              {(['All', 'Draft', 'Quoted', 'Signed'] as JobFilter[]).map((item) => (
                <Chip
                  key={item}
                  label={item}
                  count={filterCounts[item]}
                  active={filter === item}
                  onPress={() => setFilter(item)}
                />
              ))}
            </View>
          </>
        ) : null}
        {loadError ? null : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
          contentContainerStyle={{ gap: Spacing.md, paddingBottom: BottomTabInset }}
          ListEmptyComponent={
            <EmptyState
              icon={jobs.length === 0 ? 'briefcase-outline' : 'search-outline'}
              title={jobs.length === 0 ? 'No jobs yet' : 'No matching jobs'}
              body={
                jobs.length === 0
                  ? 'Create the first job on site. It stays on this device even with no signal.'
                  : 'Try another status, client name, street, phone number, or scope.'
              }
            />
          }
          renderItem={({ item }) => (
            <Surface style={styles.card}>
              <View
                style={[
                  styles.accent,
                  {
                    backgroundColor: item.awaitingSignature
                      ? theme.accent
                      : item.status === 'Signed' || item.status === 'Quoted'
                        ? theme.accentDeep
                        : theme.accent,
                  },
                ]}
              />
              <Tappable
                accessibilityRole="button"
                accessibilityLabel={`Open ${item.clientName}`}
                onPress={() => router.push(`/jobs/${item.id}`)}
                style={{ width: '100%' }}>
                <View style={styles.cardMain}>
                  <View
                    style={[
                      styles.avatar,
                      {
                        backgroundColor: item.awaitingSignature ? theme.warningWash : theme.backgroundSelected,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.avatarLabel,
                        { color: item.awaitingSignature ? theme.warning : theme.accent },
                      ]}>
                      {initials(item.clientName)}
                    </Text>
                  </View>
                  <View style={styles.cardBody}>
                    <Text style={[styles.jobName, { color: theme.text }]}>{item.clientName}</Text>
                    <View style={styles.cardTop}>
                      <Pill
                        label={jobStatusPillLabel({
                          awaitingSignature: item.awaitingSignature,
                          status: item.status,
                          quoteSigned: item.quoteSigned,
                          signedChangeCount: item.signedChangeCount,
                        })}
                        icon={
                          item.awaitingSignature
                            ? 'create-outline'
                            : item.status === 'Signed'
                              ? 'lock-closed'
                              : item.status === 'Quoted'
                                ? 'checkmark-circle'
                                : 'time-outline'
                        }
                        tone={
                          item.awaitingSignature
                            ? 'warning'
                            : item.status === 'Signed'
                              ? 'success'
                              : item.status === 'Quoted'
                                ? 'quote'
                                : 'warning'
                        }
                      />
                    </View>
                    <Text style={[styles.scope, { color: theme.text }]}>{item.scope}</Text>
                    <Text
                      style={[
                        styles.activity,
                        { color: item.followUp || item.awaitingSignature ? theme.warning : theme.quote },
                      ]}>
                      {item.activity}
                    </Text>
                    <Text style={{ color: theme.textSecondary, fontSize: 13 }}>
                      {item.siteAddress || 'No site address yet'}
                    </Text>
                    <Money style={{ color: theme.textSecondary, fontSize: 13, fontWeight: '700' }}>
                      {formatCad(item.totalCents)}
                    </Money>
                  </View>
                  <Icon name="chevron-forward" size={16} color={theme.textSecondary} />
                </View>
              </Tappable>
              <View style={styles.quickRow}>
                <QuickAction
                  icon="call-outline"
                  label="Call"
                  disabled={!item.clientPhone}
                  onPress={() => openAction(`tel:${item.clientPhone}`, 'No phone number on this job.')}
                />
                <QuickAction
                  icon="chatbubble-outline"
                  label="Text"
                  disabled={!item.clientPhone}
                  onPress={() => openAction(`sms:${item.clientPhone}`, 'No phone number on this job.')}
                />
                <QuickAction
                  icon="navigate-outline"
                  label="Directions"
                  disabled={!item.siteAddress}
                  onPress={() => openAction(directionsUrl(item.siteAddress), 'No site address on this job.')}
                />
              </View>
            </Surface>
          )}
        />
        )}
      </Screen>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { padding: Spacing.lg, gap: Spacing.sm },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  brand: { fontSize: 12, fontWeight: '800', letterSpacing: 1.2 },
  heroTitle: { fontSize: 24, lineHeight: 28, fontWeight: '800', letterSpacing: -0.4 },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  summaryText: { fontSize: 13, fontWeight: '800' },
  signStat: {
    borderRadius: 999,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  signStatText: { fontSize: 13, fontWeight: '800' },
  nudge: {
    borderWidth: 1,
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  nudgeTitle: { fontSize: 12, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, alignItems: 'center' },
  card: {
    padding: Spacing.md,
    paddingLeft: Spacing.lg,
    gap: Spacing.md,
    overflow: 'hidden',
  },
  accent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  cardMain: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLabel: { fontSize: 14, fontWeight: '800' },
  cardBody: { flex: 1, gap: 3, minWidth: 0 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'flex-start', gap: 8 },
  jobName: { fontSize: 17, fontWeight: '800', lineHeight: 22 },
  scope: { fontSize: 14, fontWeight: '700' },
  activity: { fontSize: 13, lineHeight: 18, fontWeight: '800' },
  quickRow: { flexDirection: 'row', gap: Spacing.sm },
  quickAction: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  quickLabel: { fontSize: 13, fontWeight: '800' },
});
