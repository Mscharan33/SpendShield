import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppState } from '../types';
import {
  INDIAN_LANGUAGES,
  askGullakCoach,
  isSarvamConfigured,
  translateText,
} from '../lib/sarvam';
import { Colors } from '../theme';
import { SheetModal, formStyles } from './ui';

interface SarvamCoachModalProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  languageCode: string;
  onChangeLanguage: (code: string) => void;
}

const QUICK_PROMPTS = [
  'Where am I leaking money this month?',
  'How can I fill my Gullak faster?',
  'Which subscription should I review?',
  'Summarize my finances simply',
];

export function SarvamCoachModal({
  open,
  onClose,
  state,
  languageCode,
  onChangeLanguage,
}: SarvamCoachModalProps) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [translatedAnswer, setTranslatedAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const configured = isSarvamConfigured();

  async function handleAsk(promptText?: string) {
    const q = (promptText ?? question).trim();
    if (!q) return;
    setError(null);
    setTranslatedAnswer(null);
    setLoading(true);
    try {
      const reply = await askGullakCoach(q, state, languageCode);
      setAnswer(reply);
      if (!promptText) setQuestion('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to reach Sarvam 105B.');
    } finally {
      setLoading(false);
    }
  }

  async function handleTranslateReply(targetCode: string) {
    onChangeLanguage(targetCode);
    if (!answer) return;
    if (targetCode === 'en-IN') {
      setTranslatedAnswer(null);
      return;
    }
    setError(null);
    setTranslating(true);
    try {
      const out = await translateText(answer, targetCode, 'auto');
      setTranslatedAnswer(out);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Translation failed.');
    } finally {
      setTranslating(false);
    }
  }

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title="Gullak AI Coach"
      subtitle="Powered by Sarvam 105B & Mayura Translate"
    >
      {!configured && (
        <View style={styles.setupBanner}>
          <Ionicons name="key-outline" size={16} color={Colors.goldDark} />
          <Text style={styles.setupText}>
            Set <Text style={{ fontWeight: '800' }}>EXPO_PUBLIC_SARVAM_API_KEY</Text> in{' '}
            <Text style={{ fontWeight: '800' }}>mobile/.env</Text> and restart Expo to enable live
            Sarvam AI responses.
          </Text>
        </View>
      )}

      {/* 10 Indian Languages Bar (Mayura) */}
      <View>
        <Text style={formStyles.label}>Language (Mayura · 11 supported)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {INDIAN_LANGUAGES.map((lang) => {
              const active = languageCode === lang.code;
              return (
                <TouchableOpacity
                  key={lang.code}
                  onPress={() => handleTranslateReply(lang.code)}
                  style={[styles.langPill, active && styles.langPillActive]}
                >
                  <Text style={[styles.langText, active && { color: '#FFFFFF' }]}>
                    {lang.nativeLabel}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>

      {/* Quick Prompts */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {QUICK_PROMPTS.map((p) => (
          <TouchableOpacity
            key={p}
            onPress={() => handleAsk(p)}
            disabled={loading}
            style={styles.promptChip}
          >
            <Text style={styles.promptText}>{p}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Ask Input */}
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <TextInput
          style={[formStyles.input, { flex: 1 }]}
          placeholder="Ask about leaks, savings, or bills…"
          value={question}
          onChangeText={setQuestion}
          onSubmitEditing={() => handleAsk()}
        />
        <TouchableOpacity
          onPress={() => handleAsk()}
          disabled={loading || !question.trim()}
          style={[styles.sendBtn, (loading || !question.trim()) && { opacity: 0.5 }]}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="send" size={16} color="#FFFFFF" />
          )}
        </TouchableOpacity>
      </View>

      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {(answer || loading || translating) && (
        <View style={styles.replyCard}>
          <View style={styles.replyHeader}>
            <Ionicons name="sparkles" size={14} color={Colors.terracotta} />
            <Text style={styles.replyTag}>
              {translating
                ? 'Translating with Mayura…'
                : loading
                ? 'Thinking with Sarvam 105B…'
                : 'Sarvam 105B Coach'}
            </Text>
          </View>
          {loading || translating ? (
            <ActivityIndicator
              size="small"
              color={Colors.terracotta}
              style={{ alignSelf: 'flex-start', marginVertical: 8 }}
            />
          ) : (
            <Text style={styles.replyBody}>{translatedAnswer ?? answer}</Text>
          )}
        </View>
      )}

      <Text style={styles.privacyNote}>
        Only summarized totals from your on-device ledger are sent to Sarvam AI when you ask a
        question.
      </Text>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  setupBanner: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: Colors.goldSoft,
    borderWidth: 1,
    borderColor: Colors.goldBorder,
    borderRadius: 14,
    padding: 12,
  },
  setupText: {
    flex: 1,
    fontSize: 11.5,
    color: '#451A03',
    lineHeight: 16,
  },
  langPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Colors.surfacePill,
  },
  langPillActive: {
    backgroundColor: Colors.terracotta,
  },
  langText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  promptChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.terracottaBorder,
  },
  promptText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.terracottaDark,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.terracotta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBox: {
    backgroundColor: Colors.roseSoft,
    borderWidth: 1,
    borderColor: Colors.roseBorder,
    borderRadius: 12,
    padding: 10,
  },
  errorText: {
    fontSize: 12,
    color: Colors.roseDark,
    fontWeight: '600',
  },
  replyCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.terracottaBorder,
    borderRadius: 18,
    padding: 14,
    gap: 8,
  },
  replyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  replyTag: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    color: Colors.terracotta,
    textTransform: 'uppercase',
  },
  replyBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: Colors.ink,
  },
  privacyNote: {
    fontSize: 10.5,
    color: Colors.mutedLight,
    textAlign: 'center',
    marginTop: 4,
  },
});
