import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  PanResponder,
  useWindowDimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { PressableScale as TouchableOpacity } from './motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { Colors, DONUT_COLORS } from '../theme';
import { formatCompactINR } from '../lib/format';

/** Current toast text. Sheets render it too, because a native Modal covers the root toast. */
// SVG text defaults to a serif face on the web, so name a sans one.
const CHART_FONT = Platform.OS === 'web' ? 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif' : undefined;

export const ToastContext = createContext<string | null>(null);

export const AVATAR_COLORS = ['#2F5BEA', '#0F9D8A', '#F5A524', '#8B5CF6', '#E5484D', '#0F172A'];

/** Round profile picture made of the user's initial on their chosen colour. */
export const AVATAR_EMOJIS = ['🦊', '🐼', '🦉', '🐯', '🐱', '🐸', '🦁', '🐧'];

/** An emoji that gently bobs and tilts, so the avatar feels alive. */
function AnimatedEmoji({ emoji, size }: { emoji: string; size: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.Text
      style={{
        fontSize: size * 0.56,
        transform: [
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [size * 0.04, -size * 0.05] }) },
          { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['-6deg', '6deg'] }) },
          { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
        ],
      }}
    >
      {emoji}
    </Animated.Text>
  );
}

export function Avatar({
  name,
  color = AVATAR_COLORS[0],
  size = 38,
  photoUri,
  emoji,
}: {
  name: string;
  color?: string;
  size?: number;
  photoUri?: string;
  emoji?: string;
}) {
  if (photoUri) {
    return (
      <Image
        source={{ uri: photoUri }}
        accessibilityLabel={`${name} profile picture`}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: Colors.surfacePill }}
      />
    );
  }
  if (emoji) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color + '33',
          borderWidth: 2,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <AnimatedEmoji emoji={emoji} size={size} />
      </View>
    );
  }
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join('') || 'S';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#FFFFFF', fontSize: size * 0.38, fontWeight: '700' }}>{initials}</Text>
    </View>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: Math.max(18, insets.top + 10) }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.headerTitle} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={styles.headerSub}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <InlineChip tone="solid" icon="add" label={actionLabel} onPress={onAction} />
      ) : null}
    </View>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <Text accessibilityRole="alert" style={styles.formError}>
      {message}
    </Text>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  actionLabel,
  onAction,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={24} color={Colors.primaryDark} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {actionLabel && onAction ? (
        <InlineChip tone="solid" icon="add" label={actionLabel} onPress={onAction} />
      ) : null}
    </View>
  );
}

export function PillProgressBar({
  percent,
  color = Colors.primary,
  trackColor = '#EDF0F5',
  height = 10,
}: {
  percent: number;
  color?: string;
  trackColor?: string;
  height?: number;
}) {
  const pct = Number.isFinite(percent) ? percent : 0;
  const safe = Math.min(100, Math.max(pct > 0 ? 4 : 0, Math.round(pct)));
  const filled = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(filled, {
      toValue: safe,
      duration: 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [safe]);
  return (
    <View style={[styles.track, { height, backgroundColor: trackColor }]}>
      <Animated.View
        style={[
          styles.fill,
          {
            width: filled.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
            backgroundColor: color,
          },
        ]}
      />
    </View>
  );
}

export function InlineChip({
  label,
  icon,
  onPress,
  tone = 'primary',
  style,
}: {
  label: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  onPress?: () => void;
  tone?: 'primary' | 'neutral' | 'sage' | 'solid';
  style?: ViewStyle;
}) {
  const bg =
    tone === 'solid'
      ? Colors.ink
      : tone === 'sage'
      ? Colors.sageSoft
      : tone === 'neutral'
      ? Colors.surfacePill
      : '#E4EAFE';
  const fg =
    tone === 'solid'
      ? '#FFFFFF'
      : tone === 'sage'
      ? Colors.sage
      : tone === 'neutral'
      ? '#0F172A'
      : '#1E3FB8';

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: bg }, style]}
    >
      {icon && <Ionicons name={icon} size={14} color={fg} />}
      <Text style={[styles.chipText, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export function SheetModal({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const toast = useContext(ToastContext);
  const { height: windowHeight } = useWindowDimensions();
  // The sheet stays mounted while it slides away, so closing can animate too.
  const [mounted, setMounted] = useState(open);
  const progress = useRef(new Animated.Value(0)).current;
  const drag = useRef(new Animated.Value(0)).current;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (open) {
      drag.setValue(0);
      setMounted(true);
      Animated.spring(progress, {
        toValue: 1,
        speed: 14,
        bounciness: 3,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(progress, {
        toValue: 0,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [open]);

  // Pull the header down to dismiss.
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 0.9) {
          onCloseRef.current();
        } else {
          Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
      },
    })
  ).current;

  const translateY = Animated.add(
    progress.interpolate({ inputRange: [0, 1], outputRange: [windowHeight, 0] }),
    drag
  );

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalBackdrop}
      >
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: progress }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>
        <Animated.View
          pointerEvents={open ? 'auto' : 'none'}
          style={[styles.sheet, { transform: [{ translateY }] }]}
        >
          <View style={styles.sheetHeader} {...pan.panHandlers}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <View style={styles.handle} />
              <Text style={styles.sheetTitle} numberOfLines={1}>
                {title}
              </Text>
              {subtitle ? <Text style={styles.sheetSubtitle}>{subtitle}</Text> : null}
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              activeOpacity={0.7}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={18} color={Colors.inkSlate} />
            </TouchableOpacity>
          </View>
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={[styles.sheetBody, { paddingBottom: 32 + insets.bottom }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </Animated.View>
        {toast ? (
          <View
            pointerEvents="none"
            accessibilityLiveRegion="polite"
            style={[styles.sheetToast, { top: insets.top + 12 }]}
          >
            <Text style={styles.sheetToastText}>{toast}</Text>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Pure react-native-svg Donut Chart for Spending Overview */
export function DonutChart({
  data,
  size = 168,
  strokeWidth = 22,
  centerLabel,
  centerValue,
}: {
  data: { category: string; amount: number }[];
  size?: number;
  strokeWidth?: number;
  centerLabel: string;
  centerValue: string;
}) {
  const total = data.reduce((s, d) => s + d.amount, 0);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const cx = size / 2;
  const cy = size / 2;

  let cumulativeOffset = 0;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <G rotation={-90} origin={`${cx}, ${cy}`}>
          <Circle
            cx={cx}
            cy={cy}
            r={radius}
            stroke="#F1F5F9"
            strokeWidth={strokeWidth}
            fill="none"
          />
          {total > 0 &&
            data.slice(0, 8).map((item, idx) => {
              const frac = item.amount / total;
              const segLen = Math.max(2, frac * circumference - 3);
              const offset = -cumulativeOffset;
              cumulativeOffset += frac * circumference;
              return (
                <Circle
                  key={item.category}
                  cx={cx}
                  cy={cy}
                  r={radius}
                  stroke={DONUT_COLORS[idx % DONUT_COLORS.length]}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${segLen} ${circumference}`}
                  strokeDashoffset={offset}
                  strokeLinecap="butt"
                  fill="none"
                />
              );
            })}
        </G>
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.donutCenter]}>
        <Text style={styles.donutCenterLabel}>{centerLabel}</Text>
        <Text style={styles.donutCenterValue} numberOfLines={1}>
          {centerValue}
        </Text>
      </View>
    </View>
  );
}

/** Pure react-native-svg Area Sparkline for Gullak Growth */
export function AreaSparkline({
  data,
  width = 300,
  height = 128,
}: {
  data: { label: string; saved: number }[];
  width?: number;
  height?: number;
}) {
  if (data.length === 0) return null;
  const padX = 24;
  const padTop = 16;
  const padBottom = 26;
  const innerW = Math.max(10, width - padX * 2);
  const innerH = Math.max(10, height - padTop - padBottom);
  const maxVal = Math.max(1, ...data.map((d) => d.saved));

  const points = data.map((d, i) => ({
    x: padX + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW),
    y: padTop + innerH - (d.saved / maxVal) * innerH,
    ...d,
  }));

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
    padTop + innerH
  ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;

  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={Colors.sageLight} stopOpacity="0.32" />
          <Stop offset="1" stopColor={Colors.sageLight} stopOpacity="0.02" />
        </LinearGradient>
      </Defs>
      <Path d={areaPath} fill="url(#areaGrad)" />
      <Path d={linePath} stroke={Colors.sageLight} strokeWidth={2.5} fill="none" />
      {points.map((p) => (
        <React.Fragment key={p.label}>
          <Circle cx={p.x} cy={p.y} r={4} fill={Colors.sageLight} stroke="#FFFFFF" strokeWidth={2} />
          <SvgText
            x={p.x}
            y={height - 6}
            fontFamily={CHART_FONT}
            fontSize={10.5}
            fontWeight="600"
            fill="#667085"
            textAnchor="middle"
          >
            {p.label}
          </SvgText>
          <SvgText
            x={p.x}
            y={Math.max(11, p.y - 8)}
            fontFamily={CHART_FONT}
            fontSize={9.5}
            fontWeight="700"
            fill={Colors.sage}
            textAnchor="middle"
          >
            {formatCompactINR(p.saved).replace('₹', '')}
          </SvgText>
        </React.Fragment>
      ))}
    </Svg>
  );
}

export const formStyles = StyleSheet.create({
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkSecondary,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D5DBE3',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.inkSlate,
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  secondaryBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.borderSlate,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  secondaryBtnText: {
    color: Colors.inkSlate,
    fontWeight: '700',
    fontSize: 14,
  },
});

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 6 },
  headerTitle: { fontSize: 26, fontWeight: '800', color: Colors.ink, letterSpacing: -0.5 },
  headerSub: { fontSize: 12.5, color: Colors.muted, marginTop: 2 },
  track: {
    width: '100%',
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: { backgroundColor: 'rgba(15,23,42,0.48)' },
  sheet: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    backgroundColor: Colors.surfaceMuted,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: Colors.borderSlate,
    maxHeight: '90%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSlate,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#D5DBE3',
    alignSelf: 'center',
    marginBottom: 10,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.inkSlate,
  },
  sheetSubtitle: {
    fontSize: 12,
    color: '#667085',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  sheetBody: {
    padding: 18,
    paddingBottom: 32,
    gap: 12,
  },
  formError: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.roseDark,
    backgroundColor: Colors.roseSoft,
    borderWidth: 1,
    borderColor: Colors.roseBorder,
    padding: 10,
    borderRadius: 12,
  },
  empty: {
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#D5DBE3',
    padding: 24,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: Colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 14.5, fontWeight: '700', color: Colors.ink, textAlign: 'center' },
  emptyBody: { fontSize: 12.5, lineHeight: 18, color: Colors.muted, textAlign: 'center' },
  sheetToast: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  sheetToastText: { color: Colors.cream, fontSize: 12.5, fontWeight: '700' },
  donutCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenterLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.mutedLight,
    textTransform: 'capitalize',
  },
  donutCenterValue: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.inkSlate,
    marginTop: 2,
  },
});
