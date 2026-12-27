import React, { useState } from 'react';
import {
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme';
import { SpendShieldLogo } from './BrandIcons';

interface OnboardingOverlayProps {
  open: boolean;
  onFinish: () => void;
}

const SLIDES = [
  {
    title: 'Every rupee matters. Save consciously.',
    body: 'SpendShield brings the warmth of the traditional terracotta Gullak to your everyday money — helping you track balances, bills, and dreams in one calm app.',
    useImage: true,
  },
  {
    title: 'Spot money leaks without guilt.',
    body: 'Separate essential bills like rent and groceries from frequent small orders on Zomato, Blinkit, or Uber — and turn those savings straight into goals.',
    icon: 'trending-down-outline' as const,
  },
  {
    title: 'Never miss a renewal or forget a loan.',
    body: 'Keep an honest eye on UPI AutoPay subscriptions and a permanent personal ledger for money lent to or borrowed from friends and colleagues.',
    icons: ['notifications-outline' as const, 'cash-outline' as const],
  },
];

export function OnboardingOverlay({ open, onFinish }: OnboardingOverlayProps) {
  const [step, setStep] = useState(0);
  if (!open) return null;

  const slide = SLIDES[step];
  const isLast = step === SLIDES.length - 1;

  function handleClose() {
    setStep(0);
    onFinish();
  }

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.brandRow}>
            <SpendShieldLogo size={34} />
            <Text style={styles.brandText}>SpendShield</Text>
          </View>

          <View style={styles.heroBox}>
            {slide.useImage ? (
              <Image
                source={require('../../assets/gullak-hero.jpg')}
                style={styles.heroImg}
                resizeMode="contain"
              />
            ) : slide.icons ? (
              <View style={styles.iconsRow}>
                {slide.icons.map((ic, idx) => (
                  <View key={idx} style={styles.dualIconCard}>
                    <Ionicons name={ic} size={28} color="#9E4529" />
                  </View>
                ))}
              </View>
            ) : slide.icon ? (
              <View style={styles.singleIconCard}>
                <Ionicons name={slide.icon} size={40} color="#9E4529" />
              </View>
            ) : null}
          </View>

          <Text style={styles.title}>{slide.title}</Text>
          <Text style={styles.body}>{slide.body}</Text>

          <View style={styles.dots}>
            {SLIDES.map((_, i) => (
              <TouchableOpacity
                key={i}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Go to slide ${i + 1}`}
                onPress={() => setStep(i)}
                style={[styles.dot, i === step && styles.dotActive]}
              />
            ))}
          </View>

          <View style={styles.actions}>
            <TouchableOpacity onPress={handleClose} style={styles.skipBtn}>
              <Text style={styles.skipText}>Skip</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => (isLast ? handleClose() : setStep((s) => s + 1))}
              style={styles.nextBtn}
            >
              <Text style={styles.nextText}>{isLast ? 'Open SpendShield' : 'Next'}</Text>
              <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(41,37,34,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 28,
    backgroundColor: '#FAF8F4',
    borderWidth: 1,
    borderColor: '#E8E1D9',
    padding: 24,
    alignItems: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },
  brandText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#292522',
  },
  heroBox: {
    width: '100%',
    height: 170,
    borderRadius: 22,
    backgroundColor: Colors.terracottaSoft,
    borderWidth: 1,
    borderColor: '#EAD4BF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  heroImg: {
    width: 152,
    height: 152,
    borderRadius: 18,
  },
  iconsRow: {
    flexDirection: 'row',
    gap: 16,
  },
  dualIconCard: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E1D9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  singleIconCard: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: '#F6E6DC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: '#292522',
    textAlign: 'center',
    lineHeight: 27,
  },
  body: {
    fontSize: 13.5,
    color: '#665E57',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
    marginVertical: 18,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#DED4C8',
  },
  dotActive: {
    width: 24,
    backgroundColor: '#9E4529',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  skipBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  skipText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#665E57',
  },
  nextBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#9E4529',
    borderRadius: 14,
    paddingVertical: 13,
  },
  nextText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
