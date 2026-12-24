import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Card, ErrorText, Field, FormKeyboard, LoadingState, MissingState, PrimaryButton, Screen, ToggleRow, useRevealFormError } from '@/components/ui';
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
  const [loaded, setLoaded] = useState(false);
  const [missing, setMissing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const scrollRef = useRevealFormError(error);

  useEffect(() => {
    if (!id) return;
    getJob(db, id)
      .then((job) => {
        if (!job) {
          setMissing(true);
          setLoaded(true);
          return;
        }
        setClientName(job.clientName);
        setClientPhone(job.clientPhone);
        setClientEmail(job.clientEmail);
        setSiteAddress(job.siteAddress);
        setNotes(job.notes);
        setHstEnabled(job.hstEnabled);
        setLoaded(true);
      })
      .catch(() => {
        setLoadError('Could not load this job on this device. Try again.');
        setLoaded(true);
      });
  }, [db, id, reloadKey]);

  if (!id || missing) {
    return (
      <Screen>
        <MissingState
          title="Job not found"
          body="This job is no longer on this device."
          actionLabel="Back to jobs"
          onPress={() => router.replace('/')}
        />
      </Screen>
    );
  }

  if (loadError) {
    return (
      <Screen>
        <MissingState
          title="Job could not load"
          body={loadError}
          actionLabel="Back to jobs"
          onPress={() => router.replace('/')}
          onRetry={() => {
            setLoaded(false);
            setLoadError('');
            setMissing(false);
            setReloadKey((value) => value + 1);
          }}
        />
      </Screen>
    );
  }

  if (!loaded) {
    return (
      <Screen>
        <LoadingState label="Loading job…" />
      </Screen>
    );
  }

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
    try {
      await updateJob(db, id, {
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        clientEmail: clientEmail.trim(),
        siteAddress: siteAddress.trim(),
        notes: notes.trim(),
        hstEnabled,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this job.');
      return;
    }
    refresh();
    notice('Job updated');
    router.back();
  }

  return (
    <Screen>
      <FormKeyboard withHeader>
        <ScrollView
          ref={scrollRef}
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
          contentContainerStyle={{ gap: 16, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled">
          <Card>
            <Field
              label="Customer name"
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
              autoCapitalize="none"
              placeholder="maya@example.com"
              error={clientEmail && !isValidEmail(clientEmail) ? 'Enter a valid email.' : undefined}
            />
            <Field
              label="Site address"
              value={siteAddress}
              onChangeText={setSiteAddress}
              placeholder="18 Queen St E, Toronto"
            />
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
            hint="This default is used when you build the quote."
            value={hstEnabled}
            onValueChange={setHstEnabled}
          />
        </ScrollView>
        <View style={{ gap: 8, paddingTop: 8, paddingBottom: 16, flexShrink: 0 }}>
          <ErrorText>{error}</ErrorText>
          <PrimaryButton label="Save changes" icon="checkmark" onPress={save} />
        </View>
      </FormKeyboard>
    </Screen>
  );
}
