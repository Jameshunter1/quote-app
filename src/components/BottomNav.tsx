import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/Icon';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const TABS: { href: '/' | '/proof' | '/price-list' | '/settings'; label: string; icon: IconName; activeIcon: IconName }[] = [
  { href: '/', label: 'Jobs', icon: 'briefcase-outline', activeIcon: 'briefcase' },
  { href: '/proof', label: 'Proof', icon: 'shield-checkmark-outline', activeIcon: 'shield-checkmark' },
  { href: '/price-list', label: 'Prices', icon: 'pricetag-outline', activeIcon: 'pricetag' },
  { href: '/settings', label: 'Settings', icon: 'settings-outline', activeIcon: 'settings' },
];

export function BottomNav() {
  const theme = useTheme();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bar,
        {
          borderTopColor: theme.border,
          shadowColor: theme.shadow,
          paddingBottom: Math.max(insets.bottom, Spacing.sm),
        },
      ]}>
      <LinearGradient
        colors={[theme.tabFrom, theme.tabTo]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.inner}>
        {TABS.map((tab) => {
          const active = tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);
          return (
            <Pressable
              key={tab.href}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: active }}
              onPress={() => router.navigate(tab.href)}
              style={({ pressed }) => [
                styles.tab,
                {
                  backgroundColor: active ? theme.backgroundSelected : 'transparent',
                  opacity: pressed ? 0.72 : 1,
                },
              ]}>
              <Icon name={active ? tab.activeIcon : tab.icon} size={20} color={active ? theme.accent : theme.textSecondary} />
              <Text numberOfLines={1} style={[styles.label, { color: active ? theme.accent : theme.textSecondary }]}>
                {tab.label}
              </Text>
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
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    overflow: 'hidden',
    alignItems: 'center',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  tab: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.control,
    gap: 2,
    paddingVertical: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '800',
  },
});
