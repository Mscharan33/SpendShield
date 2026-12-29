import { ParsedCSVRow, guessCategory } from './finance';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function pad(n: number | string) {
  return String(n).padStart(2, '0');
}

function toISO(day: number, month: number, year: number) {
  const y = year < 100 ? 2000 + year : year;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${y}-${pad(month)}-${pad(day)}`;
}

/** Finds a date such as 12-01-26, 12/01/2026, 12-Jan-26 or 12Jan26. Falls back to `fallback`. */
function findDate(text: string, fallback: string): string {
  let m = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  if (m) return toISO(Number(m[1]), Number(m[2]), Number(m[3])) ?? fallback;
  m = text.match(/\b(\d{1,2})[-\s]?([A-Za-z]{3})[a-z]*[-\s,]*(\d{2,4})\b/);
  if (m) {
    const mi = MONTHS.indexOf(m[2].toLowerCase());
    if (mi >= 0) return toISO(Number(m[1]), mi + 1, Number(m[3])) ?? fallback;
  }
  return fallback;
}

function cleanName(raw: string): string {
  let name = raw
    .replace(/\bVPA\b/gi, '')
    .replace(/@[\w.-]+/g, '')
    .replace(/\(.*?\)/g, '')
    .replace(/[^\w&.'\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Bank texts shout in capitals (or give lowercase UPI handles); show names the way people write them.
  if (name === name.toUpperCase() || name === name.toLowerCase()) {
    name = name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return name.slice(0, 40);
}

function findMerchant(text: string, type: 'expense' | 'income'): string {
  const patterns =
    type === 'expense'
      ? [
          /\bto\s+(?:VPA\s+)?([\w.-]+@[\w.-]+)/i,
          /(?:paid|sent|transferred|trf|transfer|debited|txn)\s+(?:to|towards)\s+(.+?)(?:\s+(?:on|via|ref|upi|from|using|at|txn|bal|avl|available|not)\b|[.;]|$)/i,
          /\bto\s+([A-Za-z][A-Za-z0-9 &.'-]{1,40}?)(?:\s+(?:on|via|ref|upi|from|using|at|txn|bal|avl|available|not)\b|[.;]|$)/i,
          /(?:\bat|towards)\s+(.+?)(?:\s+(?:on|via|ref|upi|from|using|txn|bal|avl|available)\b|[.;]|$)/i,
          /UPI\/(?:P2[AM]|DR|\d+)\/\d+\/([^/\s]+)/i,
          /Info:\s*(?:UPI\/)?([^/\n]+?)(?:\/|\.|$)/i,
        ]
      : [
          /(?:received|credited)?.*?\bfrom\s+(.+?)(?:\s+(?:on|via|ref|upi|to|using|txn|bal|avl|available)\b|[.;]|$)/i,
          /Info:\s*(?:UPI\/)?([^/\n]+?)(?:\/|\.|$)/i,
        ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const name = cleanName(m[1]);
      if (name.length >= 2 && !/^(a\/c|account|ac|xx)/i.test(name)) return name;
    }
  }
  return type === 'income' ? 'Bank credit' : 'Bank debit';
}

/** Splits pasted text into single messages: blank lines, or one message per line when each line has an amount. */
function splitMessages(text: string): string[] {
  const blocks = text
    .split(/\r?\n\s*\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const withAmount = lines.filter((l) => /(?:rs\.?|inr|₹)\s*[\d,]+/i.test(l));
    out.push(...(withAmount.length > 1 ? withAmount : [lines.join(' ')]));
  }
  return out;
}

/**
 * Reads pasted bank SMS or UPI alert text and turns each real debit or credit into a row.
 * Everything happens on the phone; nothing is sent anywhere. OTPs and balance-only texts are skipped.
 */
export function parseBankMessages(text: string, today: string): ParsedCSVRow[] {
  const rows: ParsedCSVRow[] = [];
  for (const msg of splitMessages(text)) {
    if (/\botp\b|one.time password|do not share/i.test(msg)) continue;
    // The transaction amount is the first one that is not a balance ("Avl bal Rs 5,000").
    let amountText: string | null = null;
    for (const m of msg.matchAll(/(?:rs\.?|inr|₹)[:\s]*([\d,]+(?:\.\d{1,2})?)/gi)) {
      const before = msg.slice(Math.max(0, (m.index ?? 0) - 16), m.index ?? 0);
      if (/bal|avl|available|limit/i.test(before)) continue;
      amountText = m[1];
      break;
    }
    if (!amountText) continue;
    const amount = Math.round(Number(amountText.replace(/,/g, '')));
    if (!amount || amount <= 0) continue;

    const debitAt = msg.search(
      /debited|\bdebit\b|\bdr\b|spent|paid|\bsent\b|transferred|\btrf\b|\btransfer\b|deducted|withdrawn|purchase|payment of|txn of/i
    );
    const creditAt = msg.search(/credited|\bcredit\b|\bcr\b|received|recd|rec'd|deposited|refund/i);
    if (debitAt < 0 && creditAt < 0) continue;
    const type: 'expense' | 'income' =
      debitAt >= 0 && (creditAt < 0 || debitAt < creditAt) ? 'expense' : 'income';

    const merchant = findMerchant(msg, type);
    const category =
      type === 'income'
        ? /salary|payroll/i.test(msg)
          ? 'Salary'
          : 'Other Income'
        : guessCategory(merchant).replace('Salary', 'Miscellaneous');
    rows.push({ date: findDate(msg, today), merchant, amount, type, category, raw: msg });
  }
  return rows;
}

export const SAMPLE_BANK_MESSAGES = `Rs.245.00 debited from A/c XX1234 on 27-12-26 to VPA blinkit@icici (UPI Ref 6123456789). Not you? Call 1800.

HDFC Bank: Rs 1,499.00 spent on Card XX4321 at AMAZON on 26-Dec-26. Avl bal Rs 41,200.

INR 52,000.00 credited to A/c XX1234 on 25/12/2026. Info: SALARY INFOSYS.

Dear customer, you have received Rs.500 from RAHUL VERMA via UPI on 24-12-26.

Your OTP is 482913. Do not share it with anyone.`;
