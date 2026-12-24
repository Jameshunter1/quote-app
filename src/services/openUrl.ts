import { Linking, Platform } from 'react-native';

import { notice } from '@/services/notice';

export async function openExternalUrl(url: string, fallback: string): Promise<void> {
  try {
    if (Platform.OS !== 'web') {
      const canOpen = await Linking.canOpenURL(url);
      if (!canOpen) {
        notice(fallback);
        return;
      }
    }
    await Linking.openURL(url);
  } catch {
    notice(fallback);
  }
}
