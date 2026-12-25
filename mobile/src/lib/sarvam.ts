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

export function isSarvamConfigured(): boolean {
  const key = getSarvamApiKey();
  return key.length > 0 && !key.includes('your_indus_api_key');
}

function getHeaders(): Record<string, string> {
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

  const res = await fetch(`${SARVAM_BASE_URL}/translate`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      input: safeInput,
      source_language_code: sourceLanguageCode,
      target_language_code: targetLanguageCode,
      model: 'mayura:v1',
      mode: 'modern-colloquial',
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Sarvam Translate error (${res.status}): ${errText || res.statusText}`);
  }

  const data = (await res.json()) as { translated_text?: string };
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
 * Sarvam 105B (POST /v2/chat/completions) — Personalized Gullak Coach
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

  const res = await fetch(`${SARVAM_BASE_URL}/v2/chat/completions`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      model: 'sarvam-105b',
      temperature: 0.4,
      max_tokens: 350,
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Here is my current SpendShield summary:\n${ledgerContext}\n\nQuestion: ${userQuestion}`,
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Sarvam 105B error (${res.status}): ${errText || res.statusText}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new Error('Empty response from Sarvam 105B.');
  }
  return reply;
}

export interface ParsedExpenseDraft {
  type: TransactionType;
  amount: number;
  merchant: string;
  category: string;
  isNecessary: boolean;
  note?: string;
}

/**
 * Sarvam 105B (POST /v2/chat/completions) — Natural-language & Hinglish expense parser
 * e.g. "Zomato pe 350 kharch kiye" -> { type: 'expense', amount: 350, merchant: 'Zomato', ... }
 */
export async function parseNaturalExpense(rawText: string): Promise<ParsedExpenseDraft> {
  const res = await fetch(`${SARVAM_BASE_URL}/v2/chat/completions`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({
      model: 'sarvam-105b',
      temperature: 0,
      max_tokens: 220,
      messages: [
        {
          role: 'system',
          content: [
            'Extract a single Indian personal finance transaction from English, Hinglish, or Indian-language text.',
            'Respond ONLY with a valid JSON object matching this schema (no markdown, no explanation):',
            '{"type":"expense"|"income"|"transfer","amount":number,"merchant":string,"category":string,"isNecessary":boolean,"note":string}',
            'Allowed expense categories: Food & Dining, Groceries, Transport, Shopping, Subscriptions, Bills & Utilities, Rent & Housing, Health, Education, Entertainment, Personal Care, Travel, Miscellaneous.',
            'Allowed income categories: Salary, Pocket Money, Freelance, Refund, Interest, Gift, Other Income.',
          ].join(' '),
        },
        { role: 'user', content: rawText.trim() },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Sarvam 105B parse error (${res.status}): ${errText || res.statusText}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content ?? '';
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Could not parse structured transaction from Sarvam 105B.');
  }
  const parsed = JSON.parse(jsonMatch[0]) as Partial<ParsedExpenseDraft>;
  const amount = Math.round(Number(parsed.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('No valid rupee amount detected.');
  }

  return {
    type: parsed.type === 'income' || parsed.type === 'transfer' ? parsed.type : 'expense',
    amount,
    merchant: String(parsed.merchant ?? 'Entry').trim() || 'Entry',
    category: String(parsed.category ?? 'Miscellaneous').trim() || 'Miscellaneous',
    isNecessary: Boolean(parsed.isNecessary),
    note: parsed.note ? String(parsed.note).trim() : rawText.trim(),
  };
}
