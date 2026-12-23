import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';

import { Field, PrimaryButton, Screen } from '@/components/ui';
import { getJob, updateJob } from '@/db/repository';
import { notice } from '@/services/notice';
import { useAppState } from '@/store/AppState';

export default function EditJobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const { refresh } = useAppState();
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [hstEnabled, setHstEnabled] = useState(true);

  useEffect(() => {
    if (!id) return;
    getJob(db, id).then((job) => {
      if (!job) return;
      setClientName(job.clientName);
      setClientPhone(job.clientPhone);
      setClientEmail(job.clientEmail);
      setSiteAddress(job.siteAddress);
      setNotes(job.notes);
      setHstEnabled(job.hstEnabled);
    });
  }, [db, id]);

  async function save() {
    if (!id || !clientName.trim()) {
      notice('Client name required');
      return;
    }
    await updateJob(db, id, {
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      clientEmail: clientEmail.trim(),
      siteAddress: siteAddress.trim(),
      notes: notes.trim(),
      hstEnabled,
    });
    refresh();
    router.back();
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 40 }}>
        <Field label="Client name" value={clientName} onChangeText={setClientName} />
        <Field label="Phone" value={clientPhone} onChangeText={setClientPhone} keyboardType="phone-pad" />
        <Field label="Email" value={clientEmail} onChangeText={setClientEmail} autoCapitalize="none" />
        <Field label="Site address" value={siteAddress} onChangeText={setSiteAddress} />
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline style={{ minHeight: 96, textAlignVertical: 'top' }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 17, fontWeight: '700' }}>Apply Ontario HST (13%)</Text>
          <Switch value={hstEnabled} onValueChange={setHstEnabled} />
        </View>
        <PrimaryButton label="Save changes" onPress={save} />
      </ScrollView>
    </Screen>
  );
}
