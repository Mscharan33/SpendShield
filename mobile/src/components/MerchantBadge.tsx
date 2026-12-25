import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface BrandStyle {
  bg: string;
  fg: string;
  monogram?: string;
  icon?: IconName;
}

const MERCHANT_MAP: { match: RegExp; style: BrandStyle }[] = [
  { match: /zomato/i, style: { bg: '#FCEAE8', fg: '#B92C23', monogram: 'Z' } },
  { match: /swiggy/i, style: { bg: '#FDF0E4', fg: '#B84D14', monogram: 'S' } },
  { match: /amazon/i, style: { bg: '#F7EFE4', fg: '#292522', monogram: 'a' } },
  { match: /blinkit/i, style: { bg: '#FBF4D9', fg: '#7A5B0B', monogram: 'B' } },
  { match: /zepto/i, style: { bg: '#F1EAF7', fg: '#5D2E8C', monogram: 'Z' } },
  { match: /bigbasket/i, style: { bg: '#EDF3E7', fg: '#416327', monogram: 'bb' } },
  { match: /uber|ola|rapido/i, style: { bg: '#ECEAE6', fg: '#292522', icon: 'car-outline' } },
  { match: /netflix/i, style: { bg: '#FBEAE8', fg: '#A81C1C', monogram: 'N' } },
  { match: /spotify/i, style: { bg: '#E9F4EC', fg: '#1D6B3B', icon: 'musical-notes-outline' } },
  { match: /youtube/i, style: { bg: '#FCECEB', fg: '#A82424', icon: 'play-outline' } },
  { match: /hotstar|jiohotstar/i, style: { bg: '#EAF0F9', fg: '#1B4379', icon: 'tv-outline' } },
  { match: /cult/i, style: { bg: '#EFEBE7', fg: '#292522', icon: 'barbell-outline' } },
  { match: /icloud|google one/i, style: { bg: '#EAF2FA', fg: '#285A84', icon: 'cloud-outline' } },
  { match: /rent|flat/i, style: { bg: '#F4EDE4', fg: '#7C4D33', icon: 'home-outline' } },
  { match: /bescom|electric|airtel|wifi|fiber|bill/i, style: { bg: '#FBF3DF', fg: '#8B6217', icon: 'flash-outline' } },
  { match: /apollo|pharmacy|health|doctor/i, style: { bg: '#EBF3EE', fg: '#396548', icon: 'medkit-outline' } },
  { match: /udemy|course|education|college/i, style: { bg: '#F2ECF6', fg: '#5E3D75', icon: 'school-outline' } },
  { match: /salary|payroll|infosys|stipend/i, style: { bg: '#EDF2E9', fg: '#446338', icon: 'wallet-outline' } },
  { match: /→|transfer/i, style: { bg: '#F3EEE8', fg: '#665E57', icon: 'swap-horizontal-outline' } },
  { match: /chai|cafe|starbucks|coffee/i, style: { bg: '#F7EFE6', fg: '#7C492A', icon: 'cafe-outline' } },
];

function getFallbackIcon(category: string): IconName {
  const c = category.toLowerCase();
  if (c.includes('food')) return 'restaurant-outline';
  if (c.includes('grocer')) return 'basket-outline';
  if (c.includes('transport') || c.includes('travel')) return 'car-outline';
  if (c.includes('shop')) return 'bag-outline';
  if (c.includes('subscri')) return 'tv-outline';
  if (c.includes('bill')) return 'flash-outline';
  if (c.includes('rent') || c.includes('hous')) return 'home-outline';
  if (c.includes('health')) return 'medkit-outline';
  if (c.includes('edu')) return 'school-outline';
  if (c.includes('salary') || c.includes('income')) return 'wallet-outline';
  if (c.includes('transfer')) return 'swap-horizontal-outline';
  return 'cube-outline';
}

export function MerchantBadge({
  name,
  category,
  size = 'md',
}: {
  name: string;
  category?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const matched = MERCHANT_MAP.find((m) => m.match.test(name));
  const boxSize = size === 'sm' ? 36 : size === 'lg' ? 48 : 40;
  const radius = size === 'sm' ? 12 : size === 'lg' ? 16 : 14;
  const fontSize = size === 'sm' ? 12 : size === 'lg' ? 16 : 14;
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 22 : 18;

  const bg = matched ? matched.style.bg : '#F4EFE8';
  const fg = matched ? matched.style.fg : '#665E57';

  return (
    <View
      style={[
        styles.badge,
        { width: boxSize, height: boxSize, borderRadius: radius, backgroundColor: bg },
      ]}
    >
      {matched?.style.monogram ? (
        <Text style={{ color: fg, fontWeight: '800', fontSize }}>{matched.style.monogram}</Text>
      ) : (
        <Ionicons
          name={matched?.style.icon ?? getFallbackIcon(category ?? '')}
          size={iconSize}
          color={fg}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.04)',
  },
});
