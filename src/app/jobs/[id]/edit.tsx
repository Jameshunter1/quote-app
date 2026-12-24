import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';

import { Card, ErrorText, Field, PrimaryButton, Screen, ToggleRow } from '@/components/ui';
import { getJob, updateJob } from '@/db/repository';
import { contactError, isValidEmail, isValidPhone } from '@/domain/contact';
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
  const [error, setError] = useState('');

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
      setError('Enter the customer name before saving.');
      return;
    }
    const nextError = contactError(clientPhone, clientEmail);
    if (nextError) {
      setError(nextError);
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
    notice('Job updated');
    router.back();
  }

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <Card>
            <Field
              label="Customer name"
              value={clientName}
              onChangeText={(value) => {
                setClientName(value);
                setError('');
              }}
            />
            <Field
              label="Phone"
              value={clientPhone}
              onChangeText={setClientPhone}
              keyboardType="phone-pad"
              error={clientPhone && !isValidPhone(clientPhone) ? 'Use 7 to 15 digits.' : undefined}
            />
            <Field
              label="Email"
              value={clientEmail}
              onChangeText={setClientEmail}
              autoCapitalize="none"
              error={clientEmail && !isValidEmail(clientEmail) ? 'Enter a valid email.' : undefined}
            />
            <Field label="Site address" value={siteAddress} onChangeText={setSiteAddress} />
            <Field
              label="Job notes"
              value={notes}
              onChangeText={setNotes}
              multiline
              style={{ minHeight: 96, textAlignVertical: 'top' }}
            />
          </Card>
          <ToggleRow
            label="Apply Ontario HST (13%)"
            hint="This default is used when you build the quote."
            value={hstEnabled}
            onValueChange={setHstEnabled}
          />
          <ErrorText>{error}</ErrorText>
          <PrimaryButton label="Save changes" icon="checkmark" onPress={save} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
