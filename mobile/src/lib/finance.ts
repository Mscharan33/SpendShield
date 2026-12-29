import {
  Account,
  AppState,
  ComputedLoanStatus,
  ExpenseCategory,
  LoanRecord,
  SavingsGoal,
  Subscription,
  Transaction,
} from '../types';
import { addDaysISO, currentMonthKey, daysBetween, previousMonthKey, todayISO } from './format';
import { isValidISODate } from './validate';

/**
 * Deterministic account balance computation.
 * Transfers debit the source account and credit the destination account
 * without ever inflating income or expense totals.
 */
export function computeAccountBalance(account: Account, transactions: Transaction[]): number {
  let balance = account.openingBalance;
  for (const tx of transactions) {
    if (tx.type === 'income' && tx.accountId === account.id) {
      balance += tx.amount;
    } else if (tx.type === 'expense' && tx.accountId === account.id) {
      balance -= tx.amount;
    } else if (tx.type === 'transfer') {
      if (tx.accountId === account.id) balance -= tx.amount;
      if (tx.toAccountId === account.id) balance += tx.amount;
    }
  }
  return balance;
}

export function computeTotalBalance(accounts: Account[], transactions: Transaction[]): number {
  return accounts.reduce((sum, acc) => sum + computeAccountBalance(acc, transactions), 0);
}

export function computeMonthlySummary(transactions: Transaction[], monthKey: string = currentMonthKey()) {
  let income = 0;
  let expenses = 0;
  let essentialExpenses = 0;
  let discretionaryExpenses = 0;
  let transferVolume = 0;
  let expenseCount = 0;

  for (const tx of transactions) {
    if (!tx.date.startsWith(monthKey)) continue;
    if (tx.type === 'income') {
      income += tx.amount;
    } else if (tx.type === 'expense') {
      expenses += tx.amount;
      expenseCount += 1;
      if (tx.isNecessary) {
        essentialExpenses += tx.amount;
      } else {
        discretionaryExpenses += tx.amount;
      }
    } else if (tx.type === 'transfer') {
      transferVolume += tx.amount;
    }
  }

  return {
    income,
    expenses,
    net: income - expenses,
    essentialExpenses,
    discretionaryExpenses,
    transferVolume,
    expenseCount,
    avgTransaction: expenseCount > 0 ? Math.round(expenses / expenseCount) : 0,
  };
}

export function computeSpendingWindows(transactions: Transaction[], referenceDate: string = todayISO()) {
  const weekStart = addDaysISO(referenceDate, -6);
  const monthKey = currentMonthKey(referenceDate);

  let daily = 0;
  let weekly = 0;
  let monthly = 0;

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (tx.date === referenceDate) daily += tx.amount;
    if (tx.date >= weekStart && tx.date <= referenceDate) weekly += tx.amount;
    if (tx.date.startsWith(monthKey)) monthly += tx.amount;
  }

  return { daily, weekly, monthly };
}

export interface CategoryBreakdownItem {
  category: string;
  amount: number;
  count: number;
  share: number;
  essential: number;
  discretionary: number;
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  monthKey?: string
): CategoryBreakdownItem[] {
  const map = new Map<string, { amount: number; count: number; essential: number; discretionary: number }>();
  let total = 0;

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (monthKey && !tx.date.startsWith(monthKey)) continue;
    const prev = map.get(tx.category) ?? { amount: 0, count: 0, essential: 0, discretionary: 0 };
    prev.amount += tx.amount;
    prev.count += 1;
    if (tx.isNecessary) prev.essential += tx.amount;
    else prev.discretionary += tx.amount;
    map.set(tx.category, prev);
    total += tx.amount;
  }

  return Array.from(map.entries())
    .map(([category, v]) => ({
      category,
      ...v,
      share: total > 0 ? Math.round((v.amount / total) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface MerchantSummary {
  merchant: string;
  amount: number;
  prevAmount: number;
  count: number;
  avgAmount: number;
  category: string;
  lastDate: string;
  isEssentialMajority: boolean;
  deltaPercent: number | null;
}

export function computeMerchantSummaries(
  transactions: Transaction[],
  monthKey: string = currentMonthKey()
): MerchantSummary[] {
  const prevKey = previousMonthKey(monthKey);
  const currentMap = new Map<
    string,
    { amount: number; count: number; category: string; lastDate: string; essentialCount: number }
  >();
  const prevMap = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (tx.date.startsWith(monthKey)) {
      const entry = currentMap.get(tx.merchant) ?? {
        amount: 0,
        count: 0,
        category: tx.category,
        lastDate: tx.date,
        essentialCount: 0,
      };
      entry.amount += tx.amount;
      entry.count += 1;
      if (tx.isNecessary) entry.essentialCount += 1;
      if (tx.date > entry.lastDate) entry.lastDate = tx.date;
      currentMap.set(tx.merchant, entry);
    } else if (tx.date.startsWith(prevKey)) {
      prevMap.set(tx.merchant, (prevMap.get(tx.merchant) ?? 0) + tx.amount);
    }
  }

  return Array.from(currentMap.entries())
    .map(([merchant, v]) => {
      const prevAmount = prevMap.get(merchant) ?? 0;
      const deltaPercent =
        prevAmount > 0 ? Math.round(((v.amount - prevAmount) / prevAmount) * 100) : null;
      return {
        merchant,
        amount: v.amount,
        prevAmount,
        count: v.count,
        avgAmount: Math.round(v.amount / v.count),
        category: v.category,
        lastDate: v.lastDate,
        isEssentialMajority: v.essentialCount > v.count / 2,
        deltaPercent,
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

export function computeDailySeries(transactions: Transaction[], days = 7, endDate: string = todayISO()) {
  const result: { date: string; label: string; amount: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = addDaysISO(endDate, -i);
    const [y, m, day] = d.split('-').map(Number);
    const dt = new Date(y, m - 1, day);
    const label = dt.toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 3);
    const amount = transactions
      .filter((tx) => tx.type === 'expense' && tx.date === d)
      .reduce((s, tx) => s + tx.amount, 0);
    result.push({ date: d, label, amount });
  }
  return result;
}

export function computeMonthlyTrend(transactions: Transaction[], months = 4, refMonth: string = currentMonthKey()) {
  const keys: string[] = [];
  let cursor = refMonth;
  for (let i = 0; i < months; i++) {
    keys.unshift(cursor);
    cursor = previousMonthKey(cursor);
  }
  return keys.map((key) => {
    const [y, m] = key.split('-').map(Number);
    const label = new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short' });
    const summary = computeMonthlySummary(transactions, key);
    return {
      monthKey: key,
      label,
      income: summary.income,
      expenses: summary.expenses,
      saved: Math.max(0, summary.income - summary.expenses),
    };
  });
}

export interface SmallLeakGroup {
  merchant: string;
  count: number;
  total: number;
  avg: number;
  category: string;
}

export function computeFrequentSmallTransactions(
  transactions: Transaction[],
  monthKey: string = currentMonthKey(),
  maxAmount = 450,
  minCount = 2
): SmallLeakGroup[] {
  const map = new Map<string, { count: number; total: number; category: string }>();
  for (const tx of transactions) {
    if (tx.type !== 'expense' || !tx.date.startsWith(monthKey)) continue;
    if (tx.isNecessary || tx.amount > maxAmount) continue;
    const cur = map.get(tx.merchant) ?? { count: 0, total: 0, category: tx.category };
    cur.count += 1;
    cur.total += tx.amount;
    map.set(tx.merchant, cur);
  }
  return Array.from(map.entries())
    .filter(([, v]) => v.count >= minCount)
    .map(([merchant, v]) => ({
      merchant,
      count: v.count,
      total: v.total,
      avg: Math.round(v.total / v.count),
      category: v.category,
    }))
    .sort((a, b) => b.total - a.total);
}

export function computeBudgetAlerts(state: AppState, monthKey: string = currentMonthKey()) {
  const breakdown = computeCategoryBreakdown(state.transactions, monthKey);
  const spendByCat = new Map(breakdown.map((b) => [b.category, b.amount]));
  return state.budgets
    .map((b) => {
      const spent = spendByCat.get(b.category) ?? 0;
      const pct = b.limit > 0 ? Math.round((spent / b.limit) * 100) : 0;
      return {
        category: b.category as ExpenseCategory,
        limit: b.limit,
        spent,
        pct,
        status: pct >= 100 ? 'exceeded' : pct >= 80 ? 'warning' : 'ok',
      };
    })
    .filter((x) => x.limit > 0)
    .sort((a, b) => b.pct - a.pct);
}

export function computeUnusualIncreases(transactions: Transaction[], monthKey: string = currentMonthKey()) {
  const prevKey = previousMonthKey(monthKey);
  const cur = computeCategoryBreakdown(transactions, monthKey);
  const prevMap = new Map(computeCategoryBreakdown(transactions, prevKey).map((x) => [x.category, x.amount]));
  return cur
    .filter((item) => item.discretionary > 0)
    .map((item) => {
      const prev = prevMap.get(item.category) ?? 0;
      const diff = item.amount - prev;
      const pct = prev > 0 ? Math.round((diff / prev) * 100) : null;
      return { ...item, prev, diff, pct };
    })
    .filter((x) => x.pct !== null && x.pct >= 20 && x.diff >= 400)
    .sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0));
}

// ---------- GULLAK CALCULATIONS ----------
export function computeGoalSaved(goal: SavingsGoal): number {
  return goal.contributions.reduce((sum, c) => sum + c.amount, 0);
}

export function computeGullakSummary(goals: SavingsGoal[], monthKey: string = currentMonthKey()) {
  let totalSaved = 0;
  let totalTarget = 0;
  let monthlyContributions = 0;
  let activeCount = 0;
  let completedCount = 0;

  for (const goal of goals) {
    const saved = computeGoalSaved(goal);
    totalSaved += saved;
    // Paused goals count on both sides so progress and totals stay consistent.
    totalTarget += goal.targetAmount;
    if (goal.status === 'active') activeCount += 1;
    if (goal.status === 'completed') completedCount += 1;
    for (const c of goal.contributions) {
      if (c.date.startsWith(monthKey)) monthlyContributions += c.amount;
    }
  }

  return {
    totalSaved,
    totalTarget,
    remaining: Math.max(0, totalTarget - totalSaved),
    progressPct: totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0,
    monthlyContributions,
    activeCount,
    completedCount,
  };
}

// ---------- SUBSCRIPTION CALCULATIONS ----------
export function monthlyEquivalent(sub: Subscription): number {
  if (sub.frequency === 'weekly') return Math.round((sub.amount * 52) / 12);
  if (sub.frequency === 'monthly') return sub.amount;
  if (sub.frequency === 'quarterly') return Math.round(sub.amount / 3);
  return Math.round(sub.amount / 12);
}

export function isSubscriptionUnused(sub: Subscription, refDate: string = todayISO()): boolean {
  if (sub.status !== 'active' || !sub.lastUsedDate) return false;
  return daysBetween(sub.lastUsedDate, refDate) >= 30;
}

export function computeSubscriptionSummary(subscriptions: Subscription[], refDate: string = todayISO()) {
  const active = subscriptions.filter((s) => s.status === 'active');
  const monthlyCommit = active.reduce((sum, s) => sum + monthlyEquivalent(s), 0);
  const upcoming = active
    .filter((s) => {
      // Past dates stay in the list: only manual payments can be past, and a missed one must show.
      return daysBetween(refDate, s.nextPaymentDate) <= 14;
    })
    .sort((a, b) => a.nextPaymentDate.localeCompare(b.nextPaymentDate));
  const overdue = upcoming.filter((s) => s.nextPaymentDate < refDate);
  const unused = active.filter((s) => isSubscriptionUnused(s, refDate));
  const cancellationTracking = subscriptions.filter(
    (s) => s.status === 'cancellation_requested' || s.status === 'cancelled'
  );
  const autoPayCount = active.filter((s) => s.isAutoPay).length;

  return {
    activeCount: active.length,
    monthlyCommit,
    yearlyCommit: monthlyCommit * 12,
    upcoming,
    overdue,
    unused,
    cancellationTracking,
    autoPayCount,
  };
}

function addMonthsISO(isoDate: string, months: number, day: number): string {
  const [y, m] = isoDate.split('-').map(Number);
  const lastDay = new Date(y, m - 1 + months + 1, 0).getDate();
  const dt = new Date(y, m - 1 + months, Math.min(day, lastDay));
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

/** The date of the payment after the one that was just paid. */
export function advanceSubscriptionDate(sub: Subscription): Subscription {
  const months = { monthly: 1, quarterly: 3, yearly: 12 } as const;
  const billingDay = sub.billingDay ?? Number(sub.nextPaymentDate.slice(8));
  const next =
    sub.frequency === 'weekly'
      ? addDaysISO(sub.nextPaymentDate, 7)
      : addMonthsISO(sub.nextPaymentDate, months[sub.frequency], billingDay);
  return { ...sub, nextPaymentDate: next, billingDay };
}

/**
 * Moves a past renewal date of an active auto-pay subscription to its next occurrence.
 * Manual payments keep their date, so a missed one is not hidden.
 */
export function rollForwardSubscriptions(
  subscriptions: Subscription[],
  refDate: string = todayISO()
): Subscription[] {
  const months = { monthly: 1, quarterly: 3, yearly: 12 } as const;
  return subscriptions.map((sub) => {
    if (sub.status !== 'active' || !sub.isAutoPay || !(sub.nextPaymentDate < refDate)) return sub;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(sub.nextPaymentDate)) return sub;
    let next = sub.nextPaymentDate;
    // The billing day is remembered, so a 31st does not stick at the 28th after February.
    const billingDay = sub.billingDay ?? Number(sub.nextPaymentDate.slice(8));
    for (let i = 1; next < refDate && i <= 2000; i++) {
      next =
        sub.frequency === 'weekly'
          ? addDaysISO(sub.nextPaymentDate, i * 7)
          : addMonthsISO(sub.nextPaymentDate, i * months[sub.frequency], billingDay);
    }
    return { ...sub, nextPaymentDate: next, billingDay };
  });
}

/** Consecutive days with at least one logged transaction, ending today or yesterday. */
export function computeLoggingStreak(
  transactions: Transaction[],
  refDate: string = todayISO()
): number {
  const days = new Set(transactions.map((t) => t.date));
  let cursor = days.has(refDate) ? refDate : addDaysISO(refDate, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

// ---------- LEND & LOAN CALCULATIONS ----------
export function computeLoanRepaid(loan: LoanRecord): number {
  return loan.repayments.reduce((sum, r) => sum + r.amount, 0);
}

export function computeLoanOutstanding(loan: LoanRecord): number {
  return Math.max(0, loan.amount - computeLoanRepaid(loan));
}

export function computeLoanStatus(loan: LoanRecord, refDate: string = todayISO()): ComputedLoanStatus {
  const repaid = computeLoanRepaid(loan);
  const outstanding = Math.max(0, loan.amount - repaid);
  if (outstanding <= 0) return 'fully_paid';
  if (loan.expectedRepaymentDate && loan.expectedRepaymentDate < refDate) return 'overdue';
  if (repaid > 0) return 'partially_paid';
  return 'pending';
}

export function computeLoanSummary(loans: LoanRecord[], refDate: string = todayISO()) {
  let totalLentOutstanding = 0;
  let totalBorrowedOutstanding = 0;
  let overdueLentCount = 0;
  let overdueBorrowedCount = 0;
  let lentPeopleCount = 0;
  let borrowedPeopleCount = 0;

  const lentPeople = new Set<string>();
  const borrowedPeople = new Set<string>();

  for (const loan of loans) {
    const out = computeLoanOutstanding(loan);
    const status = computeLoanStatus(loan, refDate);
    if (loan.direction === 'lent') {
      totalLentOutstanding += out;
      if (out > 0) lentPeople.add(loan.personName.toLowerCase());
      if (status === 'overdue') overdueLentCount += 1;
    } else {
      totalBorrowedOutstanding += out;
      if (out > 0) borrowedPeople.add(loan.personName.toLowerCase());
      if (status === 'overdue') overdueBorrowedCount += 1;
    }
  }

  lentPeopleCount = lentPeople.size;
  borrowedPeopleCount = borrowedPeople.size;

  return {
    totalLentOutstanding,
    totalBorrowedOutstanding,
    netPosition: totalLentOutstanding - totalBorrowedOutstanding,
    overdueLentCount,
    overdueBorrowedCount,
    lentPeopleCount,
    borrowedPeopleCount,
  };
}

// ---------- CONTEXTUAL HOME INSIGHT ----------
export interface ContextualInsight {
  title: string;
  body: string;
  ctaLabel: string;
  targetTab: 'leaks' | 'gullak' | 'alerts' | 'lend';
  tone: 'primary' | 'gold' | 'sage';
}

export function generateContextualInsight(state: AppState): ContextualInsight {
  const refDate = todayISO();
  const monthKey = currentMonthKey(refDate);
  const smallLeaks = computeFrequentSmallTransactions(state.transactions, monthKey, 450, 2);
  const subSummary = computeSubscriptionSummary(state.subscriptions, refDate);
  const loanSummary = computeLoanSummary(state.loans, refDate);
  const gullak = computeGullakSummary(state.goals, monthKey);

  if (smallLeaks.length > 0) {
    const top = smallLeaks[0];
    const savePotential = Math.round(top.total * 0.4);
    return {
      title: `${top.count} small orders on ${top.merchant} this month`,
      body: `These discretionary orders totalled ₹${top.total.toLocaleString(
        'en-IN'
      )}. Cutting even 40% adds about ₹${savePotential.toLocaleString('en-IN')} straight to your Gullak.`,
      ctaLabel: 'Inspect leaks',
      targetTab: 'leaks',
      tone: 'primary',
    };
  }

  if (subSummary.unused.length > 0) {
    const sub = subSummary.unused[0];
    return {
      title: `${sub.name} looks unused for 30+ days`,
      body: `Review this recurring ₹${sub.amount.toLocaleString(
        'en-IN'
      )} payment before its next renewal date to prevent silent leaks.`,
      ctaLabel: 'Review alerts',
      targetTab: 'alerts',
      tone: 'gold',
    };
  }

  if (loanSummary.overdueLentCount > 0) {
    return {
      title: `${loanSummary.overdueLentCount} lent record is past due`,
      body: `You have ₹${loanSummary.totalLentOutstanding.toLocaleString(
        'en-IN'
      )} awaiting repayment. Send a polite reminder from your ledger.`,
      ctaLabel: 'Open ledger',
      targetTab: 'lend',
      tone: 'gold',
    };
  }

  if (gullak.activeCount > 0) {
    return {
      title: `${gullak.progressPct}% toward your active Gullak goals`,
      body: `Every small rupee counts. Add today's spare change to stay ahead on your monthly saving rhythm.`,
      ctaLabel: 'Open Gullak',
      targetTab: 'gullak',
      tone: 'sage',
    };
  }

  return {
    title: 'Start logging daily expenses',
    body: 'Track cash, UPI and card spends for a week to unlock leak detection and personalized saving tips.',
    ctaLabel: 'View analytics',
    targetTab: 'leaks',
    tone: 'sage',
  };
}

// ---------- CSV BANK STATEMENT IMPORT ----------
export interface ParsedCSVRow {
  date: string;
  merchant: string;
  amount: number;
  type: 'expense' | 'income';
  category: string;
  raw: string;
}

export function guessCategory(merchant: string): string {
  const m = merchant.toLowerCase();
  // Order matters: a specific match must win over a broader one ("Amazon Prime" is a subscription, not Shopping).
  // Short words start at a word boundary so "Current Account" is not rent and "Coca-Cola" is not Ola.
  if (/netflix|spotify|youtube|\bprime\b|hotstar|jiohotstar|icloud|google one/.test(m)) {
    return 'Subscriptions';
  }
  if (/zomato|swiggy|\bcafe|\bchai|starbucks|burger|pizza|biryani|restaurant|\bkfc|mcdonald/.test(m)) {
    return 'Food & Dining';
  }
  if (/blinkit|zepto|instamart|bigbasket|dmart|grocery|supermarket|\bfresh\b/.test(m)) {
    return 'Groceries';
  }
  if (/\buber|\bola(?:cabs)?\b|rapido|\bmetro|irctc|redbus|petrol|\bfuel|hpcl|bpcl|fastag/.test(m)) {
    return 'Transport';
  }
  if (/amazon|flipkart|myntra|ajio|nykaa|croma|decathlon/.test(m)) {
    return 'Shopping';
  }
  if (/airtel|\bjio\b|bescom|electricity|broadband|wifi|\bgas\b|\bbill|recharge/.test(m)) {
    return 'Bills & Utilities';
  }
  if (/\brent|nobroker|maintenance|society/.test(m)) {
    return 'Rent & Housing';
  }
  if (/pharmacy|apollo|1mg|hospital|clinic|doctor|\bhealth/.test(m)) {
    return 'Health';
  }
  if (/salary|payroll|neft.*sal|stipend/.test(m)) {
    return 'Salary';
  }
  return 'Miscellaneous';
}

export function isHeaderLine(line: string): boolean {
  return /date/i.test(line.split(',')[0]) && /amount|debit|description/i.test(line);
}

export function parseBankStatementCSV(csvText: string): ParsedCSVRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const rows: ParsedCSVRow[] = [];

  for (const line of lines) {
    const parts = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map((p) => p.replace(/^"|"$/g, '').trim());
    if (parts.length < 3) continue;
    if (isHeaderLine(line)) continue;

    // Normalize date: accept YYYY-MM-DD or DD/MM/YYYY or DD-MM-YYYY
    let dateStr = parts[0];
    if (/^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(dateStr)) {
      const [d, m, y] = dateStr.split(/[/-]/);
      dateStr = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
    if (!isValidISODate(dateStr)) continue;

    const merchant = parts[1] || 'Bank Entry';
    const rawAmt = parts[2].replace(/[₹,\s]/g, '');
    const numeric = Number(rawAmt);
    if (!Number.isFinite(numeric) || numeric === 0) continue;

    const hint = (parts[3] || '').toLowerCase();
    const isIncome =
      hint === 'cr' || hint === 'credit' || hint === 'income' || (numeric > 0 && /salary|refund|interest/.test(merchant.toLowerCase()));
    const amount = Math.abs(numeric);
    const type: 'expense' | 'income' = isIncome ? 'income' : 'expense';
    const category = type === 'income' ? (merchant.toLowerCase().includes('salary') ? 'Salary' : 'Other Income') : guessCategory(merchant).replace('Salary', 'Miscellaneous');

    rows.push({ date: dateStr, merchant, amount, type, category, raw: line });
  }

  return rows;
}
