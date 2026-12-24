import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type ScrollViewInstance,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/Icon';
import { MaxContentWidth, Radius, Spacing, TouchTarget, tabularNums } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function FormKeyboard({
  children,
  withHeader = false,
}: {
  children: ReactNode;
  withHeader?: boolean;
}) {
  return withHeader ? <HeaderFormKeyboard>{children}</HeaderFormKeyboard> : <KeyboardPad offset={0}>{children}</KeyboardPad>;
}

function HeaderFormKeyboard({ children }: { children: ReactNode }) {
  const headerHeight = useHeaderHeight();
  return <KeyboardPad offset={headerHeight}>{children}</KeyboardPad>;
}

function KeyboardPad({ children, offset }: { children: ReactNode; offset: number }) {
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}
      behavior="padding"
      keyboardVerticalOffset={offset}>
      {children}
    </KeyboardAvoidingView>
  );
}

export function useRevealFormError(error: string) {
  const scrollRef = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    if (!error) {
      return;
    }
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [error]);
  return scrollRef;
}

export function Screen({
  children,
  style,
  padded = true,
  edges = ['left', 'right', 'bottom'],
}: {
  children: ReactNode;
  style?: ViewStyle;
  padded?: boolean;
  edges?: Edge[];
}) {
  return (
    <View style={styles.canvas}>
      <SafeAreaView edges={edges} style={[styles.screen, { backgroundColor: 'transparent' }, style]}>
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

export function Chip({
  label,
  count,
  active,
  onPress,
}: {
  label: string;
  count?: number;
  active?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(active) }}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: active ? theme.accent : theme.backgroundElement,
          borderColor: active ? theme.accent : theme.borderStrong,
        },
      ]}>
      <Text style={[styles.chipLabel, { color: active ? theme.accentText : theme.text }]}>
        {typeof count === 'number' ? `${label} ${count}` : label}
      </Text>
    </Tappable>
  );
}

export function SearchField({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        styles.search,
        {
          borderColor: focused ? theme.accent : theme.borderStrong,
          backgroundColor: focused ? theme.backgroundSelected : theme.backgroundElement,
        },
      ]}>
      <Icon name="search-outline" size={18} color={theme.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={theme.placeholder}
        autoCapitalize="none"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.searchInput, { color: theme.text, outlineWidth: 0 }]}
      />
    </View>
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

export function Money({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
}) {
  return <Text style={[tabularNums, style]}>{children}</Text>;
}

export function Field({
  label,
  hint,
  error,
  ...props
}: TextInputProps & { label: string; hint?: string; error?: string }) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      {hint ? <Text style={[styles.hint, { color: theme.textSecondary }]}>{hint}</Text> : null}
      <TextInput
        {...props}
        accessibilityLabel={props.accessibilityLabel ?? label}
        placeholderTextColor={theme.placeholder}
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
            borderColor: error ? theme.accentDeep : focused ? theme.accent : theme.borderStrong,
            backgroundColor: error ? theme.dangerWash : focused ? theme.backgroundSelected : theme.backgroundElement,
            outlineWidth: 0,
          },
          props.style,
        ]}
      />
      {error ? <Text style={[styles.hint, { color: theme.accentDeep, fontWeight: '800' }]}>{error}</Text> : null}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: IconName;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.buttonShell, { opacity: disabled ? 1 : pressed ? 0.92 : 1 }]}>
      {({ pressed }) =>
        disabled ? (
          <View
            style={[
              styles.button,
              styles.secondary,
              { backgroundColor: theme.backgroundElement, borderColor: theme.accentDeep, borderWidth: 2 },
            ]}>
            {icon ? <Icon name={icon} color={theme.disabled} /> : null}
            <Text style={[styles.buttonLabel, { color: theme.disabled }]}>{label}</Text>
          </View>
        ) : (
          <LinearGradient
            colors={pressed ? [theme.ctaPressedFrom, theme.ctaPressedTo] : [theme.ctaFrom, theme.ctaTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.button}>
            {icon ? <Icon name={icon} color={theme.accentText} /> : null}
            <Text style={[styles.buttonLabel, { color: theme.accentText }]}>{label}</Text>
          </LinearGradient>
        )
      }
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  disabled,
  icon,
  compact,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: IconName;
  compact?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        styles.secondary,
        compact ? styles.buttonCompact : null,
        {
          borderColor: disabled ? theme.border : theme.accent,
          backgroundColor: pressed ? theme.accentSoft : theme.backgroundElement,
          opacity: disabled ? 0.9 : 1,
        },
      ]}>
      {icon ? <Icon name={icon} size={compact ? 16 : 18} color={disabled ? theme.disabled : theme.accent} /> : null}
      <Text
        numberOfLines={compact ? 1 : undefined}
        style={[styles.buttonLabel, compact ? styles.buttonLabelCompact : null, { color: disabled ? theme.disabled : theme.accent }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Surface({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.surfaceOuter, { shadowColor: theme.shadow }]}>
      <LinearGradient
        colors={[theme.cardFrom, theme.cardTo]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={[styles.surfaceInner, { borderColor: theme.borderStrong }, style]}>
        {children}
      </LinearGradient>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <Surface style={[styles.card, style]}>{children}</Surface>;
}

export function HeroCard({
  children,
  tone = 'jobs',
  style,
}: {
  children: ReactNode;
  tone?: 'jobs' | 'hub' | 'proof';
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const colors =
    tone === 'proof'
      ? ([theme.proofFrom, theme.proofTo] as const)
      : tone === 'hub'
        ? ([theme.hubFrom, theme.hubMid, theme.hubTo] as const)
        : ([theme.heroFrom, theme.heroMid, theme.heroTo] as const);
  return (
    <View style={[styles.heroOuter, { shadowColor: theme.shadow }]}>
      <LinearGradient
        colors={[...colors]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.heroInner, { borderColor: theme.heroBorder }, style]}>
        {children}
      </LinearGradient>
    </View>
  );
}

export function Pill({
  label,
  tone = 'neutral',
  icon,
}: {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'quote' | 'locked';
  icon?: IconName;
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
  const wash =
    tone === 'success'
      ? theme.successWash
      : tone === 'warning'
        ? theme.warningWash
        : tone === 'danger'
          ? theme.dangerWash
          : tone === 'quote'
            ? theme.quoteWash
            : tone === 'locked'
              ? theme.lockedWash
              : theme.chip;
  return (
    <View style={[styles.pill, { backgroundColor: wash, borderColor: theme.border }]}>
      {icon ? <Icon name={icon} size={12} color={color} /> : null}
      <Text style={[styles.pillLabel, { color }]}>{label}</Text>
    </View>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  const theme = useTheme();
  if (!children) {
    return null;
  }
  return (
    <Text accessibilityLiveRegion="polite" style={[styles.error, { color: theme.text }]}>
      {children}
    </Text>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Text style={[styles.section, { color: theme.textSecondary }]}>{children}</Text>;
}

export function LoadingState({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <Card style={styles.loading}>
      <ActivityIndicator color={theme.accent} />
      <Text style={[styles.loadingLabel, { color: theme.text }]}>{label}</Text>
    </Card>
  );
}

export function MissingState({
  title,
  body,
  actionLabel,
  onPress,
  onRetry,
}: {
  title: string;
  body: string;
  actionLabel: string;
  onPress: () => void;
  onRetry?: () => void;
}) {
  return (
    <>
      <EmptyState icon="alert-circle-outline" title={title} body={body} />
      {onRetry ? <PrimaryButton label="Try again" icon="refresh-outline" onPress={onRetry} /> : null}
      {onRetry ? (
        <SecondaryButton label={actionLabel} icon="arrow-back" onPress={onPress} />
      ) : (
        <PrimaryButton label={actionLabel} icon="arrow-back" onPress={onPress} />
      )}
    </>
  );
}

export function EmptyState({
  icon,
  title,
  body,
}: {
  icon: IconName;
  title: string;
  body: string;
}) {
  const theme = useTheme();
  return (
    <Card style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.backgroundSelected }]}>
        <Icon name={icon} size={22} color={theme.accent} />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.text }]}>{title}</Text>
      <Subtitle>{body}</Subtitle>
    </Card>
  );
}

export function ToggleRow({
  label,
  hint,
  value,
  compact,
  onValueChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  compact?: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.toggle,
        compact ? styles.toggleCompact : null,
        {
          borderColor: value ? theme.accent : theme.borderStrong,
          backgroundColor: theme.backgroundElement,
        },
      ]}>
      <View style={{ flex: 1, gap: Spacing.xs }}>
        <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
        {hint && !compact ? <Text style={[styles.hint, { color: theme.textSecondary }]}>{hint}</Text> : null}
      </View>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityState={{ checked: value }}
        onPress={() => onValueChange(!value)}
        style={styles.switchHit}>
        <View style={[styles.switchTrack, { backgroundColor: value ? theme.accent : theme.borderStrong }]}>
          <View style={[styles.switchThumb, { alignSelf: value ? 'flex-end' : 'flex-start' }]} />
        </View>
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
    <LinearGradient
      colors={[theme.heroFrom, theme.heroMid]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.banner, { borderColor: theme.heroBorder }]}>
      <Text style={styles.bannerText}>{children}</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
    overflow: 'hidden',
  },
  screen: {
    flex: 1,
    minHeight: 0,
    paddingTop: Spacing.md,
  },
  content: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.lg,
    overflow: 'hidden',
    flexDirection: 'column',
  },
  padded: {
    paddingHorizontal: Spacing.xl,
  },
  pressed: {
    opacity: 0.72,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    minWidth: TouchTarget,
    minHeight: TouchTarget,
    height: TouchTarget,
    alignSelf: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: '800',
  },
  search: {
    minHeight: TouchTarget,
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    paddingVertical: Spacing.sm,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  field: {
    gap: Spacing.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  hint: {
    fontSize: 13,
    lineHeight: 18,
  },
  input: {
    minHeight: TouchTarget,
    width: '100%',
    minWidth: 0,
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.lg,
    fontSize: 16,
  },
  buttonShell: {
    width: '100%',
    borderRadius: Radius.button,
    overflow: 'hidden',
  },
  button: {
    minHeight: TouchTarget,
    borderRadius: Radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  secondary: {
    borderWidth: 1,
  },
  buttonCompact: {
    paddingHorizontal: Spacing.sm,
    gap: Spacing.xs,
  },
  buttonLabel: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
    flexShrink: 1,
  },
  buttonLabelCompact: {
    fontSize: 13,
  },
  surfaceOuter: {
    width: '100%',
    borderRadius: Radius.card,
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  surfaceInner: {
    borderWidth: 1,
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  card: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  heroOuter: {
    width: '100%',
    borderRadius: Radius.card,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  heroInner: {
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.xl,
    gap: Spacing.sm,
    overflow: 'hidden',
  },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    marginTop: Spacing.xs,
  },
  empty: {
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  emptyIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  loading: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xl,
  },
  loadingLabel: {
    fontSize: 15,
    fontWeight: '700',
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
  toggleCompact: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  switchHit: {
    minWidth: TouchTarget,
    minHeight: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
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
    borderWidth: 1,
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
