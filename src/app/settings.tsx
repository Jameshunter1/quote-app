import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { BottomNav } from '@/components/BottomNav';
import { SyncBadge } from '@/components/SyncBadge';
import { Card, Field, PrimaryButton, Screen, SecondaryButton, SectionLabel, Subtitle, Title, ToggleRow } from '@/components/ui';
import { getSettings, saveSettings } from '@/db/repository';
import type { AppSettings } from '@/domain/types';
import { isSupabaseConfigured } from '@/services/config';
import { notice } from '@/services/notice';
import { getSupabaseClient } from '@/services/supabase';
import { useAppState } from '@/store/AppState';

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const { refresh, syncNow, localMode } = useAppState();
  const [settings, setSettings] = useState<AppSettings>({
    companyName: '',
    contractorName: '',
    contractorPhone: '',
    defaultHstEnabled: true,
  });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const configured = isSupabaseConfigured();

  useEffect(() => {
    getSettings(db).then(setSettings);
  }, [db]);

  async function save() {
    await saveSettings(db, settings);
    refresh();
    notice('Saved', 'Company details will appear on PDF records.');
  }

  async function setDefaultHst(defaultHstEnabled: boolean) {
    const next = { ...settings, defaultHstEnabled };
    setSettings(next);
    await saveSettings(db, next);
    refresh();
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
      <Screen edges={['top', 'left', 'right']} style={{ paddingBottom: 0 }}>
        <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <Title>Settings</Title>
            <SyncBadge compact />
          </View>
          <Subtitle>
            {configured
              ? 'Cloud sync is ready. Sign in to back up jobs, photos, quotes, and signed proof records.'
              : 'This device is in local mode. Jobs, quotes, and signatures still work with no account.'}
          </Subtitle>
          <SectionLabel>COMPANY PROFILE</SectionLabel>
          <Card>
            <Field
              label="Company name"
              hint="Shown at the top of quote and change-order PDFs."
              value={settings.companyName}
              onChangeText={(companyName) => setSettings((current) => ({ ...current, companyName }))}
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
          <Card>
            <ToggleRow
              label="Default Ontario HST (13%)"
              hint="New jobs start with this tax setting."
              value={settings.defaultHstEnabled}
              onValueChange={setDefaultHst}
            />
          </Card>
          <SectionLabel>CLOUD SYNC</SectionLabel>
          <Card>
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
              <Subtitle>Cloud sync stays off until Supabase credentials are added. Local jobs and signatures keep working.</Subtitle>
            )}
          </Card>
        </ScrollView>
      </Screen>
      <BottomNav />
    </View>
  );
}
