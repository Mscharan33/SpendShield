import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavTab } from '../types';
import { Colors, Shadows } from '../theme';
import { GullakIcon } from './BrandIcons';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface BottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  alertCount?: number;
  overdueLoanCount?: number;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  alertCount = 0,
  overdueLoanCount = 0,
}: BottomNavProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(8, insets.bottom);

  return (
    <View style={[styles.container, { paddingBottom: bottomPad }]}>
      <View style={styles.row}>
        <NavItem
          label="HOME"
          icon={activeTab === 'home' ? 'home' : 'home-outline'}
          active={activeTab === 'home'}
          onPress={() => onSelectTab('home')}
        />
        <NavItem
          label="LEAKS"
          icon={activeTab === 'leaks' ? 'trending-down' : 'trending-down-outline'}
          active={activeTab === 'leaks'}
          onPress={() => onSelectTab('leaks')}
        />

        {/* Central Elevated Terracotta Gullak Button */}
        <View style={styles.fabWrap}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => onSelectTab('gullak')}
            style={styles.fabTouch}
            accessibilityRole="tab"
            accessibilityLabel="Gullak"
            accessibilityState={{ selected: activeTab === 'gullak' }}
          >
            <LinearGradient
              colors={
                activeTab === 'gullak'
                  ? ['#DF734B', '#C85A32', '#9A3B1E']
                  : ['#E07A52', '#B44A26']
              }
              style={[styles.fab, Shadows.fab, activeTab === 'gullak' && styles.fabActive]}
            >
              <GullakIcon size={28} color={Colors.cream} />
            </LinearGradient>
          </TouchableOpacity>
          <Text
            style={[
              styles.fabLabel,
              { color: activeTab === 'gullak' ? Colors.terracottaDark : '#64748B' },
            ]}
          >
            GULLAK
          </Text>
        </View>

        <NavItem
          label="ALERTS"
          icon={activeTab === 'alerts' ? 'notifications' : 'notifications-outline'}
          active={activeTab === 'alerts'}
          onPress={() => onSelectTab('alerts')}
          badge={alertCount}
        />
        <NavItem
          label="LEND & LOAN"
          icon={activeTab === 'lend' ? 'cash' : 'cash-outline'}
          active={activeTab === 'lend'}
          onPress={() => onSelectTab('lend')}
          badge={overdueLoanCount}
          compact
        />
      </View>
    </View>
  );
}

function NavItem({
  label,
  icon,
  active,
  onPress,
  badge = 0,
  compact = false,
}: {
  label: string;
  icon: IconName;
  active: boolean;
  onPress: () => void;
  badge?: number;
  compact?: boolean;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      style={styles.item}
      accessibilityRole="tab"
      accessibilityLabel={badge > 0 ? `${label}, ${badge} new` : label}
      accessibilityState={{ selected: active }}
    >
      <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
        <Ionicons
          name={icon}
          size={19}
          color={active ? Colors.terracottaDark : Colors.muted}
        />
        {badge > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
          </View>
        )}
      </View>
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          compact && { fontSize: 8.5, letterSpacing: 0.1 },
          {
            color: active ? Colors.terracottaDark : Colors.muted,
            fontWeight: active ? '700' : '500',
          },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 6,
    paddingHorizontal: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
  },
  iconWrap: {
    width: 36,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: Colors.terracottaTint,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: 0,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: Colors.rose,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 8.5,
    fontWeight: '800',
  },
  label: {
    fontSize: 9.5,
    letterSpacing: 0.3,
    marginTop: 3,
  },
  fabWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 4,
  },
  fabTouch: {
    marginTop: -28,
  },
  fab: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: Colors.surfaceMuted,
  },
  fabActive: {
    transform: [{ scale: 1.05 }],
  },
  fabLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.3,
    marginTop: 4,
  },
});
