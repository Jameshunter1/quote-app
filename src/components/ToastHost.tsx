import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { subscribeToast } from '@/services/toast';

export function ToastHost() {
  const theme = useTheme();
  const [message, setMessage] = useState('');

  useEffect(() => subscribeToast(setMessage), []);

  useEffect(() => {
    if (!message) {
      return;
    }
    const timer = setTimeout(() => setMessage(''), 2600);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message) {
    return null;
  }

  return (
    <View pointerEvents="none" style={styles.wrap}>
      <LinearGradient
        colors={[theme.heroFrom, theme.heroMid]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.toast, { borderColor: theme.heroBorder }]}>
        <Text style={styles.label}>{message}</Text>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: Spacing.xl,
    right: Spacing.xl,
    bottom: 96,
    alignItems: 'center',
  },
  toast: {
    maxWidth: 520,
    width: '100%',
    borderRadius: Radius.card,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  label: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
});
