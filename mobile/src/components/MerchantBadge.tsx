import React from 'react';
import { Image, ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { BRAND_LOGOS } from '../data/brandLogos';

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
  { match: /amazon/i, style: { bg: '#EEF2F8', fg: '#0F172A', monogram: 'a' } },
  { match: /blinkit/i, style: { bg: '#FBF4D9', fg: '#7A5B0B', monogram: 'B' } },
  { match: /zepto/i, style: { bg: '#F1EAF7', fg: '#5D2E8C', monogram: 'Z' } },
  { match: /bigbasket/i, style: { bg: '#EDF3E7', fg: '#416327', monogram: 'bb' } },
  { match: /uber|ola|rapido/i, style: { bg: '#EDF0F5', fg: '#0F172A', icon: 'car-outline' } },
  { match: /netflix/i, style: { bg: '#FBEAE8', fg: '#A81C1C', monogram: 'N' } },
  { match: /spotify/i, style: { bg: '#E9F4EC', fg: '#1D6B3B', icon: 'musical-notes-outline' } },
  { match: /youtube/i, style: { bg: '#FCECEB', fg: '#A82424', icon: 'play-outline' } },
  { match: /hotstar|jiohotstar/i, style: { bg: '#EAF0F9', fg: '#1B4379', icon: 'tv-outline' } },
  { match: /cult/i, style: { bg: '#EDF0F5', fg: '#0F172A', icon: 'barbell-outline' } },
  { match: /icloud|google one/i, style: { bg: '#EAF2FA', fg: '#285A84', icon: 'cloud-outline' } },
  { match: /rent|flat/i, style: { bg: '#EEF2F8', fg: '#344054', icon: 'home-outline' } },
  { match: /bescom|electric|airtel|wifi|fiber|bill/i, style: { bg: '#FBF3DF', fg: '#8B6217', icon: 'flash-outline' } },
  { match: /apollo|pharmacy|health|doctor/i, style: { bg: '#EBF3EE', fg: '#396548', icon: 'medkit-outline' } },
  { match: /udemy|course|education|college/i, style: { bg: '#F2ECF6', fg: '#5E3D75', icon: 'school-outline' } },
  { match: /salary|payroll|infosys|stipend/i, style: { bg: '#EDF2E9', fg: '#446338', icon: 'wallet-outline' } },
  { match: /→|transfer/i, style: { bg: '#EEF2F8', fg: '#475467', icon: 'swap-horizontal-outline' } },
  { match: /chai|cafe|starbucks|coffee/i, style: { bg: '#EEF2F8', fg: '#344054', icon: 'cafe-outline' } },
];

/** Which real brand mark to show for a merchant name, when an open icon set has one. */
const LOGO_MATCH: { match: RegExp; key: keyof typeof BRAND_LOGOS }[] = [
  { match: /swiggy/i, key: 'swiggy' },
  { match: /zomato/i, key: 'zomato' },
  { match: /bigbasket/i, key: 'bigbasket' },
  { match: /\buber\b/i, key: 'uber' },
  { match: /netflix/i, key: 'netflix' },
  { match: /spotify/i, key: 'spotify' },
  { match: /youtube/i, key: 'youtube' },
  { match: /paytm/i, key: 'paytm' },
  { match: /phonepe/i, key: 'phonepe' },
  { match: /google ?pay|gpay/i, key: 'gpay' },
  { match: /icloud/i, key: 'icloud' },
  { match: /apple/i, key: 'apple' },
  { match: /airtel/i, key: 'airtel' },
  { match: /\bjio\b/i, key: 'jio' },
  { match: /starbucks/i, key: 'starbucks' },
  { match: /mcdonald/i, key: 'mcdonalds' },
  { match: /bookmyshow/i, key: 'bookmyshow' },
  { match: /google/i, key: 'google' },
];

/** Logos saved in assets/brands for merchants the open icon set does not cover. */
const IMAGE_LOGOS: { match: RegExp; source: ImageSourcePropType }[] = [
  { match: /prime/i, source: require('../../assets/brands/primevideo.png') },
  { match: /amazon/i, source: require('../../assets/brands/amazon.png') },
  { match: /blinkit/i, source: require('../../assets/brands/blinkit.png') },
  { match: /zepto/i, source: require('../../assets/brands/zepto.png') },
  { match: /flipkart/i, source: require('../../assets/brands/flipkart.png') },
  { match: /myntra/i, source: require('../../assets/brands/myntra.png') },
  { match: /hotstar/i, source: require('../../assets/brands/hotstar.png') },
  { match: /cult/i, source: require('../../assets/brands/cultfit.png') },
  { match: /udemy/i, source: require('../../assets/brands/udemy.png') },
  { match: /nykaa/i, source: require('../../assets/brands/nykaa.png') },
  { match: /domino/i, source: require('../../assets/brands/dominos.png') },
  { match: /makemytrip|mmt/i, source: require('../../assets/brands/makemytrip.png') },
  { match: /jiomart/i, source: require('../../assets/brands/jiomart.png') },
  { match: /dmart/i, source: require('../../assets/brands/dmart.png') },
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
  const logo = LOGO_MATCH.find((m) => m.match.test(name));
  const logoData = logo ? BRAND_LOGOS[logo.key] : undefined;
  const boxSize = size === 'sm' ? 36 : size === 'lg' ? 48 : 40;
  const radius = size === 'sm' ? 12 : size === 'lg' ? 16 : 14;
  const fontSize = size === 'sm' ? 12 : size === 'lg' ? 16 : 14;
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 22 : 18;

  const image = logoData ? undefined : IMAGE_LOGOS.find((m) => m.match.test(name));
  if (image) {
    const imgSize = size === 'sm' ? 22 : size === 'lg' ? 30 : 26;
    return (
      <View
        accessible
        accessibilityLabel={name}
        style={[styles.badge, { width: boxSize, height: boxSize, borderRadius: radius, backgroundColor: '#FFFFFF', borderColor: '#E3E8EF' }]}
      >
        <Image source={image.source} style={{ width: imgSize, height: imgSize }} resizeMode="contain" />
      </View>
    );
  }
  if (logoData) {
    // Real brand mark in its own colour on a clean white tile.
    const logoSize = size === 'sm' ? 20 : size === 'lg' ? 28 : 24;
    return (
      <View
        accessible
        accessibilityLabel={name}
        style={[styles.badge, { width: boxSize, height: boxSize, borderRadius: radius, backgroundColor: '#FFFFFF', borderColor: '#E3E8EF' }]}
      >
        <Svg width={logoSize} height={logoSize} viewBox="0 0 24 24">
          <Path d={logoData.path} fill={`#${logoData.hex}`} />
        </Svg>
      </View>
    );
  }

  const bg = matched ? matched.style.bg : '#EEF2F8';
  const fg = matched ? matched.style.fg : '#475467';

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
