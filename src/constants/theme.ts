import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#1A1714',
    background: '#F3EEE6',
    backgroundAlt: '#E7F0EC',
    backgroundElement: '#FFFCF8',
    backgroundSelected: '#F3E4D4',
    surfaceMuted: '#F7F1E8',
    textSecondary: '#5C564E',
    border: '#E4D5C3',
    accent: '#C2410C',
    accentDeep: '#9A3412',
    accentSoft: '#F6D7C3',
    accentText: '#FFFFFF',
    ink: '#16352E',
    inkSoft: '#1F4A40',
    quote: '#0F5C6B',
    signed: '#166534',
    locked: '#1E3A5F',
    danger: '#9F1239',
    success: '#166534',
    warning: '#9A3412',
    offline: '#9F1239',
    pending: '#9A3412',
    synced: '#166534',
    chip: '#F3E6D4',
    shadow: '#1A1714',
    glow: 'rgba(194, 65, 12, 0.18)',
  },
  dark: {
    text: '#FAFAF9',
    background: '#1C1917',
    backgroundAlt: '#1F2A27',
    backgroundElement: '#292524',
    backgroundSelected: '#44403C',
    surfaceMuted: '#292524',
    textSecondary: '#D6D3D1',
    border: '#44403C',
    accent: '#FB923C',
    accentDeep: '#F97316',
    accentSoft: '#7C2D12',
    accentText: '#1C1917',
    ink: '#A7F3D0',
    inkSoft: '#6EE7B7',
    quote: '#67E8F9',
    signed: '#86EFAC',
    locked: '#93C5FD',
    danger: '#FDA4AF',
    success: '#86EFAC',
    warning: '#FDBA74',
    offline: '#FDA4AF',
    pending: '#FDBA74',
    synced: '#86EFAC',
    chip: '#44403C',
    shadow: '#000000',
    glow: 'rgba(251, 146, 60, 0.22)',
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

export const TouchTarget = 54;
export const BottomTabInset = 84;
export const MaxContentWidth = 800;
export const Motion = {
  fast: 180,
  base: 240,
  slow: 320,
} as const;
