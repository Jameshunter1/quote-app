import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#0F172A',
    background: '#F8FAFC',
    backgroundAlt: '#F8FAFC',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#EFF6FF',
    surfaceMuted: '#F1F5F9',
    textSecondary: '#475569',
    border: '#E2E8F0',
    accent: '#1D4ED8',
    accentDeep: '#1E40AF',
    accentSoft: '#DBEAFE',
    accentText: '#FFFFFF',
    ink: '#0F172A',
    inkSoft: '#1E293B',
    quote: '#1D4ED8',
    signed: '#166534',
    locked: '#1E3A5F',
    danger: '#B91C1C',
    success: '#166534',
    warning: '#B45309',
    offline: '#B91C1C',
    pending: '#B45309',
    synced: '#166534',
    chip: '#F1F5F9',
    shadow: '#0F172A',
    glow: 'transparent',
  },
  dark: {
    text: '#F8FAFC',
    background: '#0F172A',
    backgroundAlt: '#0F172A',
    backgroundElement: '#1E293B',
    backgroundSelected: '#1E3A5F',
    surfaceMuted: '#1E293B',
    textSecondary: '#94A3B8',
    border: '#334155',
    accent: '#60A5FA',
    accentDeep: '#3B82F6',
    accentSoft: '#1E3A5F',
    accentText: '#0F172A',
    ink: '#F8FAFC',
    inkSoft: '#E2E8F0',
    quote: '#93C5FD',
    signed: '#86EFAC',
    locked: '#93C5FD',
    danger: '#FCA5A5',
    success: '#86EFAC',
    warning: '#FCD34D',
    offline: '#FCA5A5',
    pending: '#FCD34D',
    synced: '#86EFAC',
    chip: '#334155',
    shadow: '#000000',
    glow: 'transparent',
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
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const Radius = {
  card: 12,
  control: 8,
  button: 10,
} as const;

export const TouchTarget = 52;
export const BottomTabInset = 84;
export const MaxContentWidth = 800;
