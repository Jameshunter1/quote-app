import { router } from 'expo-router';

import { MissingState, Screen } from '@/components/ui';

export default function NotFoundScreen() {
  return (
    <Screen>
      <MissingState
        title="Page not found"
        body="That screen is not part of SiteProof."
        actionLabel="Back to jobs"
        onPress={() => router.replace('/')}
      />
    </Screen>
  );
}
