import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { BottomNav } from '@/components/BottomNav';
import { SyncBadge } from '@/components/SyncBadge';
import { Card, EmptyState, Field, FormKeyboard, HeroCard, LoadingState, PrimaryButton, Screen, SecondaryButton, SectionLabel, Subtitle, ToggleRow } from '@/components/ui';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { getSettings, saveSettings } from '@/db/repository';
import type { AppSettings } from '@/domain/types';
import { isSupabaseConfigured } from '@/services/config';
import { notice } from '@/services/notice';
import { getSupabaseClient } from '@/services/supabase';
import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const { refresh, syncNow, localMode } = useAppState();
  const [settings, setSettings] = useState<AppSettings>({
    companyName: '',
    contractorName: '',
    contractorPhone: '',
    defaultHstEnabled: true,
  });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const configured = isSupabaseConfigured();

  useEffect(() => {
    getSettings(db)
      .then((next) => {
        setSettings(next);
        setLoaded(true);
      })
      .catch(() => {
        setLoadError('Could not load settings on this device. Try again.');
        setLoaded(true);
      });
  }, [db, reloadKey]);

  async function save() {
    if (!loaded || loadError) {
      return;
    }
    try {
      await saveSettings(db, settings);
    } catch (err) {
      notice('Could not save settings', err instanceof Error ? err.message : 'Try again.');
      return;
    }
    refresh();
    notice('Saved', 'Company details will appear on PDF records.');
  }

  async function setDefaultHst(defaultHstEnabled: boolean) {
    if (!loaded || loadError) {
      return;
    }
    const next = { ...settings, defaultHstEnabled };
    setSettings(next);
    try {
      await saveSettings(db, next);
      refresh();
    } catch (err) {
      setSettings(settings);
      notice('Could not save settings', err instanceof Error ? err.message : 'Try again.');
    }
  }

  async function signIn() {
    const supabase = getSupabaseClient();
    if (!supabase) {
      notice('Local mode', 'Add Supabase credentials to .env to enable sync.');
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      const signUp = await supabase.auth.signUp({ email: email.trim(), password });
      if (signUp.error) {
        notice('Sign-in failed', signUp.error.message);
        return;
      }
    }
    await syncNow();
    notice('Signed in', 'Pending changes will sync when you are online.');
  }

  async function signOut() {
    await getSupabaseClient()?.auth.signOut();
    refresh();
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen edges={['top', 'left', 'right']} style={{ paddingBottom: 0, paddingTop: 8 }}>
        <FormKeyboard>
        <ScrollView
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
          contentContainerStyle={{ gap: 12, paddingBottom: BottomTabInset }}
          keyboardShouldPersistTaps="handled">
          <HeroCard style={{ padding: Spacing.lg, gap: Spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <Text style={{ color: theme.heroText, fontSize: 24, lineHeight: 28, fontWeight: '800', letterSpacing: -0.4 }}>
                Settings
              </Text>
              <SyncBadge compact />
            </View>
            <Text style={{ color: theme.heroMuted, fontSize: 15, lineHeight: 22 }}>
              {configured
                ? 'Cloud sync is ready. Sign in to back up jobs, photos, quotes, and signed proof records.'
                : 'Local mode. Jobs, quotes, and signatures still work with no account.'}
            </Text>
          </HeroCard>
          {!loaded ? <LoadingState label="Loading settings…" /> : null}
          {loadError ? (
            <>
              <EmptyState icon="alert-circle-outline" title="Settings could not load" body={loadError} />
              <PrimaryButton
                label="Try again"
                icon="refresh-outline"
                onPress={() => {
                  setLoaded(false);
                  setLoadError('');
                  setReloadKey((value) => value + 1);
                }}
              />
            </>
          ) : null}
          {loaded && !loadError ? (
          <>
          <SectionLabel>COMPANY PROFILE</SectionLabel>
          <Card style={{ padding: 12 }}>
            <Field
              label="Company name"
              value={settings.companyName}
              onChangeText={(companyName) => setSettings((current) => ({ ...current, companyName }))}
              placeholder="SiteProof Contracting"
            />
            <Field
              label="Contractor name"
              value={settings.contractorName}
              onChangeText={(contractorName) => setSettings((current) => ({ ...current, contractorName }))}
              placeholder="Name on the PDF"
            />
            <Field
              label="Contractor phone"
              value={settings.contractorPhone}
              onChangeText={(contractorPhone) => setSettings((current) => ({ ...current, contractorPhone }))}
              placeholder="416-555-0100"
              keyboardType="phone-pad"
            />
            <PrimaryButton label="Save company details" icon="save-outline" onPress={save} />
          </Card>
          <SectionLabel>TAX & DEFAULTS</SectionLabel>
          <Card style={{ padding: 12 }}>
            <ToggleRow
              label="Default Ontario HST (13%)"
              hint="New jobs start with this tax setting."
              value={settings.defaultHstEnabled}
              onValueChange={setDefaultHst}
            />
          </Card>
          <SectionLabel>CLOUD SYNC</SectionLabel>
          <Card style={{ padding: 12 }}>
            {configured ? (
              localMode ? (
                <>
                  <Field
                    label="Sync email"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="you@company.com"
                  />
                  <Field
                    label="Sync password"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    placeholder="Account password"
                  />
                  <PrimaryButton label="Sign in or create sync account" icon="log-in-outline" onPress={signIn} />
                </>
              ) : (
                <>
                  <SecondaryButton label="Sync now" icon="sync-outline" onPress={() => syncNow()} />
                  <SecondaryButton label="Sign out of sync" icon="log-out-outline" onPress={signOut} />
                </>
              )
            ) : (
              <Subtitle>Cloud sync stays off until credentials are added. Local jobs and signatures still work.</Subtitle>
            )}
          </Card>
          </>
          ) : null}
        </ScrollView>
        </FormKeyboard>
      </Screen>
      <BottomNav />
    </View>
  );
}
