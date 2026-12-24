import { type ReactNode, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { MaxContentWidth, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function Screen({
  children,
  style,
  padded = true,
  edges = ['left', 'right'],
}: {
  children: ReactNode;
  style?: ViewStyle;
  padded?: boolean;
  edges?: Edge[];
}) {
  const theme = useTheme();
  return (
    <View style={[styles.canvas, { backgroundColor: theme.background }]}>
      <SafeAreaView edges={edges} style={[styles.screen, style]}>
        <View style={[styles.content, padded ? styles.padded : null]}>{children}</View>
      </SafeAreaView>
    </View>
  );
}

export function Tappable({
  children,
  style,
  disabled,
  ...props
}: PressableProps & { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      disabled={disabled}
      {...props}
      style={({ pressed }) => [style, pressed && !disabled ? styles.pressed : null]}>
      {children}
    </Pressable>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Text style={[styles.title, { color: theme.text }]}>{children}</Text>;
}

export function Subtitle({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{children}</Text>;
}

export function Body({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Text style={[styles.body, { color: theme.text }]}>{children}</Text>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Text style={[styles.eyebrow, { color: theme.accent }]}>{children}</Text>;
}

export function Field({
  label,
  hint,
  ...props
}: TextInputProps & { label: string; hint?: string }) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      {hint ? <Text style={[styles.hint, { color: theme.textSecondary }]}>{hint}</Text> : null}
      <TextInput
        placeholderTextColor={theme.textSecondary}
        {...props}
        onFocus={(event) => {
          setFocused(true);
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          props.onBlur?.(event);
        }}
        style={[
          styles.input,
          {
            color: theme.text,
            borderColor: focused ? theme.accent : theme.border,
            backgroundColor: theme.backgroundElement,
            outlineWidth: 0,
          },
          props.style,
        ]}
      />
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Tappable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, { backgroundColor: theme.accent, opacity: disabled ? 0.5 : 1 }]}>
      <Text style={[styles.buttonLabel, { color: theme.accentText }]}>{label}</Text>
    </Tappable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Tappable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.button,
        styles.secondary,
        {
          borderColor: theme.border,
          backgroundColor: theme.backgroundElement,
          opacity: disabled ? 0.5 : 1,
        },
      ]}>
      <Text style={[styles.buttonLabel, { color: theme.text }]}>{label}</Text>
    </Tappable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: theme.border,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

export function Pill({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'quote' | 'locked';
}) {
  const theme = useTheme();
  const color =
    tone === 'success'
      ? theme.success
      : tone === 'warning'
        ? theme.warning
        : tone === 'danger'
          ? theme.danger
          : tone === 'quote'
            ? theme.quote
            : tone === 'locked'
              ? theme.locked
              : theme.ink;
  return (
    <View style={[styles.pill, { backgroundColor: theme.chip, borderColor: theme.border }]}>
      <Text style={[styles.pillLabel, { color }]}>{label}</Text>
    </View>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  const theme = useTheme();
  if (!children) {
    return null;
  }
  return <Text style={[styles.error, { color: theme.danger }]}>{children}</Text>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Text style={[styles.section, { color: theme.text }]}>{children}</Text>;
}

export function ToggleRow({
  label,
  hint,
  value,
  onValueChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.toggle,
        {
          borderColor: value ? theme.accent : theme.border,
          backgroundColor: value ? theme.backgroundSelected : theme.backgroundElement,
        },
      ]}>
      <View style={{ flex: 1, gap: Spacing.xs }}>
        <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
        {hint ? <Text style={[styles.hint, { color: theme.textSecondary }]}>{hint}</Text> : null}
      </View>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: value }}
        onPress={() => onValueChange(!value)}
        style={[styles.switchTrack, { backgroundColor: value ? theme.accent : theme.border }]}>
        <View style={[styles.switchThumb, { alignSelf: value ? 'flex-end' : 'flex-start' }]} />
      </Pressable>
    </View>
  );
}

export function StatusBanner({ children }: { children: ReactNode }) {
  const theme = useTheme();
  if (!children) {
    return null;
  }
  return (
    <View style={[styles.banner, { backgroundColor: theme.ink }]}>
      <Text style={styles.bannerText}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
  },
  screen: {
    flex: 1,
    paddingTop: Spacing.lg,
  },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.xl,
  },
  padded: {
    paddingHorizontal: Spacing.xl,
  },
  pressed: {
    opacity: 0.72,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  field: {
    gap: Spacing.sm,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
  },
  hint: {
    fontSize: 13,
    lineHeight: 18,
  },
  input: {
    minHeight: TouchTarget,
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.lg,
    fontSize: 17,
  },
  button: {
    minHeight: TouchTarget,
    borderRadius: Radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  secondary: {
    borderWidth: 1,
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: '800',
  },
  card: {
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  pillLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
  error: {
    fontSize: 15,
    fontWeight: '700',
  },
  section: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: Spacing.xs,
  },
  toggle: {
    minHeight: TouchTarget,
    borderWidth: 1,
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  switchTrack: {
    width: 48,
    height: 28,
    borderRadius: 999,
    padding: 3,
    justifyContent: 'center',
  },
  switchThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
  },
  banner: {
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  bannerText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
    lineHeight: 20,
  },
});
