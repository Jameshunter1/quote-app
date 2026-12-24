import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const TABS = [
  { href: '/', label: 'Jobs' },
  { href: '/price-list', label: 'Prices' },
  { href: '/settings', label: 'Settings' },
] as const;

export function BottomNav() {
  const theme = useTheme();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.backgroundElement,
          borderTopColor: theme.border,
          paddingBottom: Math.max(insets.bottom, Spacing.sm),
        },
      ]}>
      <View style={styles.inner}>
        {TABS.map((tab) => {
          const active = tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);
          return (
            <Pressable
              key={tab.href}
              accessibilityRole="button"
              onPress={() => router.push(tab.href)}
              style={({ pressed }) => [
                styles.tab,
                {
                  backgroundColor: active ? theme.backgroundSelected : 'transparent',
                  opacity: pressed ? 0.72 : 1,
                },
              ]}>
              <Text style={[styles.label, { color: active ? theme.accent : theme.textSecondary }]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.control,
  },
  label: {
    fontSize: 15,
    fontWeight: '800',
  },
});
