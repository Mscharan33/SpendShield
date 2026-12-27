import React, { createContext, useContext } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { Colors, DONUT_COLORS } from '../theme';
import { formatCompactINR } from '../lib/format';

/** Current toast text. Sheets render it too, because a native Modal covers the root toast. */
export const ToastContext = createContext<string | null>(null);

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
        <Ionicons name={icon} size={24} color={Colors.terracottaDark} />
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
  color = Colors.terracotta,
  trackColor = '#EFE9E0',
  height = 10,
}: {
  percent: number;
  color?: string;
  trackColor?: string;
  height?: number;
}) {
  const safe = Math.min(100, Math.max(percent > 0 ? 4 : 0, Math.round(percent)));
  return (
    <View style={[styles.track, { height, backgroundColor: trackColor }]}>
      <View style={[styles.fill, { width: `${safe}%`, backgroundColor: color }]} />
    </View>
  );
}

export function InlineChip({
  label,
  icon,
  onPress,
  tone = 'terracotta',
  style,
}: {
  label: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  onPress?: () => void;
  tone?: 'terracotta' | 'neutral' | 'sage' | 'solid';
  style?: ViewStyle;
}) {
  const bg =
    tone === 'solid'
      ? Colors.ink
      : tone === 'sage'
      ? Colors.sageSoft
      : tone === 'neutral'
      ? Colors.surfacePill
      : '#F6E9E3';
  const fg =
    tone === 'solid'
      ? '#FFFFFF'
      : tone === 'sage'
      ? Colors.sage
      : tone === 'neutral'
      ? '#17191C'
      : '#964325';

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

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalBackdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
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
        </View>
        {toast ? (
          <View pointerEvents="none" style={[styles.sheetToast, { top: insets.top + 12 }]}>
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
            fontSize={10.5}
            fontWeight="600"
            fill="#6B6F76"
            textAnchor="middle"
          >
            {p.label}
          </SvgText>
          <SvgText
            x={p.x}
            y={Math.max(11, p.y - 8)}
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
    borderColor: '#D9D9D5',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.inkSlate,
  },
  primaryBtn: {
    backgroundColor: Colors.terracotta,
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 4 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: Colors.ink },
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
    backgroundColor: 'rgba(15,23,42,0.48)',
    justifyContent: 'flex-end',
  },
  sheet: {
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
    backgroundColor: '#D9D9D5',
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
    color: '#6B6F76',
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
    borderColor: '#D9D9D5',
    padding: 24,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: Colors.terracottaTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 14.5, fontWeight: '700', color: Colors.ink, textAlign: 'center' },
  emptyBody: { fontSize: 12.5, lineHeight: 18, color: Colors.muted, textAlign: 'center' },
  sheetToast: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: '#17191C',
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
