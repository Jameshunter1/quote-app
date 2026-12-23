import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';

import { Field, PrimaryButton, Screen, Subtitle } from '@/components/ui';
import { createJob, getSettings } from '@/db/repository';
import { useAppState } from '@/store/AppState';

export default function NewJobScreen() {
  const db = useSQLiteContext();
  const { refresh } = useAppState();
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [hstEnabled, setHstEnabled] = useState(true);
  const [error, setError] = useState('');

  async function save() {
    if (!clientName.trim()) {
      setError('Enter the customer name before saving the job.');
      return;
    }
    const settings = await getSettings(db);
    const job = await createJob(db, {
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      clientEmail: clientEmail.trim(),
      siteAddress: siteAddress.trim(),
      notes: notes.trim(),
      hstEnabled: hstEnabled ?? settings.defaultHstEnabled,
    });
    refresh();
    router.replace(`/jobs/${job.id}`);
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 40 }}>
        <Subtitle>Works offline. The job stays on this phone until sync is available.</Subtitle>
        <Field label="Client name" value={clientName} onChangeText={setClientName} autoCapitalize="words" />
        <Field label="Phone" value={clientPhone} onChangeText={setClientPhone} keyboardType="phone-pad" />
        <Field label="Email" value={clientEmail} onChangeText={setClientEmail} keyboardType="email-address" autoCapitalize="none" />
        <Field label="Site address" value={siteAddress} onChangeText={setSiteAddress} />
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline style={{ minHeight: 96, textAlignVertical: 'top' }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 17, fontWeight: '700' }}>Apply Ontario HST (13%)</Text>
          <Switch value={hstEnabled} onValueChange={setHstEnabled} />
        </View>
        {error ? <Text style={{ color: '#991B1B', fontWeight: '700' }}>{error}</Text> : null}
        <PrimaryButton label="Save job" onPress={save} />
      </ScrollView>
    </Screen>
  );
}
