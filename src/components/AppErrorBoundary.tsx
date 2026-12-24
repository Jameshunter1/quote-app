import { Component, type ErrorInfo, type ReactNode } from 'react';
import { router } from 'expo-router';

import { MissingState, Screen } from '@/components/ui';

interface Props {
  children: ReactNode;
}

interface State {
  failed: boolean;
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SiteProof recovered from a screen error', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) {
      return this.props.children;
    }
    return (
      <Screen>
        <MissingState
          title="Something went wrong"
          body="This screen hit a problem. Your saved jobs and signatures are still on this device."
          actionLabel="Back to jobs"
          onPress={() => {
            this.setState({ failed: false });
            router.replace('/');
          }}
        />
      </Screen>
    );
  }
}
