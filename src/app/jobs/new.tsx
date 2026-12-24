import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Card, ErrorText, Field, FormKeyboard, PrimaryButton, Screen, Subtitle, ToggleRow, useRevealFormError } from '@/components/ui';
import { createJob, getSettings } from '@/db/repository';
import { notice } from '@/services/notice';
import { contactError, isValidEmail, isValidPhone } from '@/domain/contact';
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
  const scrollRef = useRevealFormError(error);

  useEffect(() => {
    getSettings(db)
      .then((settings) => setHstEnabled(settings.defaultHstEnabled))
      .catch(() => {
        notice('Could not load tax default', 'This job starts with Ontario HST on.');
      });
  }, [db]);

  async function save() {
    if (!clientName.trim()) {
      setError('Enter the customer name before saving the job.');
      return;
    }
    const nextError = contactError(clientPhone, clientEmail);
    if (nextError) {
      setError(nextError);
      return;
    }
    try {
      const job = await createJob(db, {
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        clientEmail: clientEmail.trim(),
        siteAddress: siteAddress.trim(),
        notes: notes.trim(),
        hstEnabled,
      });
      refresh();
      router.replace(`/jobs/${job.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this job.');
    }
  }

  return (
    <Screen>
      <FormKeyboard withHeader>
        <ScrollView
          ref={scrollRef}
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
          contentContainerStyle={{ gap: 16, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled">
          <Subtitle>Only the customer name is required. You can add photos and the quote on the next screen.</Subtitle>
          <Card>
            <Field
              label="Customer name"
              hint="This is the name that appears on the quote and PDF."
              value={clientName}
              onChangeText={(value) => {
                setClientName(value);
                setError('');
              }}
              autoCapitalize="words"
              placeholder="Maya Chen"
            />
            <Field
              label="Phone"
              value={clientPhone}
              onChangeText={setClientPhone}
              keyboardType="phone-pad"
              placeholder="416-555-0148"
              error={clientPhone && !isValidPhone(clientPhone) ? 'Use 7 to 15 digits.' : undefined}
            />
            <Field
              label="Email"
              value={clientEmail}
              onChangeText={setClientEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="maya@example.com"
              error={clientEmail && !isValidEmail(clientEmail) ? 'Enter a valid email.' : undefined}
            />
            <Field label="Site address" value={siteAddress} onChangeText={setSiteAddress} placeholder="18 Queen St E, Toronto" />
            <Field
              label="Job notes"
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="Access notes, parking, or scope"
              style={{ minHeight: 96, textAlignVertical: 'top' }}
            />
          </Card>
          <ToggleRow
            label="Apply Ontario HST (13%)"
            hint="Starts from your Settings default. You can change this later on the quote."
            value={hstEnabled}
            onValueChange={setHstEnabled}
          />
        </ScrollView>
        <View style={{ gap: 8, paddingTop: 8, paddingBottom: 16, flexShrink: 0 }}>
          <ErrorText>{error}</ErrorText>
          <PrimaryButton label="Save job and continue" icon="arrow-forward" onPress={save} />
        </View>
      </FormKeyboard>
    </Screen>
  );
}
