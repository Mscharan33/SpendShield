import { Platform } from 'react-native';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/seed';
import { AppState, TransactionType } from '../types';
import {
  computeFrequentSmallTransactions,
  computeGullakSummary,
  computeLoanSummary,
  computeMonthlySummary,
  computeSubscriptionSummary,
} from './finance';
import { currentMonthKey, formatINR, todayISO } from './format';

const SARVAM_BASE_URL = 'https://api.sarvam.ai';
const REQUEST_TIMEOUT_MS = 30000;

/** POST with a timeout, so a stalled connection cannot leave a spinner running forever. */
async function postSarvam<T>(path: string, prefix: string, body: object): Promise<T> {
  const headers: Record<string, string> = getHeaders();
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  // For file uploads, fetch has to set the multipart boundary itself.
  if (isForm) delete headers['Content-Type'];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${getBaseUrl()}${path}`, {
      method: 'POST',
      headers,
      body: isForm ? (body as FormData) : JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw friendlyError(prefix, res.status, errText, res.statusText);
    }
    return (await res.json()) as T;
  } catch (e) {
    if (controller.signal.aborted) {
      throw new Error(`${prefix}: The request timed out. Check your connection and try again.`);
    }
    if (e instanceof TypeError) {
      throw new Error(`${prefix}: No network connection. Check your internet and try again.`);
    }
    if (e instanceof SyntaxError) {
      throw new Error(`${prefix}: The server sent an unreadable reply. Please try again.`);
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export interface IndianLanguage {
  code: string;
  label: string;
  nativeLabel: string;
}

/**
 * English + 10 major Indian languages supported by Mayura (mayura:v1)
 */
export const INDIAN_LANGUAGES: IndianLanguage[] = [
  { code: 'en-IN', label: 'English', nativeLabel: 'English' },
  { code: 'hi-IN', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'te-IN', label: 'Telugu', nativeLabel: 'తెలుగు' },
  { code: 'ta-IN', label: 'Tamil', nativeLabel: 'தமிழ்' },
  { code: 'kn-IN', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ' },
  { code: 'ml-IN', label: 'Malayalam', nativeLabel: 'മലയാളം' },
  { code: 'bn-IN', label: 'Bengali', nativeLabel: 'বাংলা' },
  { code: 'mr-IN', label: 'Marathi', nativeLabel: 'मराठी' },
  { code: 'gu-IN', label: 'Gujarati', nativeLabel: 'ગુજરાતી' },
  { code: 'pa-IN', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ' },
  { code: 'od-IN', label: 'Odia', nativeLabel: 'ଓଡ଼ିଆ' },
];

export function getSarvamApiKey(): string {
  return (process.env.EXPO_PUBLIC_SARVAM_API_KEY ?? '').trim();
}

/** Address of the SpendShield proxy (see server/). When set, the Sarvam key never lives in the app. */
export function getProxyUrl(): string {
  return (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
}

function usingProxy(): boolean {
  return getProxyUrl().length > 0;
}

function getBaseUrl(): string {
  return usingProxy() ? getProxyUrl() : SARVAM_BASE_URL;
}

export function isSarvamConfigured(): boolean {
  if (usingProxy()) return true;
  const key = getSarvamApiKey();
  return key.length > 0 && !key.includes('your_indus_api_key');
}

function getHeaders(): Record<string, string> {
  if (usingProxy()) {
    return {
      'Content-Type': 'application/json',
      'x-app-token': (process.env.EXPO_PUBLIC_APP_TOKEN ?? '').trim(),
    };
  }
  const apiKey = getSarvamApiKey();
  if (!apiKey || apiKey.includes('your_indus_api_key')) {
    throw new Error(
      'Missing Sarvam API key. Copy mobile/.env.example to mobile/.env and set EXPO_PUBLIC_SARVAM_API_KEY.'
    );
  }
  return {
    'Content-Type': 'application/json',
    'api-subscription-key': apiKey,
  };
}

function friendlyError(prefix: string, status: number, errText: string, statusText: string): Error {
  if (status === 401 || status === 403) {
    return new Error(
      usingProxy()
        ? `${prefix}: The server did not accept this app. Check EXPO_PUBLIC_APP_TOKEN in mobile/.env matches APP_TOKEN on the server.`
        : `${prefix}: Invalid or unauthorized API key. Check EXPO_PUBLIC_SARVAM_API_KEY in mobile/.env.`
    );
  }
  if (status === 503) {
    return new Error(`${prefix}: The AI server is not set up yet. Please try again later.`);
  }
  if (status === 429) {
    return new Error(`${prefix}: Rate limit reached. Please wait a few seconds and try again.`);
  }
  const clean = errText.replace(/\s+/g, ' ').trim().slice(0, 140);
  return new Error(`${prefix} (${status}): ${clean || statusText}`);
}

function normalizeCategory(raw: string | undefined, type: TransactionType): string {
  if (type === 'transfer') return 'Self Transfer';
  const allowed: readonly string[] = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const fallback = type === 'income' ? 'Other Income' : 'Miscellaneous';
  if (!raw) return fallback;
  const trimmed = raw.trim();
  const exact = allowed.find((c) => c.toLowerCase() === trimmed.toLowerCase());
  if (exact) return exact;
  const partial = allowed.find(
    (c) =>
      c.toLowerCase().includes(trimmed.toLowerCase()) ||
      trimmed.toLowerCase().includes(c.toLowerCase().split(' ')[0])
  );
  return partial ?? fallback;
}

/**
 * Mayura / Sarvam Translate (POST /translate)
 */
export async function translateText(
  input: string,
  targetLanguageCode: string,
  sourceLanguageCode = 'auto'
): Promise<string> {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (targetLanguageCode === 'en-IN' && sourceLanguageCode === 'en-IN') {
    return trimmed;
  }

  // mayura:v1 supports up to 1,000 characters per request
  const safeInput = trimmed.slice(0, 990);

  const data = await postSarvam<{ translated_text?: string }>('/translate', 'Sarvam Translate', {
    input: safeInput,
    source_language_code: sourceLanguageCode,
    target_language_code: targetLanguageCode,
    model: 'mayura:v1',
    mode: 'modern-colloquial',
  });
  return data.translated_text ?? safeInput;
}

/**
 * Build concise, privacy-friendly financial context from local ledger
 */
export function buildLedgerContext(state: AppState): string {
  const today = todayISO();
  const monthKey = currentMonthKey(today);
  const monthly = computeMonthlySummary(state.transactions, monthKey);
  const leaks = computeFrequentSmallTransactions(state.transactions, monthKey, 450, 2).slice(0, 4);
  const gullak = computeGullakSummary(state.goals, monthKey);
  const subs = computeSubscriptionSummary(state.subscriptions, today);
  const loans = computeLoanSummary(state.loans, today);

  const leakLines =
    leaks.length > 0
      ? leaks.map((l) => `- ${l.merchant}: ${l.count} orders totalling ${formatINR(l.total)}`).join('\n')
      : '- None detected';

  const goalLines =
    state.goals.length > 0
      ? state.goals
          .slice(0, 4)
          .map((g) => `- ${g.name} (target ${formatINR(g.targetAmount)}, status: ${g.status})`)
          .join('\n')
      : '- No active goals';

  return [
    `User: ${state.profile.name} (${state.profile.persona})`,
    `Monthly budget: ${formatINR(state.profile.monthlyBudget)}`,
    `This month (${monthKey}): Income ${formatINR(monthly.income)}, Expenses ${formatINR(
      monthly.expenses
    )} (Essential: ${formatINR(monthly.essentialExpenses)}, Discretionary: ${formatINR(
      monthly.discretionaryExpenses
    )}), Net ${formatINR(monthly.net)}`,
    `Frequent small discretionary leaks (<= Rs 450):\n${leakLines}`,
    `Digital Gullak savings: ${formatINR(gullak.totalSaved)} saved of ${formatINR(
      gullak.totalTarget
    )} (${gullak.progressPct}%).\n${goalLines}`,
    `Active subscriptions: ${subs.activeCount} (${formatINR(subs.monthlyCommit)}/mo), ${
      subs.upcoming.length
    } due within 14 days, ${subs.unused.length} unused 30+ days.`,
    `Lend & Loan: Yet to receive ${formatINR(loans.totalLentOutstanding)}, Yet to repay ${formatINR(
      loans.totalBorrowedOutstanding
    )}.`,
  ].join('\n');
}

/**
 * Sarvam 105B (POST /v1/chat/completions) — Personalized Gullak Coach
 */
export async function askGullakCoach(
  userQuestion: string,
  state: AppState,
  preferredLanguageCode = 'en-IN'
): Promise<string> {
  const langObj =
    INDIAN_LANGUAGES.find((l) => l.code === preferredLanguageCode) ?? INDIAN_LANGUAGES[0];
  const ledgerContext = buildLedgerContext(state);

  const systemPrompt = [
    'You are SpendShield Gullak Coach, a friendly, practical Indian personal finance coach.',
    'Give short, encouraging, concrete advice grounded ONLY in the user numbers provided.',
    'Use Indian Rupees (₹) and keep replies under 120 words with simple bullet points.',
    'Never shame the user for essential expenses (rent, bills, health, groceries).',
    langObj.code !== 'en-IN'
      ? `Reply naturally in ${langObj.label} (${langObj.nativeLabel}).`
      : 'Reply in clear, simple English.',
  ].join(' ');

  const data = await postSarvam<{
    choices?: { message?: { content?: string } }[];
  }>('/v1/chat/completions', 'Sarvam 105B', {
    model: 'sarvam-105b',
    temperature: 0.4,
    max_tokens: 600,
    // Thinking is off: it used the whole token budget and left the reply empty.
    reasoning_effort: null,
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `Here is my current SpendShield summary:\n${ledgerContext}\n\nQuestion: ${userQuestion}`,
      },
    ],
  });
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new Error('Empty response from Sarvam 105B.');
  }
  return reply;
}

export type PaymentMethod = 'UPI' | 'Card' | 'Cash' | 'NetBanking' | 'Auto-Pay' | 'Wallet';

const VALID_PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Card',
  'Cash',
  'NetBanking',
  'Auto-Pay',
  'Wallet',
];

function normalizePaymentMethod(raw: unknown, fallbackText: string): PaymentMethod | undefined {
  if (typeof raw === 'string') {
    const cleaned = raw.trim().toLowerCase();
    const match = VALID_PAYMENT_METHODS.find((m) => m.toLowerCase() === cleaned);
    if (match) return match;
  }
  const text = fallbackText.toLowerCase();
  if (/\b(cash|nakad|naqad|notes?|coins?)\b/.test(text)) return 'Cash';
  if (/\b(upi|gpay|google pay|phonepe|paytm|bhim)\b/.test(text)) return 'UPI';
  if (/\b(card|debit|credit|visa|mastercard|rupay)\b/.test(text)) return 'Card';
  return undefined;
}

export interface ParsedExpenseDraft {
  type: TransactionType;
  amount: number;
  merchant: string;
  category: string;
  isNecessary: boolean;
  paymentMethod?: PaymentMethod;
  note?: string;
}

/**
 * Sarvam 105B (POST /v1/chat/completions) — Natural-language & Hinglish expense parser
 * e.g. "Zomato pe 350 kharch kiye" -> { type: 'expense', amount: 350, merchant: 'Zomato', ... }
 */
export async function parseNaturalExpense(rawText: string): Promise<ParsedExpenseDraft> {
  const data = await postSarvam<{
    choices?: { message?: { content?: string } }[];
  }>('/v1/chat/completions', 'Sarvam 105B parse', {
    model: 'sarvam-105b',
    temperature: 0,
    max_tokens: 400,
    // Thinking is off: it used the whole token budget and left the reply empty.
    reasoning_effort: null,
    messages: [
      {
        role: 'system',
        content: [
          'Extract a single Indian personal finance transaction from English, Hinglish, or Indian-language text.',
          'Respond ONLY with a valid JSON object matching this schema (no markdown, no explanation):',
          '{"type":"expense"|"income"|"transfer","amount":number,"merchant":string,"category":string,"isNecessary":boolean,"paymentMethod":"UPI"|"Card"|"Cash"|"NetBanking"|"Auto-Pay"|"Wallet"|null,"note":string}',
          'Set paymentMethod only if mentioned or clearly implied (e.g. cash/nakad -> Cash, gpay/phonepe/paytm/upi -> UPI, debit/credit/card -> Card); otherwise null.',
          'Allowed expense categories: Food & Dining, Groceries, Transport, Shopping, Subscriptions, Bills & Utilities, Rent & Housing, Health, Education, Entertainment, Personal Care, Travel, Miscellaneous.',
          'Allowed income categories: Salary, Pocket Money, Freelance, Refund, Interest, Gift, Other Income.',
        ].join(' '),
      },
      { role: 'user', content: rawText.trim() },
    ],
  });
  const content = data.choices?.[0]?.message?.content ?? '';
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Could not parse structured transaction from Sarvam 105B.');
  }
  let parsed: Partial<ParsedExpenseDraft>;
  try {
    parsed = JSON.parse(jsonMatch[0]) as Partial<ParsedExpenseDraft>;
  } catch {
    throw new Error('Could not understand that entry. Try rephrasing, e.g. "Chai 25 cash".');
  }
  const amount = Math.round(Number(parsed.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('No valid rupee amount detected.');
  }

  const normalizedType: TransactionType =
    parsed.type === 'income' || parsed.type === 'transfer' ? parsed.type : 'expense';

  return {
    type: normalizedType,
    amount,
    merchant: String(parsed.merchant ?? 'Entry').trim() || 'Entry',
    category: normalizeCategory(parsed.category, normalizedType),
    isNecessary: Boolean(parsed.isNecessary),
    paymentMethod: normalizePaymentMethod(parsed.paymentMethod, rawText),
    note: parsed.note ? String(parsed.note).trim() : rawText.trim(),
  };
}

/**
 * Saaras speech-to-text (POST /speech-to-text). The language is detected automatically and
 * the transcript comes back in Roman script, e.g. "Zomato pe 350 kharch kiye".
 */
export async function transcribeAudio(uri: string): Promise<string> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    const recorded = await (await fetch(uri)).blob();
    form.append('file', new Blob([recorded], { type: 'audio/webm' }), 'speech.webm');
  } else {
    // React Native uploads a local file from this shape.
    form.append('file', { uri, name: 'speech.m4a', type: 'audio/x-m4a' } as unknown as Blob);
  }
  form.append('model', 'saaras:v4');
  form.append('mode', 'translit');
  form.append('language_code', 'unknown');

  const data = await postSarvam<{ transcript?: string }>('/speech-to-text', 'Saaras', form);
  const transcript = data.transcript?.trim();
  if (!transcript) throw new Error('Could not hear anything. Please try again.');
  return transcript;
}

/** Bulbul text-to-speech (POST /text-to-speech). Returns base64 MP3 audio. */
export async function synthesizeSpeech(text: string, languageCode: string): Promise<string> {
  // Markdown symbols would otherwise be read out loud.
  const spoken = text.replace(/[*#_`]/g, '').replace(/^\s*-\s+/gm, '').trim().slice(0, 2500);
  const data = await postSarvam<{ audios?: string[] }>('/text-to-speech', 'Bulbul', {
    text: spoken,
    language_code: languageCode,
    model: 'bulbul:v3',
    speaker: 'shubh',
    output_audio_codec: 'mp3',
    enable_preprocessing: true,
  });
  const audio = data.audios?.[0];
  if (!audio) throw new Error('Bulbul returned no audio.');
  return audio;
}
