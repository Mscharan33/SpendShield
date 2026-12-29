/**
 * A small on-phone reader for simple entries such as "Zomato pe 350 kharch kiye" or "Salary 45k received".
 * It is only the fallback for when the AI cannot be reached, so the app still works with no network.
 * Kept free of other imports so it can be tested on its own.
 */
export interface OfflineDraft {
  type: 'expense' | 'income';
  amount: number;
  merchant: string;
  category: string;
  isNecessary: boolean;
  paymentMethod?: 'UPI' | 'Card' | 'Cash';
}

const INCOME_WORDS = /\b(salary|received|credited|credit|mila|mile|aaya|aayi|refund|income|stipend|interest|bonus)\b/i;
const FILLER =
  /\b(pe|par|ko|ka|ki|ke|kharch|kharcha|kiye|kiya|diye|diya|spent|spend|paid|pay|on|for|at|to|from|received|credited|mila|aaya|rs|inr|rupees?|rupaye|cash|upi|gpay|phonepe|paytm|card|via|using|by|the|a|an|of|and)\b/gi;

export function parseExpenseOffline(
  raw: string,
  guessCategory: (merchant: string) => string
): OfflineDraft | null {
  const text = raw.trim();
  const m = text.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakh|lac|l)?\b/i);
  if (!m) return null;
  let amount = Number(m[1].replace(/,/g, ''));
  const unit = (m[2] ?? '').toLowerCase();
  if (unit === 'k' || unit === 'thousand') amount *= 1000;
  else if (unit === 'lakh' || unit === 'lac' || unit === 'l') amount *= 100000;
  amount = Math.round(amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const isIncome = INCOME_WORDS.test(text);
  const withoutAmount = text.replace(m[0], ' ');
  let merchant = withoutAmount
    .replace(FILLER, ' ')
    .replace(/[₹.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (isIncome && /salary/i.test(text)) merchant = 'Salary';
  if (!merchant) merchant = isIncome ? 'Income' : 'Entry';
  merchant = merchant.replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 40);

  let paymentMethod: OfflineDraft['paymentMethod'];
  if (/\b(cash|nakad|naqad)\b/i.test(text)) paymentMethod = 'Cash';
  else if (/\b(upi|gpay|google pay|phonepe|paytm|bhim)\b/i.test(text)) paymentMethod = 'UPI';
  else if (/\b(card|debit|credit card|visa|mastercard|rupay)\b/i.test(text)) paymentMethod = 'Card';

  const type = isIncome ? 'income' : 'expense';
  let category: string;
  if (isIncome) {
    category = /salary|stipend/i.test(text) ? 'Salary' : /refund/i.test(text) ? 'Refund' : /interest/i.test(text) ? 'Interest' : 'Other Income';
  } else {
    category = guessCategory(merchant);
    if (category === 'Salary') category = 'Miscellaneous';
  }
  return { type, amount, merchant, category, isNecessary: false, paymentMethod };
}
