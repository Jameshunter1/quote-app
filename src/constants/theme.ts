import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#111111',
    background: '#FFFFFF',
    backgroundElement: '#F3F4F6',
    backgroundSelected: '#E5E7EB',
    textSecondary: '#374151',
    border: '#111111',
    accent: '#B45309',
    accentText: '#FFFFFF',
    danger: '#991B1B',
    success: '#065F46',
    warning: '#92400E',
    offline: '#7F1D1D',
    pending: '#92400E',
    synced: '#065F46',
  },
  dark: {
    text: '#F9FAFB',
    background: '#0B0F14',
    backgroundElement: '#1F2937',
    backgroundSelected: '#374151',
    textSecondary: '#D1D5DB',
    border: '#F9FAFB',
    accent: '#F59E0B',
    accentText: '#111111',
    danger: '#FCA5A5',
    success: '#6EE7B7',
    warning: '#FCD34D',
    offline: '#FCA5A5',
    pending: '#FCD34D',
    synced: '#6EE7B7',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'system-ui',
    serif: 'Georgia',
    rounded: 'system-ui',
    mono: 'ui-monospace',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const TouchTarget = 52;
export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
