import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';

import { SyncBadge } from '@/components/SyncBadge';
import { Field, PrimaryButton, Screen, SecondaryButton, Subtitle } from '@/components/ui';
import { getSettings, saveSettings } from '@/db/repository';
import type { AppSettings } from '@/domain/types';
import { isSupabaseConfigured } from '@/services/config';
import { notice } from '@/services/notice';
import { getSupabaseClient } from '@/services/supabase';
import { useAppState } from '@/store/AppState';
import { useTheme } from '@/hooks/use-theme';

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const { refresh, syncNow } = useAppState();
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
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 48 }}>
        <SyncBadge />
        <Subtitle>
          {configured
            ? 'Supabase is configured. Sign in to sync jobs, photos, quotes, and signed change orders.'
            : 'No Supabase credentials yet. The app is fully usable in local mode.'}
        </Subtitle>
        <Field
          label="Company name"
          value={settings.companyName}
          onChangeText={(companyName) => setSettings((current) => ({ ...current, companyName }))}
        />
        <Field
          label="Contractor name"
          value={settings.contractorName}
          onChangeText={(contractorName) => setSettings((current) => ({ ...current, contractorName }))}
        />
        <Field
          label="Contractor phone"
          value={settings.contractorPhone}
          onChangeText={(contractorPhone) => setSettings((current) => ({ ...current, contractorPhone }))}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: theme.text, fontSize: 17, fontWeight: '700' }}>Default Ontario HST (13%)</Text>
          <Switch
            value={settings.defaultHstEnabled}
            onValueChange={(defaultHstEnabled) => setSettings((current) => ({ ...current, defaultHstEnabled }))}
          />
        </View>
        <PrimaryButton label="Save company details" onPress={save} />
        <Field label="Sync email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
        <Field label="Sync password" value={password} onChangeText={setPassword} secureTextEntry />
        <SecondaryButton label="Sign in / create sync account" onPress={signIn} />
        <SecondaryButton label="Sync now" onPress={() => syncNow()} />
        <SecondaryButton label="Sign out of sync" onPress={signOut} />
      </ScrollView>
    </Screen>
  );
}
