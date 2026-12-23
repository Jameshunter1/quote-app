import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#1C1917',
    background: '#F4F0E8',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#EFE7D8',
    textSecondary: '#57534E',
    border: '#E4D9C8',
    accent: '#C2410C',
    accentText: '#FFFFFF',
    ink: '#1F3A34',
    danger: '#9F1239',
    success: '#166534',
    warning: '#9A3412',
    offline: '#9F1239',
    pending: '#9A3412',
    synced: '#166534',
    chip: '#F3E6D4',
  },
  dark: {
    text: '#FAFAF9',
    background: '#1C1917',
    backgroundElement: '#292524',
    backgroundSelected: '#44403C',
    textSecondary: '#D6D3D1',
    border: '#44403C',
    accent: '#FB923C',
    accentText: '#1C1917',
    ink: '#A7F3D0',
    danger: '#FDA4AF',
    success: '#86EFAC',
    warning: '#FDBA74',
    offline: '#FDA4AF',
    pending: '#FDBA74',
    synced: '#86EFAC',
    chip: '#44403C',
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
