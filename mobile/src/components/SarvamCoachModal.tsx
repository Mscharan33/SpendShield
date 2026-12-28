import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PressableScale as TouchableOpacity } from './motion';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { AppState } from '../types';
import {
  INDIAN_LANGUAGES,
  askGullakCoach,
  isSarvamConfigured,
  synthesizeSpeech,
  translateText,
} from '../lib/sarvam';
import { playBase64Mp3 } from '../lib/audio';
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
  const [answerLangCode, setAnswerLangCode] = useState<string>('en-IN');
  const [translatedAnswer, setTranslatedAnswer] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [speech, setSpeech] = useState<'idle' | 'loading' | 'playing'>('idle');
  const soundRef = useRef<Awaited<ReturnType<typeof playBase64Mp3>> | null>(null);
  // Bumped on every stop, so audio that arrives late is never played.
  const speechRequest = useRef(0);
  const configured = isSarvamConfigured();

  function stopSpeech() {
    speechRequest.current += 1;
    soundRef.current?.unloadAsync().catch(() => {});
    soundRef.current = null;
    setSpeech('idle');
  }

  // Stop talking when the sheet closes or the text on screen changes.
  useEffect(() => stopSpeech, [open, answer, translatedAnswer]);

  async function handleListen() {
    if (speech !== 'idle') return stopSpeech();
    const text = translatedAnswer ?? answer;
    if (!text) return;
    const requestId = ++speechRequest.current;
    setError(null);
    setSpeech('loading');
    try {
      const audio = await synthesizeSpeech(text, translatedAnswer ? languageCode : answerLangCode);
      if (requestId !== speechRequest.current) return;
      const sound = await playBase64Mp3(audio, stopSpeech);
      if (requestId !== speechRequest.current) {
        sound.unloadAsync().catch(() => {});
        return;
      }
      soundRef.current = sound;
      setSpeech('playing');
    } catch (e) {
      if (requestId !== speechRequest.current) return;
      setSpeech('idle');
      setError(e instanceof Error ? e.message : 'Could not play the reply.');
    }
  }
  const activeLang = INDIAN_LANGUAGES.find((l) => l.code === languageCode) ?? INDIAN_LANGUAGES[0];

  async function handleAsk(promptText?: string) {
    const q = (promptText ?? question).trim();
    if (!q || loading || translating) return;
    setError(null);
    setTranslatedAnswer(null);
    setCopied(false);
    setLoading(true);
    try {
      const reply = await askGullakCoach(q, state, languageCode);
      setAnswer(reply);
      setAnswerLangCode(languageCode);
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
    setCopied(false);
    if (targetCode === answerLangCode) {
      setTranslatedAnswer(null);
      return;
    }
    setError(null);
    setTranslatedAnswer(null);
    setTranslating(true);
    try {
      const out = await translateText(answer, targetCode, answerLangCode);
      setTranslatedAnswer(out);
    } catch (e) {
      onChangeLanguage(answerLangCode);
      setError(e instanceof Error ? e.message : 'Translation failed.');
    } finally {
      setTranslating(false);
    }
  }

  async function handleCopy() {
    const text = translatedAnswer ?? answer;
    if (!text) return;
    try {
      await Clipboard.setStringAsync(text);
    } catch {
      setError('Could not copy to the clipboard.');
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title="Gullak AI Coach"
      subtitle="Sarvam 105B, Mayura Translate and Bulbul voice"
    >
      {!configured && (
        <View style={styles.setupBanner}>
          <Ionicons name="key-outline" size={16} color={Colors.goldDark} />
          <Text style={styles.setupText}>
            Set <Text style={{ fontWeight: '700' }}>EXPO_PUBLIC_SARVAM_API_KEY</Text> in{' '}
            <Text style={{ fontWeight: '700' }}>mobile/.env</Text> and restart Expo to enable live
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
                  disabled={loading || translating}
                  onPress={() => handleTranslateReply(lang.code)}
                  style={[
                    styles.langPill,
                    active && styles.langPillActive,
                    (loading || translating) && { opacity: 0.6 },
                  ]}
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
          accessibilityRole="button"
          accessibilityLabel="Send question"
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
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <Ionicons name="chatbubble-ellipses-outline" size={14} color={Colors.primary} />
              <Text style={styles.replyTag}>
                {translating
                  ? `Translating to ${activeLang.label} with Mayura…`
                  : loading
                  ? 'Thinking with Sarvam 105B…'
                  : translatedAnswer
                  ? `Mayura · ${activeLang.nativeLabel}`
                  : `Sarvam 105B Coach · ${activeLang.nativeLabel}`}
              </Text>
            </View>
            {!loading && !translating && (answer || translatedAnswer) && (
              <TouchableOpacity
                onPress={handleListen}
                style={styles.copyBtn}
                accessibilityRole="button"
                accessibilityLabel={speech === 'idle' ? 'Listen to reply' : 'Stop audio'}
              >
                {speech === 'loading' ? (
                  <ActivityIndicator size="small" color={Colors.primaryDark} />
                ) : (
                  <Ionicons
                    name={speech === 'playing' ? 'stop' : 'volume-high-outline'}
                    size={13}
                    color={Colors.primaryDark}
                  />
                )}
                <Text style={styles.copyText}>
                  {speech === 'loading' ? 'Loading…' : speech === 'playing' ? 'Stop' : 'Listen'}
                </Text>
              </TouchableOpacity>
            )}
            {!loading && !translating && (answer || translatedAnswer) && (
              <TouchableOpacity onPress={handleCopy} style={styles.copyBtn}>
                <Ionicons
                  name={copied ? 'checkmark-outline' : 'copy-outline'}
                  size={13}
                  color={Colors.primaryDark}
                />
                <Text style={styles.copyText}>{copied ? 'Copied' : 'Copy'}</Text>
              </TouchableOpacity>
            )}
          </View>
          {loading || translating ? (
            <ActivityIndicator
              size="small"
              color={Colors.primary}
              style={{ alignSelf: 'flex-start', marginVertical: 8 }}
            />
          ) : (
            <Text style={styles.replyBody}>{translatedAnswer ?? answer}</Text>
          )}
        </View>
      )}

      <Text style={styles.privacyNote}>
        Asking sends your question and a ledger summary to Sarvam AI: your name, profile type, totals,
        budget, frequent merchants and goal names.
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
    backgroundColor: Colors.primary,
  },
  langText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475467',
  },
  promptChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
  },
  promptText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.primaryDark,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.primary,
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
    borderColor: Colors.primaryBorder,
    borderRadius: 18,
    padding: 14,
    gap: 8,
  },
  replyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: Colors.primarySoft,
  },
  copyText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  replyTag: {
    fontSize: 10.5,
    fontWeight: '700',
    color: Colors.primary,
    textTransform: 'uppercase',
  },
  replyBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: Colors.ink,
  },
  privacyNote: {
    fontSize: 10.5,
    color: Colors.muted,
    textAlign: 'center',
    marginTop: 4,
  },
});
