// 365-Day Smart Savings Challenge: all the rules and money maths live here, as plain
// functions with no UI and no clock of their own. Everything is whole rupees.
//
// How the money is counted (so no rupee is ever counted twice):
//   1. Every confirmed deposit goes into one pot.
//   2. Days that have started ("due") are paid from the pot in order, day 1 first.
//   3. What is left is the Future Savings Fund.
//   4. The fund pre-funds the year-end days (day 305 onward, Nov and Dec when the
//      challenge starts on 1 January), earliest unpaid day first.
//   5. If that is all covered, any extra carries on to the earliest remaining future days.
import type { ChallengeDeposit, SavingsChallenge } from '../types';

export const CHALLENGE_DAYS = 365;
/** 1 + 2 + ... + 365 */
export const CHALLENGE_TARGET = (CHALLENGE_DAYS * (CHALLENGE_DAYS + 1)) / 2;
/** First day of the year-end block that the fund pays for first. */
export const YEAR_END_FIRST_DAY = 305;

export type DayStatus = 'completed' | 'prefunded' | 'pending';

export interface DayRow {
  day: number;
  date: string;
  required: number;
  /** Money confirmed for this day. */
  actual: number;
  /** True when the user confirmed a deposit for this exact day. */
  confirmed: boolean;
  status: DayStatus;
  /** Part-paid amount on a day that is not fully covered yet. */
  partial: number;
  due: boolean;
  /** Due, not covered, and the day itself has passed. */
  overdue: boolean;
  monthKey: string;
}

export interface MonthSummary {
  key: string; // YYYY-MM
  label: string; // Jan
  year: number;
  days: DayRow[];
  required: number;
  /** Required for the days that have started. */
  requiredToDate: number;
  actual: number;
  /** actual minus requiredToDate; only meaningful once the month has started. */
  extra: number;
  started: boolean;
  fullyCovered: boolean;
}

export interface FundWindow {
  key: string;
  label: string;
  target: number;
  funded: number;
  pct: number;
}

export interface ChallengeSchedule {
  asOf: string;
  rows: DayRow[];
  months: MonthSummary[];
  windows: FundWindow[];
  target: number;
  deposited: number;
  remaining: number;
  /** 0 before the start, 1-365 during, 365 after. */
  currentDay: number;
  notStarted: boolean;
  finished: boolean;
  completedDays: number;
  prefundedDays: number;
  pendingDays: number;
  overdueDays: number;
  requiredToDate: number;
  /** deposited minus requiredToDate. Negative means behind. */
  aheadBy: number;
  /** Money left after every started day is paid: the Future Savings Fund. */
  fund: number;
  /** Part of the fund already placed on future days. */
  fundAllocated: number;
  fundUnallocated: number;
  windowTarget: number;
  windowFunded: number;
  windowRemaining: number;
  /** Cumulative deposits at the end of each month, for the growth chart. */
  growth: { label: string; saved: number }[];
}

// ---------- dates ----------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function toUTC(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function isISO(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function addDays(iso: string, n: number): string {
  const dt = new Date(toUTC(iso) + n * 86400000);
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function daysApart(from: string, to: string): number {
  return Math.round((toUTC(to) - toUTC(from)) / 86400000);
}

export function monthLabel(key: string, long = false): string {
  const m = Number(key.slice(5, 7)) - 1;
  return (long ? MONTHS_LONG : MONTHS)[m] ?? key;
}

export function dayDate(startDate: string, day: number): string {
  return addDays(startDate, day - 1);
}

/** The challenge day a date falls on, or null when outside days 1-365. */
export function dayIndexForDate(startDate: string, date: string): number | null {
  const idx = daysApart(startDate, date) + 1;
  return idx >= 1 && idx <= CHALLENGE_DAYS ? idx : null;
}

/** 1 + 2 + ... + n */
export function cumulativeRequirement(n: number): number {
  const k = Math.max(0, Math.min(CHALLENGE_DAYS, Math.floor(n)));
  return (k * (k + 1)) / 2;
}

/** The date that counts as "today" for the challenge; frozen while paused. */
export function effectiveToday(ch: SavingsChallenge, today: string): string {
  if (ch.status === 'paused' && ch.pausedOn && ch.pausedOn < today) return ch.pausedOn;
  return today;
}

export function defaultStartDate(today: string): string {
  // A fresh start on 1 January is the natural choice for a calendar-year challenge.
  if (today.slice(5) === '01-01') return today;
  const year = Number(today.slice(0, 4)) + 1;
  return `${year}-01-01`;
}

export function depositTotal(deposits: ChallengeDeposit[]): number {
  return deposits.reduce((s, d) => s + d.amount, 0);
}

// ---------- schedule ----------

export function buildSchedule(ch: SavingsChallenge, today: string): ChallengeSchedule {
  const asOf = effectiveToday(ch, today);
  const currentDay = Math.max(0, Math.min(CHALLENGE_DAYS, daysApart(ch.startDate, asOf) + 1));
  const deposited = depositTotal(ch.deposits);

  const actualByDay = new Array<number>(CHALLENGE_DAYS + 2).fill(0);
  const confirmedDay = new Array<boolean>(CHALLENGE_DAYS + 2).fill(false);
  for (const dep of ch.deposits) {
    if (dep.day && dep.day >= 1 && dep.day <= CHALLENGE_DAYS) {
      actualByDay[dep.day] += dep.amount;
      confirmedDay[dep.day] = true;
    }
  }

  const rows: DayRow[] = [];
  for (let d = 1; d <= CHALLENGE_DAYS; d++) {
    const date = dayDate(ch.startDate, d);
    rows.push({
      day: d,
      date,
      required: d,
      actual: actualByDay[d],
      confirmed: confirmedDay[d],
      status: 'pending',
      partial: 0,
      due: d <= currentDay,
      overdue: false,
      monthKey: date.slice(0, 7),
    });
  }

  // Pay the started days from the pot, in order.
  let pot = deposited;
  let blocked = false;
  for (let d = 1; d <= currentDay; d++) {
    const row = rows[d - 1];
    if (!blocked && pot >= d) {
      row.status = 'completed';
      pot -= d;
    } else if (!blocked) {
      blocked = true;
      row.partial = pot;
      pot = 0;
    }
    if (row.status === 'pending') row.overdue = d < currentDay;
  }
  const fund = blocked ? 0 : pot;

  // Place the fund on future days: the year-end block first, then the earliest remaining.
  let left = fund;
  const placeOn = (row: DayRow): boolean => {
    if (left >= row.required) {
      row.status = 'prefunded';
      left -= row.required;
      return true;
    }
    if (left > 0) {
      row.partial = left;
      left = 0;
    }
    return false;
  };
  const futureStart = currentDay + 1;
  for (let d = Math.max(futureStart, YEAR_END_FIRST_DAY); d <= CHALLENGE_DAYS && left > 0; d++) {
    if (!placeOn(rows[d - 1])) break;
  }
  if (left > 0) {
    const stop = Math.min(CHALLENGE_DAYS, YEAR_END_FIRST_DAY - 1);
    for (let d = futureStart; d <= stop && left > 0; d++) {
      if (!placeOn(rows[d - 1])) break;
    }
  }
  const fundUnallocated = left;
  const fundAllocated = fund - left;

  // Months.
  const monthMap = new Map<string, DayRow[]>();
  for (const row of rows) {
    const list = monthMap.get(row.monthKey) ?? [];
    list.push(row);
    monthMap.set(row.monthKey, list);
  }
  const months: MonthSummary[] = [];
  for (const [key, days] of monthMap) {
    const required = days.reduce((s, r) => s + r.required, 0);
    const requiredToDate = days.filter((r) => r.due).reduce((s, r) => s + r.required, 0);
    const actual = days.reduce((s, r) => s + r.actual, 0);
    months.push({
      key,
      label: monthLabel(key),
      year: Number(key.slice(0, 4)),
      days,
      required,
      requiredToDate,
      actual,
      extra: actual - requiredToDate,
      started: days.some((r) => r.due),
      fullyCovered: days.every((r) => r.status !== 'pending'),
    });
  }

  // Year-end funding progress, one bar per calendar month in the block.
  const windows: FundWindow[] = [];
  for (const m of months) {
    const inBlock = m.days.filter((r) => r.day >= YEAR_END_FIRST_DAY);
    if (inBlock.length === 0) continue;
    const target = inBlock.reduce((s, r) => s + r.required, 0);
    const funded = inBlock.reduce(
      (s, r) => s + (r.status === 'pending' ? r.partial : r.required),
      0
    );
    windows.push({
      key: m.key,
      label: monthLabel(m.key, true),
      target,
      funded,
      pct: target > 0 ? Math.round((funded / target) * 100) : 0,
    });
  }
  const windowTarget = windows.reduce((s, w) => s + w.target, 0);
  const windowFunded = windows.reduce((s, w) => s + w.funded, 0);

  // Growth chart: cumulative deposits by the month they were made.
  const growth = months.map((m) => ({
    label: m.label,
    saved: ch.deposits.filter((dep) => dep.date.slice(0, 7) <= m.key).reduce((s, dep) => s + dep.amount, 0),
  }));

  const completedDays = rows.filter((r) => r.status === 'completed').length;
  const prefundedDays = rows.filter((r) => r.status === 'prefunded').length;
  const requiredToDate = cumulativeRequirement(currentDay);

  return {
    asOf,
    rows,
    months,
    windows,
    target: CHALLENGE_TARGET,
    deposited,
    remaining: Math.max(0, CHALLENGE_TARGET - deposited),
    currentDay,
    notStarted: currentDay === 0,
    finished: currentDay >= CHALLENGE_DAYS,
    completedDays,
    prefundedDays,
    pendingDays: CHALLENGE_DAYS - completedDays - prefundedDays,
    overdueDays: rows.filter((r) => r.overdue).length,
    requiredToDate,
    aheadBy: deposited - requiredToDate,
    fund,
    fundAllocated,
    fundUnallocated,
    windowTarget,
    windowFunded,
    windowRemaining: Math.max(0, windowTarget - windowFunded),
    growth,
  };
}

// ---------- smart plan preview ----------

export interface PlanMonth {
  key: string;
  label: string;
  actual: number;
  required: number;
  extra: number;
}

export interface PlanProjection {
  months: PlanMonth[];
  totalActual: number;
  totalRequired: number;
  surplus: number;
  windowTarget: number;
  windowCovered: number;
  windowRemaining: number;
  windows: { label: string; target: number }[];
}

/** What saving `planDaily` a day for the first `planDays` days adds up to. */
export function planProjection(startDate: string, planDaily: number, planDays: number): PlanProjection {
  const days = Math.max(0, Math.min(CHALLENGE_DAYS, Math.floor(planDays)));
  const byMonth = new Map<string, PlanMonth>();
  const blockByMonth = new Map<string, number>();
  for (let d = 1; d <= CHALLENGE_DAYS; d++) {
    const key = dayDate(startDate, d).slice(0, 7);
    if (d >= YEAR_END_FIRST_DAY) blockByMonth.set(key, (blockByMonth.get(key) ?? 0) + d);
    if (d > days) continue;
    const m = byMonth.get(key) ?? { key, label: monthLabel(key), actual: 0, required: 0, extra: 0 };
    m.actual += planDaily;
    m.required += d;
    byMonth.set(key, m);
  }
  const months = [...byMonth.values()].map((m) => ({ ...m, extra: m.actual - m.required }));
  const totalActual = months.reduce((s, m) => s + m.actual, 0);
  const totalRequired = months.reduce((s, m) => s + m.required, 0);
  const surplus = Math.max(0, totalActual - totalRequired);
  const windows = [...blockByMonth.entries()].map(([key, target]) => ({ label: monthLabel(key, true), target }));
  const windowTarget = windows.reduce((s, w) => s + w.target, 0);
  const windowCovered = Math.min(surplus, windowTarget);
  return {
    months,
    totalActual,
    totalRequired,
    surplus,
    windowTarget,
    windowCovered,
    windowRemaining: windowTarget - windowCovered,
    windows,
  };
}

// ---------- changes (each returns a new challenge, never edits in place) ----------

export type ChallengeResult =
  | { ok: true; challenge: SavingsChallenge }
  | { ok: false; error: string; duplicate?: boolean };

function fail(error: string, duplicate = false): ChallengeResult {
  return { ok: false, error, duplicate };
}

function cleanAmount(amount: number): number | null {
  const n = Math.round(amount);
  return Number.isFinite(n) && n >= 1 ? n : null;
}

export function createChallenge(input: {
  id: string;
  startDate: string;
  planDaily: number;
  planDays: number;
  today: string;
}): ChallengeResult {
  if (!isISO(input.startDate)) return fail('Enter the start date as YYYY-MM-DD.');
  const planDaily = cleanAmount(input.planDaily);
  if (planDaily === null) return fail('Enter a daily amount of at least ₹1.');
  const planDays = Math.round(input.planDays);
  if (!Number.isFinite(planDays) || planDays < 0 || planDays > CHALLENGE_DAYS) {
    return fail('The smart plan can run for 0 to 365 days.');
  }
  return {
    ok: true,
    challenge: {
      id: input.id,
      startDate: input.startDate,
      status: 'active',
      planDaily,
      planDays,
      deposits: [],
      createdAt: input.today,
    },
  };
}

function checkDeposit(
  ch: SavingsChallenge,
  amount: number,
  date: string,
  today: string,
  ignoreId?: string
): string | null {
  if (ch.status === 'paused') return 'The challenge is paused. Resume it to add money.';
  if (!isISO(date)) return 'Enter the date as YYYY-MM-DD.';
  if (date > today) return 'You can only add money for today or earlier.';
  if (date < ch.startDate) return `Deposits open on ${ch.startDate}, the first day of your challenge.`;
  const others = ch.deposits.filter((d) => d.id !== ignoreId);
  const room = CHALLENGE_TARGET - depositTotal(others);
  if (amount > room) {
    return room > 0
      ? `That is more than the goal needs. Only ₹${room.toLocaleString('en-IN')} is left to save.`
      : 'The ₹66,795 goal is already fully saved.';
  }
  return null;
}

/** The user ticked day `day` and confirmed. One confirmed deposit per day. */
export function confirmDay(
  ch: SavingsChallenge,
  input: { id: string; day: number; amount: number; today: string; note?: string }
): ChallengeResult {
  const amount = cleanAmount(input.amount);
  if (amount === null) return fail('Enter an amount of at least ₹1.');
  if (!Number.isInteger(input.day) || input.day < 1 || input.day > CHALLENGE_DAYS) {
    return fail('Pick a day from 1 to 365.');
  }
  const eff = effectiveToday(ch, input.today);
  if (input.day > daysApart(ch.startDate, eff) + 1) return fail(`Day ${input.day} has not started yet.`);
  if (ch.deposits.some((d) => d.day === input.day)) {
    return fail(`Day ${input.day} is already confirmed. Edit that deposit instead.`, true);
  }
  const date = eff;
  const bad = checkDeposit(ch, amount, date, input.today);
  if (bad) return fail(bad);
  const deposit: ChallengeDeposit = { id: input.id, amount, date, day: input.day, note: input.note };
  return { ok: true, challenge: { ...ch, deposits: [...ch.deposits, deposit] } };
}

/** A free-amount deposit on a date. Identical date and amount needs `allowDuplicate`. */
export function addManualDeposit(
  ch: SavingsChallenge,
  input: { id: string; amount: number; date: string; today: string; note?: string; allowDuplicate?: boolean }
): ChallengeResult {
  const amount = cleanAmount(input.amount);
  if (amount === null) return fail('Enter an amount of at least ₹1.');
  const bad = checkDeposit(ch, amount, input.date, input.today);
  if (bad) return fail(bad);
  if (!input.allowDuplicate && findDuplicate(ch, amount, input.date)) {
    return fail('You already added this amount on this date.', true);
  }
  const day = dayIndexForDate(ch.startDate, input.date) ?? undefined;
  const deposit: ChallengeDeposit = { id: input.id, amount, date: input.date, day, note: input.note };
  return { ok: true, challenge: { ...ch, deposits: [...ch.deposits, deposit] } };
}

export function findDuplicate(ch: SavingsChallenge, amount: number, date: string): ChallengeDeposit | undefined {
  return ch.deposits.find((d) => d.amount === amount && d.date === date);
}

export function updateDeposit(
  ch: SavingsChallenge,
  id: string,
  input: { amount: number; note?: string },
  today: string
): ChallengeResult {
  const current = ch.deposits.find((d) => d.id === id);
  if (!current) return fail('That deposit no longer exists.');
  const amount = cleanAmount(input.amount);
  if (amount === null) return fail('Enter an amount of at least ₹1.');
  const bad = checkDeposit(ch, amount, current.date, today, id);
  if (bad) return fail(bad);
  return {
    ok: true,
    challenge: {
      ...ch,
      deposits: ch.deposits.map((d) => (d.id === id ? { ...d, amount, note: input.note } : d)),
    },
  };
}

export function removeDeposit(ch: SavingsChallenge, id: string): SavingsChallenge {
  return { ...ch, deposits: ch.deposits.filter((d) => d.id !== id) };
}

export function pauseChallenge(ch: SavingsChallenge, today: string): SavingsChallenge {
  if (ch.status === 'paused') return ch;
  return { ...ch, status: 'paused', pausedOn: today };
}

/** Resuming moves the start date on by the days spent paused, so no day is missed. */
export function resumeChallenge(ch: SavingsChallenge, today: string): SavingsChallenge {
  if (ch.status !== 'paused') return ch;
  const from = ch.pausedOn && ch.pausedOn > ch.startDate ? ch.pausedOn : ch.startDate;
  const shift = Math.max(0, daysApart(from, today));
  return {
    ...ch,
    status: 'active',
    pausedOn: undefined,
    startDate: shift > 0 ? addDays(ch.startDate, shift) : ch.startDate,
  };
}

/** Suggested amount for a day: the smart plan during its window, otherwise what the day needs. */
export function suggestedAmount(ch: SavingsChallenge, day: number): number {
  const needed = day;
  if (day <= ch.planDays) return Math.max(ch.planDaily, needed);
  return needed;
}

// ---------- plain-language insights ----------

function inr(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

export function buildInsights(ch: SavingsChallenge, s: ChallengeSchedule): string[] {
  const out: string[] = [];
  if (ch.status === 'paused') {
    out.push('The challenge is paused. Your savings are safe, and the calendar picks up where it stopped when you resume.');
  }
  if (s.notStarted) {
    out.push(`Your challenge starts on ${ch.startDate}. Day 1 needs only ₹1.`);
    return out;
  }
  const todayDeposit = ch.deposits.filter((d) => d.date === s.asOf).reduce((sum, d) => sum + d.amount, 0);
  if (todayDeposit > 0 && s.currentDay >= 1) {
    out.push(
      todayDeposit > s.currentDay
        ? `You saved ${inr(todayDeposit)} today. Your challenge requires only ${inr(s.currentDay)}.`
        : `You covered today's ${inr(s.currentDay)}. Nicely done.`
    );
  }
  const best = s.months.filter((m) => m.started && m.extra > 0).sort((a, b) => b.extra - a.extra)[0];
  if (best) out.push(`You have accumulated ${inr(best.extra)} extra in ${monthLabel(best.key, true)}.`);
  for (const w of s.windows) {
    if (w.funded >= w.target) out.push(`${w.label} is fully funded. Nothing to save that month.`);
    else if (w.funded > 0) out.push(`Your ${w.label} savings target is partially funded: ${inr(w.funded)} of ${inr(w.target)} (${w.pct}%).`);
  }
  if (s.aheadBy > 0) out.push(`You are ahead of your savings schedule by ${inr(s.aheadBy)}.`);
  else if (s.aheadBy < 0) out.push(`You are ${inr(-s.aheadBy)} behind schedule. Catch up whenever you can; there is no penalty.`);
  else out.push('You are exactly on schedule.');
  if (s.remaining > 0) out.push(`You need to save ${inr(s.remaining)} more to complete your goal.`);
  else out.push('You have saved the full ₹66,795. Goal complete.');
  return out.slice(0, 6);
}
