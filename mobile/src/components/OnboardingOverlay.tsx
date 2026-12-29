import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale as TouchableOpacity } from './motion';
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
  /** First run: starts on full-screen Welcome with optional tour and setup. Replay from Profile: slides only. */
  setup?: boolean;
  onFinish: (setup?: OnboardingSetup) => void;
}

type Mode = 'welcome' | 'setup' | 'tour';

const PERSONAS: UserPersona[] = ['College Student', 'Fresher', 'IT Employee', 'Working Professional'];
const DEFAULT_BUDGET: Record<UserPersona, string> = {
  'College Student': '9000',
  Fresher: '28000',
  'IT Employee': '52000',
  'Working Professional': '52000',
};

const HIGHLIGHTS = [
  {
    icon: 'mic-outline' as const,
    title: 'Just say it to log it',
    sub: 'Speak in Hinglish or your language — Smart Fill handles the rest.',
  },
  {
    icon: 'trending-down-outline' as const,
    title: 'Catch leaks & renewals',
    sub: 'See small spends, AutoPay bills, and money owed in one glance.',
  },
  {
    icon: 'shield-checkmark-outline' as const,
    title: 'Private & offline-first',
    sub: 'Your ledger stays on your phone. AI runs only when you tap it.',
  },
];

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
  const insets = useSafeAreaInsets();
  const { height: winHeight } = useWindowDimensions();
  // Short windows get a smaller hero so the whole welcome fits on one screen.
  const compact = winHeight < 780;
  const [mode, setMode] = useState<Mode>(setup ? 'welcome' : 'tour');
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [persona, setPersona] = useState<UserPersona>('IT Employee');
  const [budget, setBudget] = useState(DEFAULT_BUDGET['IT Employee']);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setMode(setup ? 'welcome' : 'tour');
    setStep(0);
    setError('');
  }, [open, setup]);

  if (!open) return null;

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

  if (mode === 'welcome') {
    return (
      <Modal visible={open} animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
        <View style={styles.welcomeRoot}>
          <View style={styles.welcomeColumn}>
          <ScrollView
            style={[{ flex: 1 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
            contentContainerStyle={styles.welcomeScroll}
            showsVerticalScrollIndicator={false}
          >
            <LinearGradient
              colors={['#2F5BEA', '#1E3FB8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.welcomeHero,
                { paddingTop: Math.max(compact ? 18 : 28, insets.top + (compact ? 10 : 18)), paddingBottom: compact ? 22 : 32 },
              ]}
            >
              <View style={[styles.welcomeBrandRow, compact && { marginBottom: 8 }]}>
                <View style={styles.welcomeLogoWrap}>
                  <SpendShieldLogo size={26} />
                </View>
                <Text style={styles.welcomeBrandText}>SpendShield</Text>
              </View>

              <View style={styles.welcomeArtWrap}>
                <GullakArt size={compact ? 100 : 156} />
              </View>

              <Text style={[styles.welcomeTitle, compact && { fontSize: 26, lineHeight: 31 }]}>
                Your money,{'\n'}calm and clear.
              </Text>
              <Text style={styles.welcomeSub}>
                Track UPI, cash, bills, and Gullak goals — just by talking.
              </Text>
            </LinearGradient>

            <View style={[styles.highlightsWrap, compact && { paddingVertical: 16, gap: 12 }]}>
              {HIGHLIGHTS.map((item) => (
                <View key={item.title} style={styles.highlightRow}>
                  <View style={styles.highlightIcon}>
                    <Ionicons name={item.icon} size={20} color="#1E3FB8" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.highlightTitle}>{item.title}</Text>
                    <Text style={styles.highlightSub}>{item.sub}</Text>
                  </View>
                </View>
              ))}
            </View>
          </ScrollView>

          <View style={[styles.welcomeFooter, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
            <TouchableOpacity
              onPress={() => setMode('setup')}
              style={styles.welcomePrimaryBtn}
              accessibilityRole="button"
              accessibilityLabel="Get started"
            >
              <Text style={styles.welcomePrimaryText}>Get started</Text>
              <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => finishSetup(true)}
              style={styles.welcomeSecondaryBtn}
              accessibilityRole="button"
              accessibilityLabel="Explore with sample data"
            >
              <Text style={styles.welcomeSecondaryText}>Explore with sample data</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                setStep(0);
                setMode('tour');
              }}
              style={styles.tourLinkBtn}
              accessibilityRole="button"
              accessibilityLabel="Take a quick tour"
            >
              <Text style={styles.tourLinkText}>Take a quick tour</Text>
              <Ionicons name="chevron-forward" size={14} color="#475467" />
            </TouchableOpacity>
          </View>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={setup ? () => setMode('welcome') : handleClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <ScrollView
          style={{ alignSelf: 'stretch' }}
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              {setup ? (
                <TouchableOpacity
                  onPress={() => setMode('welcome')}
                  hitSlop={10}
                  style={styles.backBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Back to welcome"
                >
                  <Ionicons name="arrow-back" size={20} color="#475467" />
                </TouchableOpacity>
              ) : (
                <View style={{ width: 28 }} />
              )}
              <View style={styles.brandRow}>
                <SpendShieldLogo size={30} />
                <Text style={styles.brandText}>SpendShield</Text>
              </View>
              <View style={{ width: 28 }} />
            </View>

            {mode === 'setup' ? (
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
                    onPress={() => (setup ? setMode('setup') : handleClose())}
                    style={styles.skipBtn}
                  >
                    <Text style={styles.skipText}>Skip</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => (isLast ? (setup ? setMode('setup') : handleClose()) : setStep((s) => s + 1))}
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
  welcomeColumn: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  welcomeRoot: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  welcomeScroll: {
    flexGrow: 1,
  },
  welcomeHero: {
    paddingHorizontal: 24,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    alignItems: 'center',
  },
  welcomeBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },
  welcomeLogoWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeBrandText: {
    fontSize: 19,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  welcomeArtWrap: {
    marginVertical: 8,
  },
  welcomeTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 36,
    letterSpacing: -0.6,
    marginTop: 8,
  },
  welcomeSub: {
    fontSize: 14.5,
    color: '#DDE6FF',
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 10,
    maxWidth: 300,
  },
  highlightsWrap: {
    paddingHorizontal: 24,
    paddingVertical: 26,
    gap: 18,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  highlightIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: '#D5DEFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  highlightSub: {
    fontSize: 12.5,
    color: '#475467',
    lineHeight: 18,
    marginTop: 2,
  },
  welcomeFooter: {
    paddingHorizontal: 24,
    paddingTop: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F3F6',
    gap: 10,
  },
  welcomePrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#1E3FB8',
    borderRadius: 14,
    paddingVertical: 15,
  },
  welcomePrimaryText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  welcomeSecondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D5DBE3',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    paddingVertical: 13,
  },
  welcomeSecondaryText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  tourLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 6,
  },
  tourLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475467',
  },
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
    backgroundColor: 'rgba(15,23,42,0.55)',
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
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 14,
  },
  backBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandText: {
    fontSize: 19,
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
