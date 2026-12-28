import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutAnimation,
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  Text,
  TextStyle,
  UIManager,
  ViewStyle,
} from 'react-native';
import { haptics } from '../lib/haptics';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/** Call right before a state change, so the layout glides to its new shape. */
export function animateNext() {
  LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Kept so existing TouchableOpacity call sites still compile. */
  activeOpacity?: number;
  /** How small it gets while held down. */
  scaleTo?: number;
  /** Turn off the tick that plays on every tap. */
  silent?: boolean;
}

/** Drop-in replacement for TouchableOpacity: springs down when pressed and ticks on tap. */
export function PressableScale({
  style,
  onPress,
  onPressIn,
  onPressOut,
  scaleTo = 0.96,
  silent,
  hitSlop = { top: 7, bottom: 7, left: 4, right: 4 },
  disabled,
  children,
  activeOpacity: _ignored,
  ...rest
}: PressableScaleProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (to: number) =>
    Animated.spring(scale, { toValue: to, speed: 60, bounciness: 6, useNativeDriver: true }).start();

  return (
    <AnimatedPressable
      {...rest}
      hitSlop={hitSlop}
      disabled={disabled}
      onPressIn={(e) => {
        spring(scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        spring(1);
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (!silent) haptics.tap();
        onPress?.(e);
      }}
      style={[style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

/** Fades and slides its content up when it first appears. */
export function FadeInUp({
  delay = 0,
  skip = false,
  style,
  children,
}: {
  delay?: number;
  /** Render with no animation, e.g. when the screen has already played its intro. */
  skip?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const progress = useRef(new Animated.Value(skip ? 1 : 0)).current;
  useEffect(() => {
    if (skip) return;
    Animated.timing(progress, {
      toValue: 1,
      duration: 420,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, []);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * A tab's screen. It mounts the first time the tab is opened and then stays mounted, hidden while
 * inactive, so scroll position, filters and animations survive tab switches.
 */
export function Pane({ active, children }: { active: boolean; children: React.ReactNode }) {
  const [visited, setVisited] = useState(active);
  const progress = useRef(new Animated.Value(active ? 1 : 0)).current;
  useEffect(() => {
    if (!active) return;
    setVisited(true);
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 200,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [active]);
  if (!visited) return null;
  return (
    <Animated.View
      pointerEvents={active ? 'auto' : 'none'}
      style={{
        flex: 1,
        display: active ? 'flex' : 'none',
        opacity: progress,
        transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** A number that counts up to its value, and from there to each new value. */
export function AnimatedNumber({
  value,
  format,
  style,
  duration = 800,
}: {
  value: number;
  format: (n: number) => string;
  style?: StyleProp<TextStyle>;
  duration?: number;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const id = anim.addListener(({ value: v }) => setShown(v));
    return () => anim.removeListener(id);
  }, []);

  useEffect(() => {
    Animated.timing(anim, {
      toValue: value,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [value]);

  return (
    <Text style={style} numberOfLines={1} accessibilityLabel={format(value)}>
      {format(Math.round(shown))}
    </Text>
  );
}

/** A bar that grows up to its height. */
export function GrowBar({ height, style }: { height: number; style?: StyleProp<ViewStyle> }) {
  const h = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(h, {
      toValue: height,
      duration: 650,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [height]);
  return <Animated.View style={[style, { height: h }]} />;
}
