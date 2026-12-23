import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Motion } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useReducedMotion } from '@/motion/useReducedMotion';

const TABS = [
  { href: '/', label: 'Jobs' },
  { href: '/price-list', label: 'Prices' },
  { href: '/settings', label: 'Settings' },
] as const;

export function BottomNav() {
  const theme = useTheme();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const activeIndex = TABS.findIndex((tab) => (tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href)));
  const index = useSharedValue(Math.max(activeIndex, 0));

  useEffect(() => {
    const next = Math.max(activeIndex, 0);
    index.set(reduced ? next : withTiming(next, { duration: Motion.base }));
  }, [activeIndex, index, reduced]);

  const indicatorStyle = useAnimatedStyle(() => {
    const tabWidth = width > 0 ? (width - 24) / TABS.length : 0;
    return {
      width: tabWidth,
      transform: [{ translateX: index.value * tabWidth }],
    };
  });
  const underlineStyle = useAnimatedStyle(() => {
    const tabWidth = width > 0 ? (width - 24) / TABS.length : 0;
    const bar = 28;
    return {
      width: bar,
      transform: [{ translateX: index.value * tabWidth + Math.max(tabWidth - bar, 0) / 2 }],
    };
  });

  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[
        styles.bar,
        {
          backgroundColor: theme.backgroundElement,
          borderTopColor: theme.border,
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}>
      <Animated.View style={[styles.indicator, { backgroundColor: theme.accentSoft }, indicatorStyle]} />
      <Animated.View style={[styles.underline, { backgroundColor: theme.accent }, underlineStyle]} />
      {TABS.map((tab) => {
        const active = tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);
        return (
          <Pressable key={tab.href} accessibilityRole="button" onPress={() => router.push(tab.href)} style={styles.tab}>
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
    borderTopWidth: 1,
    paddingHorizontal: 12,
    paddingTop: 10,
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    top: 10,
    left: 12,
    height: 48,
    borderRadius: 14,
  },
  underline: {
    position: 'absolute',
    top: 54,
    left: 12,
    height: 3,
    borderRadius: 999,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  label: {
    fontSize: 15,
    fontWeight: '800',
  },
});
