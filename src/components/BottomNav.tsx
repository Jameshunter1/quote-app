import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}>
      {TABS.map((tab) => {
        const active = tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);
        return (
          <Pressable
            key={tab.href}
            accessibilityRole="button"
            onPress={() => router.push(tab.href)}
            style={[styles.tab, active ? { backgroundColor: theme.backgroundSelected } : null]}>
            <Text style={[styles.label, { color: active ? theme.accent : theme.textSecondary }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1.5,
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 8,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 15,
    fontWeight: '800',
  },
});
