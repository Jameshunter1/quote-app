import { type ReactNode, useEffect } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Motion } from '@/constants/theme';
import { useReducedMotion } from '@/motion/useReducedMotion';

const SPRING = { damping: 18, stiffness: 260, mass: 0.7 };

export function PressScale({
  children,
  style,
  disabled,
  ...props
}: PressableProps & { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      disabled={disabled}
      onPressIn={(event) => {
        if (!reduced && !disabled) {
          scale.set(withSpring(0.97, SPRING));
        }
        props.onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scale.set(withSpring(1, SPRING));
        props.onPressOut?.(event);
      }}
      {...props}>
      <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
    </Pressable>
  );
}

export function FadeSlideIn({
  children,
  index = 0,
  style,
}: {
  children: ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  if (reduced) {
    return <Animated.View style={style}>{children}</Animated.View>;
  }
  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index, 8) * 40).duration(Motion.base)}
      exiting={FadeOut.duration(Motion.fast)}
      layout={LinearTransition.duration(Motion.base)}
      style={style}>
      {children}
    </Animated.View>
  );
}

export function AnimatedMoney({
  value,
  style,
}: {
  value: string;
  style?: StyleProp<ViewStyle> | object;
}) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  const translateY = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      opacity.set(1);
      translateY.set(0);
      return;
    }
    opacity.set(0.35);
    translateY.set(6);
    opacity.set(withTiming(1, { duration: Motion.base }));
    translateY.set(withTiming(0, { duration: Motion.base }));
  }, [opacity, reduced, translateY, value]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.Text style={[style, animatedStyle]}>{value}</Animated.Text>;
}
