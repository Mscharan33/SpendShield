import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  ChevronRight,
  Coins,
  Eye,
  EyeOff,
  Flame,
  HandCoins,
  MinusCircle,
  Moon,
  Plus,
  PlusCircle,
  Search,
  Sparkles,
  TrendingUp,
  User,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { AppState, GoalContribution, NavTab, Transaction } from '../types';
import {
  computeAccountBalance,
  computeCategoryBreakdown,
  computeGoalSaved,
  computeGullakSummary,
  computeLoanSummary,
  computeMerchantSummaries,
  computeMonthlySummary,
  computeSpendingWindows,
  computeSubscriptionSummary,
  computeTotalBalance,
} from '../lib/finance';
import {
  currentMonthKey,
  formatINR,
  formatLongDate,
  formatShortDate,
  generateId,
  getGreeting,
  todayISO,
} from '../lib/format';
import { GoldCoinIcon, GullakArt } from '../components/BrandIcons';
import { MerchantBadge } from '../components/MerchantBadge';
import { confirmAction } from '../lib/confirm';

interface HomeScreenProps {
  state: AppState;
  alertCount: number;
  onNavigate: (tab: NavTab) => void;
  onOpenQuickAdd: (
    defaultType?: 'expense' | 'income' | 'transfer',
    defaultPaymentMethod?: Transaction['paymentMethod']
  ) => void;
  onDismissCashReminder: () => void;
  onOpenAccounts: () => void;
  onOpenProfile: () => void;
  onInspectMerchant: (merchant: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onQuickDropGullak: (goalId: string, contribution: GoalContribution, goalName: string) => void;
}

const DONUT_COLORS = [
  '#F5A524',
  '#8B5CF6',
  '#0EA5E9',
  '#10B981',
  '#EC4899',
  '#6366F1',
  '#EF4444',
  '#14B8A6',
  '#64748B',
];

export function HomeScreen({
  state,
  alertCount,
  onNavigate,
  onOpenQuickAdd,
  onDismissCashReminder,
  onOpenAccounts,
  onOpenProfile,
  onInspectMerchant,
  onEditTransaction,
  onQuickDropGullak,
}: HomeScreenProps) {
  const [hideBalances, setHideBalances] = useState(false);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [selectedGoalId, setSelectedGoalId] = useState<string>('all');
  const [insightIndex, setInsightIndex] = useState(0);
  const [txFilter, setTxFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [txSearch, setTxSearch] = useState('');
  const [coinBurstKey, setCoinBurstKey] = useState(0);

  const today = todayISO();
  const monthKey = currentMonthKey(today);

  const reminderEnabled = state.profile.cashReminder?.enabled ?? true;
  const reminderHour = state.profile.cashReminder?.hour ?? 21;
  const reminderDismissed = state.profile.cashReminder?.lastDismissedDate === today;
  const hasCashSpendToday = useMemo(
    () => state.transactions.some((t) => t.date === today && t.type === 'expense' && t.paymentMethod === 'Cash'),
    [state.transactions, today]
  );
  const showCashCheckIn =
    reminderEnabled && !reminderDismissed && !hasCashSpendToday && new Date().getHours() >= reminderHour;

  const totalBalance = useMemo(
    () => computeTotalBalance(state.accounts, state.transactions),
    [state.accounts, state.transactions]
  );
  const monthly = useMemo(
    () => computeMonthlySummary(state.transactions, monthKey),
    [state.transactions, monthKey]
  );
  const windows = useMemo(() => computeSpendingWindows(state.transactions, today), [state.transactions, today]);
  const gullak = useMemo(() => computeGullakSummary(state.goals, monthKey), [state.goals, monthKey]);
  const subSummary = useMemo(() => computeSubscriptionSummary(state.subscriptions, today), [state.subscriptions, today]);
  const loanSummary = useMemo(() => computeLoanSummary(state.loans, today), [state.loans, today]);
  const merchants = useMemo(
    () => computeMerchantSummaries(state.transactions, monthKey).slice(0, 6),
    [state.transactions, monthKey]
  );
  const accountMap = useMemo(() => new Map(state.accounts.map((a) => [a.id, a])), [state.accounts]);

  const savingsRate =
    monthly.income > 0 ? Math.max(0, Math.round(((monthly.income - monthly.expenses) / monthly.income) * 100)) : 0;

  // Mask helper
  const displayINR = (val: number) => (hideBalances ? '₹••••' : formatINR(val));

  // Period-filtered category breakdown for Donut Chart
  const periodTxs = useMemo(() => {
    if (period === 'daily') return state.transactions.filter((t) => t.date === today);
    if (period === 'weekly') {
      const start = new Date();
      start.setDate(start.getDate() - 6);
      const startISO = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(
        start.getDate()
      ).padStart(2, '0')}`;
      return state.transactions.filter((t) => t.date >= startISO && t.date <= today);
    }
    return state.transactions.filter((t) => t.date.startsWith(monthKey));
  }, [state.transactions, period, today, monthKey]);

  const periodCats = useMemo(() => computeCategoryBreakdown(periodTxs), [periodTxs]);
  const periodTotal =
    period === 'daily' ? windows.daily : period === 'weekly' ? windows.weekly : windows.monthly;

  // Selected Gullak preview
  const selectedGoal = state.goals.find((g) => g.id === selectedGoalId);
  const gSaved = selectedGoal ? computeGoalSaved(selectedGoal) : gullak.totalSaved;
  const gTarget = selectedGoal ? selectedGoal.targetAmount : gullak.totalTarget;
  const gRem = Math.max(0, gTarget - gSaved);
  const gPct = gTarget > 0 ? Math.min(100, Math.round((gSaved / gTarget) * 100)) : 0;
  const gTitle = selectedGoal ? selectedGoal.name : 'All Digital Gullaks';

  // Cycling Contextual Insights
  const insights = useMemo(() => {
    const foodCat = periodCats.find((c) => c.category.toLowerCase().includes('food'));
    const foodAmt = foodCat?.amount ?? 0;
    const estSave = Math.round(foodAmt * 0.2);
    const dueTotal = subSummary.upcoming.reduce((s, a) => s + a.amount, 0);

    return [
      {
        tag: 'Money Leak Insight · Estimated',
        text:
          foodAmt > 0
            ? `You spent ${formatINR(foodAmt)} on food & dining. Cutting it by 20% could save ~${formatINR(
                estSave
              )} this month.`
            : 'Keep logging your daily spends to uncover silent money leaks automatically.',
        cta: 'Inspect Leaks',
        tab: 'leaks' as NavTab,
        wrap: 'bg-[#FFFBEB] border-[#FDE68A] text-[#451A03]',
        accent: 'text-[#B45309]',
        Icon: Sparkles,
      },
      {
        tag: 'Upcoming AutoPay Alert',
        text:
          subSummary.upcoming.length > 0
            ? `${subSummary.upcoming.length} recurring payment${
                subSummary.upcoming.length === 1 ? '' : 's'
              } totaling ${formatINR(dueTotal)} due within 14 days.`
            : 'No upcoming subscriptions due in the next 14 days.',
        cta: 'Review Alerts',
        tab: 'alerts' as NavTab,
        wrap: 'bg-[#FFF1F2] border-[#FECDD3] text-[#4C0519]',
        accent: 'text-[#BE123C]',
        Icon: Bell,
      },
      {
        tag: 'Lend & Loan Reminder',
        text:
          loanSummary.totalLentOutstanding > 0
            ? `You have ${formatINR(loanSummary.totalLentOutstanding)} yet to receive across ${
                loanSummary.lentPeopleCount
              } ${loanSummary.lentPeopleCount === 1 ? 'person' : 'people'}.`
            : 'Your personal lending ledger is all settled.',
        cta: 'Open Ledger',
        tab: 'lend' as NavTab,
        wrap: 'bg-[#EEF2FF] border-[#C7D2FE] text-[#1E1B4B]',
        accent: 'text-[#4338CA]',
        Icon: HandCoins,
      },
    ];
  }, [periodCats, subSummary, loanSummary]);

  const activeInsight = insights[insightIndex % insights.length];

  // Filtered recent transactions
  const recentTx = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return [...state.transactions]
      .filter((t) => {
        if (txFilter === 'expense' && t.type !== 'expense') return false;
        if (txFilter === 'income' && t.type !== 'income') return false;
        if (q) {
          const accName = accountMap.get(t.accountId)?.name ?? '';
          const hay = `${t.merchant} ${t.category} ${accName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        a.date === b.date ? (b.time ?? '').localeCompare(a.time ?? '') : b.date.localeCompare(a.date)
      )
      .slice(0, 6);
  }, [state.transactions, txFilter, txSearch, accountMap]);

  function handleDrop500() {
    if (!confirmAction('Add ₹500 to your Gullak?', 'This is recorded as a deposit.')) return;
    const target = selectedGoal ?? state.goals.find((g) => g.status === 'active') ?? state.goals[0];
    if (!target) {
      onNavigate('gullak');
      return;
    }
    setCoinBurstKey((k) => k + 1);
    onQuickDropGullak(
      target.id,
      {
        id: generateId('gc'),
        amount: 500,
        date: today,
        note: 'Quick home Gullak drop',
      },
      target.name
    );
  }

  return (
    <div className="pb-6 space-y-4">
      {/* A. UNIFIED TERRACOTTA GULLAK HERO — BRAND IDENTITY FOR STUDENTS */}
      <section className="-mx-4 -mt-2 gullak-hero text-white px-4 pt-4 pb-5 rounded-b-[28px]">
        {/* Top Header Row */}
        <div className="flex items-center justify-between gap-2 mb-4 relative z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onOpenProfile}
              aria-label="Open profile and settings"
              className="w-9 h-9 rounded-full bg-white/18 border border-white/28 flex items-center justify-center hover:bg-white/25 transition-colors shrink-0 cursor-pointer"
            >
              <User className="w-4 h-4 text-[#F2F5FF]" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10.5px] text-[#D5DEFB] font-medium truncate">
                <span>{getGreeting()}, {state.profile.name}</span>
                <span>•</span>
                <span>{formatLongDate(today).replace(/,\s*\d{4}$/, '')}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[15.5px] font-bold tracking-tight text-white">SpendShield</span>
                <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold bg-[#FCD34D]/22 border border-[#FCD34D]/35 text-[#FEF3C7] px-1.5 py-0.5 rounded-full">
                  <Flame className="w-2.5 h-2.5 text-[#FCD34D]" /> 7d streak
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setHideBalances((h) => !h)}
              aria-label={hideBalances ? 'Show balances' : 'Hide balances'}
              className="w-8 h-8 rounded-full bg-white/14 hover:bg-white/24 flex items-center justify-center text-[#F2F5FF] transition-colors cursor-pointer"
            >
              {hideBalances ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              aria-label={`Notifications (${alertCount})`}
              className="relative w-8 h-8 rounded-full bg-white/14 hover:bg-white/24 flex items-center justify-center text-[#F2F5FF] transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {alertCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FCD34D] ring-2 ring-[#1E3FB8]" />
              )}
            </button>
          </div>
        </div>

        {/* Hero Available Balance + Savings Rate Pill */}
        <div className="flex items-end justify-between gap-2 mb-4 relative z-10">
          <div>
            <p className="text-[10.5px] uppercase tracking-[0.08em] text-[#D5DEFB] font-semibold mb-1">
              Available Balance
            </p>
            <p
              key={hideBalances ? 'hidden' : totalBalance}
              className="text-[31px] font-extrabold tracking-[-0.03em] leading-none num animate-number-flip"
            >
              {displayINR(totalBalance)}
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="inline-flex items-center gap-1 rounded-full bg-white/18 border border-white/28 px-2.5 py-1 text-[11px] font-bold text-white num">
              <TrendingUp className="w-3.5 h-3.5 text-[#FCD34D]" />
              {savingsRate}% Saved
            </div>
            <p className="text-[10px] text-[#D5DEFB]/90 mt-1">Monthly Savings Rate</p>
          </div>
        </div>

        {/* 3-Column Financial Overview Strip */}
        <div className="relative z-10 grid grid-cols-3 gap-2 rounded-2xl bg-black/15 backdrop-blur-sm border border-white/16 p-3 mb-3">
          <div>
            <div className="flex items-center gap-1 text-[10px] text-[#D1FAE5]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#6EE7B7]" /> Income
            </div>
            <p className="text-[13px] font-bold num mt-0.5 truncate">{displayINR(monthly.income)}</p>
          </div>
          <div className="border-x border-white/18 px-2">
            <div className="flex items-center gap-1 text-[10px] text-[#FFE4E6]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FDA4AF]" /> Expenses
            </div>
            <p className="text-[13px] font-bold num mt-0.5 truncate">{displayINR(monthly.expenses)}</p>
          </div>
          <div className="pl-1">
            <div className="flex items-center gap-1 text-[10px] text-[#FEF3C7]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FCD34D]" /> Gullak
            </div>
            <p className="text-[13px] font-bold num mt-0.5 truncate">{displayINR(gullak.totalSaved)}</p>
          </div>
        </div>

        {/* Linked Bank Accounts Mini-Pill Bar */}
        <div className="relative z-10 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {state.accounts.map((acc) => {
            const bal = computeAccountBalance(acc, state.transactions);
            return (
              <button
                key={acc.id}
                type="button"
                onClick={onOpenAccounts}
                className="shrink-0 flex items-center gap-1.5 rounded-full bg-[#0B1B5C]/45 hover:bg-[#0B1B5C]/65 border border-white/15 px-2.5 py-1 text-[10.5px] transition-colors cursor-pointer"
              >
                <span className="font-semibold text-[#D5DEFB]">
                  {acc.name.replace(/\s+(Salary|Daily UPI|Reserve|Wallet)$/i, '')}
                </span>
                <span className="font-bold text-white num">{displayINR(bal)}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenAccounts}
            className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-1 text-[10.5px] font-semibold text-white cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Manage
          </button>
        </div>
      </section>

      {/* G. THUMB-FIRST 5 QUICK ACTIONS */}
      {showCashCheckIn && (
        <section
          aria-label="Nightly cash check-in"
          className="rounded-2xl border border-[#D5DEFB] bg-[#F2F5FF] p-3.5 space-y-2.5"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-white border border-[#D5DEFB] flex items-center justify-center shrink-0">
              <Moon className="w-4 h-4 text-[#1E3FB8]" />
            </div>
            <div className="min-w-0">
              <p className="text-[13.5px] font-bold text-[#142B85]">Any cash spent today?</p>
              <p className="text-[11.5px] text-[#4B505B]">
                Chai, auto, snacks — log it before you forget.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onDismissCashReminder}
              className="rounded-xl border border-[#D5DEFB] bg-white text-[#4A4E55] text-[12px] font-semibold py-2 cursor-pointer"
            >
              No cash today
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickAdd('expense', 'Cash')}
              className="rounded-xl bg-[#2F5BEA] text-white text-[12px] font-bold py-2 cursor-pointer"
            >
              Log cash
            </button>
          </div>
        </section>
      )}

      <section aria-label="Quick actions" className="grid grid-cols-5 gap-1.5 pt-1">
        {[
          { label: 'Add\nExpense', Icon: MinusCircle, cls: 'bg-[#FFF1F2] border-[#FFE4E6] text-[#E11D48]', fn: () => onOpenQuickAdd('expense') },
          { label: 'Add\nIncome', Icon: PlusCircle, cls: 'bg-[#ECFDF5] border-[#D1FAE5] text-[#059669]', fn: () => onOpenQuickAdd('income') },
          { label: 'Transfer\nRecord', Icon: ArrowLeftRight, cls: 'bg-[#F0F9FF] border-[#E0F2FE] text-[#0284C7]', fn: () => onOpenQuickAdd('transfer') },
          { label: 'Add\nSavings', Icon: Coins, cls: 'bg-[#F2F5FF] border-[#D5DEFB] text-[#2F5BEA]', fn: handleDrop500 },
          { label: 'Lend\nRecord', Icon: HandCoins, cls: 'bg-[#EEF2FF] border-[#E0E7FF] text-[#4F46E5]', fn: () => onNavigate('lend') },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.fn}
            className="flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <div
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition-transform group-hover:scale-105 group-active:scale-95 shadow-xs ${item.cls}`}
            >
              <item.Icon className="w-5 h-5" />
            </div>
            <span className="text-[10.5px] font-semibold text-[#334155] text-center leading-tight whitespace-pre-line">
              {item.label}
            </span>
          </button>
        ))}
      </section>

      {/* H. CONTEXTUAL FINANCIAL INSIGHT CAROUSEL */}
      <section className={`rounded-2xl border p-3.5 ${activeInsight.wrap}`}>
        <div className="flex items-start justify-between gap-2 mb-1">
          <div className="flex items-center gap-1.5">
            <activeInsight.Icon className={`w-3.5 h-3.5 ${activeInsight.accent}`} />
            <span className={`text-[10px] font-bold uppercase tracking-wider ${activeInsight.accent}`}>
              {activeInsight.tag}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setInsightIndex((i) => i + 1)}
            className="text-[10.5px] font-semibold opacity-75 hover:opacity-100 inline-flex items-center gap-0.5 cursor-pointer shrink-0"
          >
            Next <ChevronRight className="w-3 h-3" />
          </button>
        </div>
        <p className="text-[12.5px] leading-relaxed font-medium mb-1.5">{activeInsight.text}</p>
        <button
          type="button"
          onClick={() => onNavigate(activeInsight.tab)}
          className={`text-[11.5px] font-bold underline underline-offset-2 cursor-pointer ${activeInsight.accent}`}
        >
          {activeInsight.cta} →
        </button>
      </section>

      {/* C. SIGNATURE TERRACOTTA DIGITAL GULLAK PREVIEW */}
      <section className="rounded-3xl bg-gradient-to-br from-[#F2F5FF] via-[#E4EAFE]/75 to-white border border-[#D5DEFB]/90 p-4 shadow-[0_6px_22px_-12px_rgba(200,90,50,0.28)]">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#2F5BEA]">
              Digital Gullak
            </span>
            <h2 className="text-[15px] font-bold text-[#0F172A] leading-tight truncate">{gTitle}</h2>
          </div>
          <button
            type="button"
            onClick={handleDrop500}
            className="inline-flex items-center gap-1 rounded-full bg-[#2F5BEA] hover:bg-[#1E3FB8] active:scale-95 text-white text-[11px] font-bold px-3 py-1.5 shadow-sm transition-all shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Drop ₹500
          </button>
        </div>

        <div className="flex items-center gap-3.5 my-1">
          <div className="relative w-[90px] h-[94px] flex items-end justify-center shrink-0">
            {coinBurstKey > 0 && (
              <div
                key={coinBurstKey}
                className="absolute top-3 left-1/2 z-20 pointer-events-none animate-coin-drop"
              >
                <GoldCoinIcon className="w-7 h-7 drop-shadow-md" />
              </div>
            )}
            <GullakArt
              key={`home-pot-${coinBurstKey}`}
              className={`w-[88px] h-[88px] select-none ${
                coinBurstKey > 0 ? 'animate-gullak-bounce' : ''
              }`}
            />
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <div>
              <p className="text-[10.5px] font-medium text-[#64748B]">Total Saved</p>
              <p className="text-[22px] font-extrabold text-[#0F172A] num leading-tight">
                {displayINR(gSaved)}
              </p>
              <p className="text-[10.5px] text-[#64748B] num">of {formatINR(gTarget)} target</p>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#D5DEFB]/75 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2F5BEA] to-[#F59E0B] transition-all duration-500"
                style={{ width: `${gPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10.5px] num">
              <span className="text-[#475569]">
                Left: <strong className="text-[#0F172A]">{displayINR(gRem)}</strong>
              </span>
              <span className="font-bold text-[#2F5BEA]">{gPct}% filled</span>
            </div>
          </div>
        </div>

        {/* Goal Switcher Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2.5 mt-2 border-t border-[#D5DEFB]/70">
          <button
            type="button"
            onClick={() => setSelectedGoalId('all')}
            className={`shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-semibold transition-colors cursor-pointer ${
              selectedGoalId === 'all'
                ? 'bg-[#0F172A] text-white'
                : 'bg-white text-[#475569] border border-[#D5DEFB]'
            }`}
          >
            All Goals
          </button>
          {state.goals.map((g) => {
            const pct = g.targetAmount > 0 ? Math.min(100, Math.round((computeGoalSaved(g) / g.targetAmount) * 100)) : 0;
            const active = selectedGoalId === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGoalId(g.id)}
                className={`shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2F5BEA] text-white'
                    : 'bg-white text-[#334155] border border-[#D5DEFB]'
                }`}
              >
                {g.name} · {pct}%
              </button>
            );
          })}
        </div>
      </section>

      {/* D. SPENDING OVERVIEW — DONUT CHART + DAY/WEEK/MONTH SWITCHER */}
      <section className="card-clean p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-[14.5px] font-bold text-[#0F172A]">Spending Overview</h2>
            <p className="text-[17px] font-extrabold text-[#0F172A] num leading-tight mt-0.5">
              {displayINR(periodTotal)}
            </p>
          </div>
          <div className="inline-flex bg-[#F1F5F9] p-0.5 rounded-xl border border-[#E2E8F0]">
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-2.5 py-1 text-[10.5px] font-semibold rounded-lg transition-all cursor-pointer ${
                  period === p ? 'bg-white text-[#1E3FB8] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                {p === 'daily' ? 'Day' : p === 'weekly' ? 'Week' : 'Month'}
              </button>
            ))}
          </div>
        </div>

        {periodCats.length > 0 ? (
          <>
            <div className="relative h-[176px] w-full mb-3">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={periodCats.slice(0, 8)}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={54}
                    outerRadius={78}
                    paddingAngle={2}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  >
                    {periodCats.slice(0, 8).map((_, idx) => (
                      <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: 'none',
                      borderRadius: '10px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                      padding: '6px 10px',
                    }}
                    formatter={(v: number) => [formatINR(v), 'Spent']}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] font-medium text-[#94A3B8] capitalize">{period}</span>
                <span className="text-[14px] font-extrabold text-[#0F172A] num">
                  {displayINR(periodTotal)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2.5 border-t border-[#F1F5F9]">
              {periodCats.slice(0, 6).map((cat, idx) => (
                <div key={cat.category} className="flex items-center justify-between text-[11px] gap-1">
                  <span className="flex items-center gap-1.5 min-w-0 text-[#475569]">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                    />
                    <span className="truncate">{cat.category}</span>
                  </span>
                  <span className="font-bold text-[#0F172A] num shrink-0">
                    {displayINR(cat.amount)}{' '}
                    <span className="text-[9.5px] font-medium text-[#94A3B8]">{cat.share}%</span>
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="text-center text-[12.5px] text-[#64748B] py-6">
            No expenses logged for this period yet.
          </p>
        )}
      </section>

      {/* E. APP-WISE SPENDING PREVIEW */}
      <section className="card-clean p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-[14.5px] font-bold text-[#0F172A]">App-wise Spending</h2>
            <p className="text-[11px] text-[#64748B]">Most frequent merchants this month</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('leaks')}
            className="text-[11.5px] font-bold text-[#1E3FB8] hover:underline cursor-pointer"
          >
            See Leaks →
          </button>
        </div>
        {merchants.length > 0 ? (
          <div className="grid grid-cols-2 gap-2">
            {merchants.map((m) => (
              <button
                key={m.merchant}
                type="button"
                onClick={() => onInspectMerchant(m.merchant)}
                className="flex items-center gap-2.5 p-2.5 rounded-2xl border border-[#F1F5F9] hover:border-[#CBD5E1] bg-[#F8FAFC] text-left transition-colors cursor-pointer"
              >
                <MerchantBadge name={m.merchant} category={m.category} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-bold text-[#0F172A] truncate">
                    {m.merchant.replace(/\s*\(.*\)/, '')}
                  </p>
                  <p className="text-[12.5px] font-extrabold text-[#0F172A] num leading-tight">
                    {displayINR(m.amount)}
                  </p>
                  <p className="text-[10px] text-[#64748B]">
                    {m.count} {m.count === 1 ? 'txn' : 'txns'}
                  </p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-center text-[12px] text-[#64748B] py-4">No merchant activity yet.</p>
        )}
      </section>

      {/* F. RECENT TRANSACTIONS WITH FILTER & SEARCH */}
      <section className="card-clean p-4">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h2 className="text-[14.5px] font-bold text-[#0F172A]">Recent Transactions</h2>
          <div className="inline-flex bg-[#F1F5F9] p-0.5 rounded-lg">
            {(['all', 'expense', 'income'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setTxFilter(f)}
                className={`px-2 py-0.5 text-[10px] font-semibold rounded-md capitalize cursor-pointer ${
                  txFilter === f ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="relative mb-3">
          <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={txSearch}
            onChange={(e) => setTxSearch(e.target.value)}
            placeholder="Search merchant, category, or bank…"
            className="w-full pl-8 pr-3 py-1.5 text-[12px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#059669]"
          />
        </div>

        {recentTx.length > 0 ? (
          <div className="divide-y divide-[#F1F5F9]">
            {recentTx.map((t) => {
              const acc = accountMap.get(t.accountId);
              const isIncome = t.type === 'income';
              const isTransfer = t.type === 'transfer';
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onEditTransaction(t)}
                  className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#F8FAFC] rounded-lg px-1 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isIncome
                          ? 'bg-[#ECFDF5] text-[#059669]'
                          : isTransfer
                          ? 'bg-[#F0F9FF] text-[#0284C7]'
                          : 'bg-[#FFF1F2] text-[#E11D48]'
                      }`}
                    >
                      {isIncome ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : isTransfer ? (
                        <ArrowLeftRight className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-bold text-[#0F172A] truncate">{t.merchant}</p>
                      <p className="text-[10.5px] text-[#64748B] truncate">
                        {t.category} · {t.paymentMethod ?? 'UPI'} · {formatShortDate(t.date)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-[12.5px] font-extrabold num ${
                        isIncome ? 'text-[#059669]' : isTransfer ? 'text-[#0284C7]' : 'text-[#0F172A]'
                      }`}
                    >
                      {isIncome ? '+' : isTransfer ? '' : '-'}
                      {displayINR(t.amount)}
                    </p>
                    <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#64748B]">
                      {acc?.name.split(' ')[0] ?? 'Bank'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="py-5 text-center text-[12px] text-[#94A3B8]">
            No matching transactions found.
          </p>
        )}
      </section>
    </div>
  );
}
