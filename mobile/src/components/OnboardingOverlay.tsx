import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PressableScale as TouchableOpacity } from './motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme';
import { GullakArt, SpendShieldLogo } from './BrandIcons';
import { UserPersona } from '../types';
import { parseAmount } from '../lib/validate';

export interface OnboardingSetup {
  name: string;
  persona: UserPersona;
  monthlyBudget: number;
  /** Fill the app with sample data instead of starting empty. */
  sample: boolean;
}

interface OnboardingOverlayProps {
  open: boolean;
  /** First run: ends with a short setup. Replay from Profile: slides only. */
  setup?: boolean;
  onFinish: (setup?: OnboardingSetup) => void;
}

const PERSONAS: UserPersona[] = ['College Student', 'Fresher', 'IT Employee', 'Working Professional'];
const DEFAULT_BUDGET: Record<UserPersona, string> = {
  'College Student': '9000',
  Fresher: '28000',
  'IT Employee': '52000',
  'Working Professional': '52000',
};

const SLIDES = [
  {
    title: 'Every rupee matters. Save consciously.',
    body: 'SpendShield brings the warmth of the traditional clay Gullak to your everyday money — helping you track balances, bills, and dreams in one calm app.',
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
  {
    title: 'Just say it. We will log it.',
    body: 'Type or speak "Zomato pe 350 kharch kiye" and Smart Fill fills the entry. Ask the AI coach anything, in your language, and listen to the reply. A gentle nightly nudge helps you remember cash spends.',
    icons: ['mic-outline' as const, 'sparkles-outline' as const],
  },
];

export function OnboardingOverlay({ open, setup = false, onFinish }: OnboardingOverlayProps) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [persona, setPersona] = useState<UserPersona>('IT Employee');
  const [budget, setBudget] = useState(DEFAULT_BUDGET['IT Employee']);
  const [error, setError] = useState('');
  if (!open) return null;

  const onSetupStep = setup && step === SLIDES.length;
  const slide = SLIDES[Math.min(step, SLIDES.length - 1)];
  const isLast = step === SLIDES.length - 1;

  function handleClose() {
    setStep(0);
    onFinish();
  }

  function finishSetup(sample: boolean) {
    const monthlyBudget = parseAmount(budget);
    if (!sample && !monthlyBudget) {
      setError('Enter a monthly budget of at least ₹1.');
      return;
    }
    setStep(0);
    onFinish({
      name: name.trim() || 'Friend',
      persona,
      monthlyBudget: monthlyBudget ?? Number(DEFAULT_BUDGET[persona]),
      sample,
    });
  }

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={setup ? () => {} : handleClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <ScrollView
          style={{ alignSelf: 'stretch' }}
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        <View style={styles.card}>
          <View style={styles.brandRow}>
            <SpendShieldLogo size={34} />
            <Text style={styles.brandText}>SpendShield</Text>
          </View>

          {onSetupStep ? (
            <View style={{ width: '100%' }}>
              <Text style={styles.title}>Let's set you up</Text>
              <Text style={styles.body}>Takes ten seconds. You can change all of this later in Profile.</Text>

              <Text style={styles.fieldLabel}>What should we call you?</Text>
              <TextInput
                style={styles.field}
                value={name}
                onChangeText={setName}
                placeholder="Your first name"
                placeholderTextColor="#8A8E94"
                autoCapitalize="words"
                maxLength={30}
              />

              <Text style={styles.fieldLabel}>Which fits you best?</Text>
              <View style={styles.personaRow}>
                {PERSONAS.map((p) => (
                  <TouchableOpacity
                    key={p}
                    onPress={() => {
                      setPersona(p);
                      setBudget(DEFAULT_BUDGET[p]);
                    }}
                    style={[styles.persona, persona === p && styles.personaActive]}
                  >
                    <Text style={[styles.personaText, persona === p && { color: '#FFFFFF' }]}>{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Monthly spending budget (₹)</Text>
              <TextInput
                style={styles.field}
                value={budget}
                onChangeText={(v) => {
                  setBudget(v);
                  setError('');
                }}
                keyboardType="numeric"
                maxLength={9}
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}

              <TouchableOpacity onPress={() => finishSetup(false)} style={[styles.nextBtn, { marginTop: 18, flex: 0 }]}>
                <Text style={styles.nextText}>Start fresh</Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => finishSetup(true)} style={styles.sampleBtn}>
                <Text style={styles.skipText}>Explore with sample data first</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.heroBox}>
                {slide.useImage ? (
                  <GullakArt size={150} />
                ) : slide.icons ? (
                  <View style={styles.iconsRow}>
                    {slide.icons.map((ic, idx) => (
                      <View key={idx} style={styles.dualIconCard}>
                        <Ionicons name={ic} size={28} color="#1E3FB8" />
                      </View>
                    ))}
                  </View>
                ) : slide.icon ? (
                  <View style={styles.singleIconCard}>
                    <Ionicons name={slide.icon} size={40} color="#1E3FB8" />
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
                <TouchableOpacity
                  onPress={() => (setup ? setStep(SLIDES.length) : handleClose())}
                  style={styles.skipBtn}
                >
                  <Text style={styles.skipText}>Skip</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => (isLast ? (setup ? setStep(SLIDES.length) : handleClose()) : setStep((s) => s + 1))}
                  style={styles.nextBtn}
                >
                  <Text style={styles.nextText}>{isLast ? (setup ? 'Set up' : 'Done') : 'Next'}</Text>
                  <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fieldLabel: { fontSize: 12.5, fontWeight: '600', color: '#475467', marginTop: 14, marginBottom: 6 },
  field: {
    borderWidth: 1,
    borderColor: '#E3E8EF',
    backgroundColor: '#FAFBFC',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0F172A',
  },
  personaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  persona: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 999, backgroundColor: '#EDF0F5' },
  personaActive: { backgroundColor: '#1E3FB8' },
  personaText: { fontSize: 12.5, fontWeight: '600', color: '#0F172A' },
  error: { color: '#A83228', fontSize: 12, marginTop: 6 },
  sampleBtn: { alignItems: 'center', paddingVertical: 14 },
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
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E3E8EF',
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
    fontWeight: '700',
    color: '#0F172A',
  },
  heroBox: {
    width: '100%',
    height: 170,
    borderRadius: 22,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: '#D5DEFB',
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
    borderColor: '#E3E8EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  singleIconCard: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: '#E4EAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 21,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 27,
  },
  body: {
    fontSize: 13.5,
    color: '#475467',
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
    backgroundColor: '#D5DBE3',
  },
  dotActive: {
    width: 24,
    backgroundColor: '#1E3FB8',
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
    color: '#475467',
  },
  nextBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#1E3FB8',
    borderRadius: 14,
    paddingVertical: 13,
  },
  nextText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
