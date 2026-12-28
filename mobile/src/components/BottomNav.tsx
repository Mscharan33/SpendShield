import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { PressableScale as TouchableOpacity } from './motion';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavTab } from '../types';
import { Colors } from '../theme';
import { GullakIcon } from './BrandIcons';
import { Avatar } from './ui';
import { UserProfile } from '../types';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface BottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  alertCount?: number;
  overdueLoanCount?: number;
  profile?: UserProfile;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  alertCount = 0,
  overdueLoanCount = 0,
  profile,
}: BottomNavProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(8, insets.bottom);

  return (
    <View style={[styles.container, { paddingBottom: bottomPad }]}>
      <View style={styles.row}>
        <NavItem label="Home" icon={activeTab === 'home' ? 'home' : 'home-outline'} active={activeTab === 'home'} onPress={() => onSelectTab('home')} />
        <NavItem label="Leaks" icon={activeTab === 'leaks' ? 'pie-chart' : 'pie-chart-outline'} active={activeTab === 'leaks'} onPress={() => onSelectTab('leaks')} />
        <NavItem label="Gullak" active={activeTab === 'gullak'} onPress={() => onSelectTab('gullak')} />
        <NavItem label="Payments" icon={activeTab === 'alerts' ? 'calendar' : 'calendar-outline'} active={activeTab === 'alerts'} onPress={() => onSelectTab('alerts')} badge={alertCount} />
        <NavItem label="Lend" icon={activeTab === 'lend' ? 'people' : 'people-outline'} active={activeTab === 'lend'} onPress={() => onSelectTab('lend')} badge={overdueLoanCount} />
        <NavItem label="Profile" profile={profile} active={activeTab === 'profile'} onPress={() => onSelectTab('profile')} />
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
  profile,
}: {
  label: string;
  /** Left out for the Gullak tab, which draws its own pot icon. */
  icon?: IconName;
  active: boolean;
  onPress: () => void;
  badge?: number;
  profile?: UserProfile;
}) {
  const bounce = useRef(new Animated.Value(1)).current;
  const bar = useRef(new Animated.Value(active ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(bar, { toValue: active ? 1 : 0, duration: 200, useNativeDriver: true }).start();
    if (active) {
      Animated.sequence([
        Animated.timing(bounce, { toValue: 1.25, duration: 110, useNativeDriver: true }),
        Animated.spring(bounce, { toValue: 1, friction: 4, useNativeDriver: true }),
      ]).start();
    }
  }, [active]);

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      style={styles.item}
      accessibilityRole="tab"
      accessibilityLabel={badge > 0 ? `${label}, ${badge} new` : label}
      accessibilityState={{ selected: active }}
    >
      <Animated.View style={[styles.indicator, { opacity: bar, transform: [{ scaleX: bar }] }]} />
      <Animated.View style={[styles.iconWrap, { transform: [{ scale: bounce }] }]}>
        {profile ? (
          <View style={[styles.navAvatar, active && { borderColor: Colors.primary }]}>
            <Avatar name={profile.name} color={profile.avatarColor} photoUri={profile.photoUri} emoji={profile.avatarEmoji} size={22} />
          </View>
        ) : icon ? (
          <Ionicons name={icon} size={22} color={active ? Colors.primary : Colors.muted} />
        ) : (
          <GullakIcon size={24} color={active ? Colors.primary : Colors.muted} />
        )}
        {badge > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
          </View>
        )}
      </Animated.View>
      <Text numberOfLines={1} style={[styles.label, active && styles.labelActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 6 },
  row: { flexDirection: 'row' },
  item: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  indicator: { position: 'absolute', top: -6, width: 28, height: 3, borderRadius: 2, backgroundColor: Colors.primary },
  iconWrap: { width: 36, height: 26, alignItems: 'center', justifyContent: 'center' },
  navAvatar: { borderWidth: 2, borderColor: 'transparent', borderRadius: 999 },
  badge: { position: 'absolute', top: -2, right: 2, minWidth: 15, height: 15, borderRadius: 8, paddingHorizontal: 3, backgroundColor: Colors.rose, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '700' },
  label: { fontSize: 11, color: Colors.muted, marginTop: 2 },
  labelActive: { color: Colors.primary, fontWeight: '600' },
});
