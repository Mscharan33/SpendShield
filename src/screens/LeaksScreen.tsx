import React, { useMemo, useState } from 'react';
import { ArrowUpRight, ChevronRight, Pencil, Search, ShieldCheck, TrendingUp } from 'lucide-react';
import { AppState, CategoryBudget, ExpenseCategory, Transaction } from '../types';
import {
  computeBudgetAlerts,
  computeCategoryBreakdown,
  computeFrequentSmallTransactions,
  computeMerchantSummaries,
  computeMonthlySummary,
  computeMonthlyTrend,
  computeUnusualIncreases,
} from '../lib/finance';
import { currentMonthKey, formatCompactINR, formatINR, formatShortDate } from '../lib/format';
import { EXPENSE_CATEGORIES } from '../data/seed';
import { MerchantBadge } from '../components/MerchantBadge';
import { CanvasKPI, MoneyNumber, PillProgressBar } from '../components/FinmaUI';
import { SheetModal, inputCls, labelCls, primaryBtnCls } from '../components/SheetModal';

interface LeaksScreenProps {
  state: AppState;
  onInspectMerchant: (merchant: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onSaveBudget: (budget: CategoryBudget) => void;
}

const BUBBLE_PALETTE = [
  'linear-gradient(145deg, #F97316 0%, #EA580C 100%)',
  'linear-gradient(145deg, #8B5CF6 0%, #6D28D9 100%)',
  'linear-gradient(145deg, #10B981 0%, #059669 100%)',
  'linear-gradient(145deg, #0EA5E9 0%, #0284C7 100%)',
];

export function LeaksScreen({
  state,
  onInspectMerchant,
  onEditTransaction,
  onSaveBudget,
}: LeaksScreenProps) {
  const [subView, setSubView] = useState<'patterns' | 'apps' | 'ledger'>('patterns');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [necessityFilter, setNecessityFilter] = useState<'all' | 'discretionary' | 'essential'>('all');
  const [editingBudget, setEditingBudget] = useState<CategoryBudget | null>(null);
  const [budgetValue, setBudgetValue] = useState('');

  const monthKey = currentMonthKey();
  const monthly = useMemo(() => computeMonthlySummary(state.transactions, monthKey), [state.transactions, monthKey]);
  const merchants = useMemo(() => computeMerchantSummaries(state.transactions, monthKey), [state.transactions, monthKey]);
  const categories = useMemo(() => computeCategoryBreakdown(state.transactions, monthKey), [state.transactions, monthKey]);
  const smallLeaks = useMemo(
    () => computeFrequentSmallTransactions(state.transactions, monthKey, 450, 2),
    [state.transactions, monthKey]
  );
  const budgetAlerts = useMemo(() => computeBudgetAlerts(state, monthKey), [state, monthKey]);
  const spikes = useMemo(() => computeUnusualIncreases(state.transactions, monthKey), [state.transactions, monthKey]);
  const monthlySeries = useMemo(() => computeMonthlyTrend(state.transactions, 4), [state.transactions]);
  const accountMap = useMemo(() => new Map(state.accounts.map((a) => [a.id, a])), [state.accounts]);

  const potentialMonthlySave = useMemo(
    () => Math.round(smallLeaks.reduce((s, g) => s + g.total * 0.4, 0)),
    [smallLeaks]
  );

  const maxMonthlyExpense = useMemo(
    () => Math.max(1, ...monthlySeries.map((m) => m.expenses)),
    [monthlySeries]
  );

  const filteredTx = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.transactions
      .filter((tx) => {
        if (q) {
          const hay = `${tx.merchant} ${tx.category} ${tx.note ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (selectedCategory !== 'All' && tx.category !== selectedCategory) return false;
        if (necessityFilter === 'discretionary' && (tx.type !== 'expense' || tx.isNecessary)) return false;
        if (necessityFilter === 'essential' && (tx.type !== 'expense' || !tx.isNecessary)) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.transactions, searchQuery, selectedCategory, necessityFilter]);

  function openBudgetEdit(category: ExpenseCategory, currentLimit: number) {
    setEditingBudget({ category, limit: currentLimit });
    setBudgetValue(String(currentLimit));
  }

  function handleBudgetSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingBudget) return;
    const num = Number(budgetValue);
    if (!Number.isFinite(num) || num <= 0) return;
    onSaveBudget({ category: editingBudget.category, limit: Math.round(num) });
    setEditingBudget(null);
  }

  // Top 4 categories for Finma #1255 weighted bubbles
  const bubbleCats = categories.slice(0, 4);
  const maxBubble = Math.max(1, ...bubbleCats.map((c) => c.amount));

  return (
    <div className="space-y-6 pb-6">
      <header className="-mx-4 -mt-2 gullak-hero text-white px-4 pt-5 pb-5 rounded-b-[28px]">
        <div className="relative z-10">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#FFE8D6]">Spending Intelligence</p>
          <h1 className="text-[22px] font-extrabold tracking-tight mt-0.5 leading-tight">
            Money Leaks
          </h1>
          <p className="text-[12px] text-[#FFE8D6]/90 mt-1">
            Spotting repeat small habits while protecting essential bills.
          </p>
          <div className="grid grid-cols-2 gap-2.5 mt-4">
            <div className="rounded-2xl bg-black/15 border border-white/15 p-3">
              <p className="text-[10px] text-[#FFE8D6]">Discretionary</p>
              <p className="text-[17px] font-extrabold text-white num mt-0.5">{formatINR(monthly.discretionaryExpenses)}</p>
            </div>
            <div className="rounded-2xl bg-black/15 border border-white/15 p-3">
              <p className="text-[10px] text-[#FFE8D6]">Can Save / Mo</p>
              <p className="text-[17px] font-extrabold text-[#FCD34D] num mt-0.5">{formatINR(potentialMonthlySave)}</p>
            </div>
          </div>
        </div>
      </header>

      {/* Segmented Pill Switcher */}
      <div className="grid grid-cols-3 rounded-full bg-[#ECEEF6] p-1">
        {[
          { id: 'patterns', label: 'Patterns' },
          { id: 'apps', label: 'Apps' },
          { id: 'ledger', label: 'All Txns' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubView(tab.id as typeof subView)}
            className={`py-2 rounded-full text-[12px] font-semibold transition-all cursor-pointer ${
              subView === tab.id
                ? 'bg-white text-[#171821] shadow-[0_2px_6px_rgba(23,24,33,0.08)]'
                : 'text-[#66697B] hover:text-[#171821]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subView === 'patterns' && (
        <div className="space-y-6">
          {/* FINMA #1255 — Weighted Category Summary Bubbles */}
          {bubbleCats.length > 0 && (
            <section className="card-soft p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[14.5px] font-bold text-[#171821]">Where money is going</h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4668F2]">
                  <ShieldCheck className="w-3.5 h-3.5" /> Tap to filter
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 py-2">
                {bubbleCats.map((cat, idx) => {
                  const ratio = cat.amount / maxBubble;
                  const size = Math.round(78 + ratio * 38); // 78px..116px
                  return (
                    <button
                      key={cat.category}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.category);
                        setSubView('ledger');
                      }}
                      style={{
                        width: size,
                        height: size,
                        background: BUBBLE_PALETTE[idx % BUBBLE_PALETTE.length],
                        animationDelay: `${idx * 0.6}s`,
                      }}
                      className="rounded-full text-white flex flex-col items-center justify-center p-2 text-center shadow-[0_10px_22px_-10px_rgba(41,37,34,0.3)] hover:scale-[1.04] transition-transform cursor-pointer animate-bubble-float"
                    >
                      <span className="text-[10px] font-semibold opacity-90 leading-tight line-clamp-1">
                        {cat.category.split(' ')[0]}
                      </span>
                      <span className="text-[14px] font-bold num mt-0.5 leading-none">
                        {formatCompactINR(cat.amount)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* FINMA #1259 — Rounded Horizontal Pill Bars (Month-over-Month) */}
          <section className="rounded-[24px] bg-white border border-[#EBE4DB] p-4.5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-[#292522]">Monthly spend pattern</h2>
              <span className="text-[11px] font-medium text-[#7A7169]">Last 4 months</span>
            </div>
            <div className="space-y-2.5">
              {[...monthlySeries].reverse().map((m, idx) => {
                const widthPct = Math.max(26, Math.round((m.expenses / maxMonthlyExpense) * 100));
                const isLatest = idx === 0;
                return (
                  <div key={m.monthKey} className="relative h-10 rounded-full bg-[#F1F2F8] overflow-hidden flex items-center">
                    <div
                      className="h-full rounded-full animate-bar-slide flex items-center pl-3.5 pr-2"
                      style={{
                        width: `${Math.min(widthPct, isLatest ? 100 : 72)}%`,
                        background: isLatest
                          ? 'linear-gradient(90deg, #5C7CFA 0%, #4668F2 100%)'
                          : '#DFE3F2',
                        animationDelay: `${idx * 70}ms`,
                      }}
                    >
                      <span
                        className={`text-[12px] font-semibold ${
                          isLatest ? 'text-white' : 'text-[#171821]'
                        }`}
                      >
                        {m.label}
                      </span>
                    </div>
                    <span
                      className={`absolute right-3.5 top-1/2 -translate-y-1/2 text-[12.5px] font-bold num ${
                        isLatest ? 'text-white' : 'text-[#171821]'
                      }`}
                    >
                      {formatINR(m.expenses)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Frequent Small Leaks (Finma #1253 card rows) */}
          <section className="space-y-2.5">
            <div className="px-0.5">
              <h2 className="text-[15px] font-bold text-[#292522]">Frequent small leaks</h2>
              <p className="text-[11.5px] text-[#7A7169]">Repeat non-essential orders ≤ ₹450</p>
            </div>
            {smallLeaks.length > 0 ? (
              <div className="space-y-2">
                {smallLeaks.map((g) => (
                  <button
                    key={g.merchant}
                    type="button"
                    onClick={() => onInspectMerchant(g.merchant)}
                    className="w-full rounded-[16px] bg-white border border-[#EBE4DB] hover:border-[#D3C4B4] px-3.5 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer"
                  >
                    <MerchantBadge name={g.merchant} category={g.category} size="md" />
                    <div className="flex-1 min-w-0">
                      <p className="text-[13.5px] font-semibold text-[#292522] truncate">{g.merchant}</p>
                      <p className="text-[11px] text-[#7A7169]">
                        {g.count} small orders · Avg {formatINR(g.avg)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[14px] font-bold text-[#C65D35] num">
                        {formatINR(g.total)}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#968C83]" />
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-[18px] bg-[#ECF2E8] px-4 py-3 text-[12.5px] font-medium text-[#49633F]">
                No frequent small leaks detected this month. Clean spending!
              </div>
            )}
          </section>

          {/* Unusual Increases */}
          {spikes.length > 0 && (
            <section className="rounded-[22px] bg-[#FBF2DD] border border-[#EAD9B0] p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[#8B6217]">
                <TrendingUp className="w-4 h-4" />
                <h2 className="text-[14px] font-bold text-[#292522]">Spikes vs last month</h2>
              </div>
              {spikes.map((sp) => (
                <div
                  key={sp.category}
                  className="flex items-center justify-between gap-2 rounded-[14px] bg-white/85 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#292522] truncate">{sp.category}</p>
                    <p className="text-[11px] text-[#7A7169] num">
                      {formatINR(sp.prev)} → {formatINR(sp.amount)}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#C65D35] text-white text-[11px] font-bold px-2.5 py-1 num shrink-0">
                    <ArrowUpRight className="w-3 h-3" />+{sp.pct}%
                  </span>
                </div>
              ))}
            </section>
          )}

          {/* FINMA #1251 — Budget Cards (Solid Pill + 2-up Mini Boxes + Thick Bar) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-[15px] font-bold text-[#292522]">Budget guardrails</h2>
              <span className="text-[11px] text-[#7A7169]">Tap to edit</span>
            </div>
            <div className="space-y-2.5">
              {budgetAlerts.map((b) => {
                const left = Math.max(0, b.limit - b.spent);
                const over = Math.max(0, b.spent - b.limit);
                return (
                  <button
                    key={b.category}
                    type="button"
                    onClick={() => openBudgetEdit(b.category, b.limit)}
                    className="w-full text-left rounded-[22px] bg-white border border-[#EBE4DB] hover:border-[#D6C9BA] p-4 space-y-3 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#292522]">
                        {b.category}
                        <Pencil className="w-3 h-3 text-[#968C83]" />
                      </span>
                      <span
                        className={`rounded-full text-[10.5px] font-bold px-2.5 py-0.5 num ${
                          b.status === 'exceeded'
                            ? 'bg-[#B43C2E] text-white'
                            : b.status === 'warning'
                            ? 'bg-[#D8A64E] text-[#292522]'
                            : 'bg-[#ECF2E8] text-[#49633F]'
                        }`}
                      >
                        {b.pct}% spent
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div
                        className={`rounded-[12px] px-3 py-2 ${
                          b.status === 'exceeded'
                            ? 'bg-[#FCECE9] border-[1.5px] border-[#B43C2E]'
                            : 'bg-[#FFFDF9] border-[1.5px] border-[#D8A64E]'
                        }`}
                      >
                        <p className="text-[10px] font-medium text-[#7A7169]">
                          {over > 0 ? 'Over budget' : 'Left this month'}
                        </p>
                        <MoneyNumber
                          amount={over > 0 ? over : left}
                          className={`text-[15.5px] font-bold mt-0.5 ${
                            over > 0 ? 'text-[#B43C2E]' : 'text-[#292522]'
                          }`}
                          symbolClassName="text-[10px] font-semibold opacity-70 align-top mr-0.5"
                        />
                      </div>
                      <div className="rounded-[12px] bg-[#F4EFE8] px-3 py-2">
                        <p className="text-[10px] font-medium text-[#7A7169]">Monthly cap</p>
                        <MoneyNumber
                          amount={b.limit}
                          className="text-[15.5px] font-bold text-[#292522] mt-0.5"
                          symbolClassName="text-[10px] font-semibold opacity-70 align-top mr-0.5"
                        />
                      </div>
                    </div>

                    <PillProgressBar
                      percent={b.pct}
                      color={
                        b.status === 'exceeded'
                          ? '#B43C2E'
                          : b.status === 'warning'
                          ? '#D8A64E'
                          : '#66845A'
                      }
                      height="h-3"
                    />
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {subView === 'apps' && (
        <div className="space-y-2.5">
          {merchants.length > 0 ? (
            merchants.map((m) => (
              <button
                key={m.merchant}
                type="button"
                onClick={() => onInspectMerchant(m.merchant)}
                className="w-full rounded-[18px] bg-white border border-[#EBE4DB] hover:border-[#D3C4B4] p-3.5 flex items-center gap-3 text-left cursor-pointer"
              >
                <MerchantBadge name={m.merchant} category={m.category} size="md" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[13.5px] font-semibold text-[#292522] truncate">{m.merchant}</p>
                    {m.isEssentialMajority && (
                      <span className="rounded-full bg-[#ECF2E8] text-[#49633F] text-[10px] font-semibold px-1.5 py-0.5 shrink-0">
                        Need
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#7A7169]">
                    {m.count} orders · Avg {formatINR(m.avgAmount)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[14.5px] font-bold text-[#292522] num">{formatINR(m.amount)}</p>
                  {m.deltaPercent !== null && (
                    <p
                      className={`text-[10.5px] font-semibold num ${
                        m.deltaPercent > 0 ? 'text-[#C65D35]' : 'text-[#49633F]'
                      }`}
                    >
                      {m.deltaPercent > 0 ? '+' : ''}
                      {m.deltaPercent}% MoM
                    </p>
                  )}
                </div>
              </button>
            ))
          ) : (
            <p className="p-6 text-center text-[13px] text-[#7A7169]">No merchant data yet.</p>
          )}
        </div>
      )}

      {subView === 'ledger' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#968C83] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search merchant or category…"
              className="w-full rounded-full border border-[#E6DDD2] bg-white pl-10 pr-4 py-2.5 text-[13px] text-[#292522] placeholder:text-[#968C83] focus:border-[#9E4529] focus:outline-none"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {(['all', 'discretionary', 'essential'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setNecessityFilter(f)}
                className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold shrink-0 cursor-pointer ${
                  necessityFilter === f
                    ? 'bg-[#292522] text-[#FFF7ED]'
                    : 'bg-[#F2EDE6] text-[#5A524B]'
                }`}
              >
                {f === 'all' ? 'All' : f === 'discretionary' ? 'Discretionary' : 'Essential'}
              </button>
            ))}
            <select
              aria-label="Filter by category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="rounded-full bg-[#F2EDE6] px-3 py-1.5 text-[11.5px] font-semibold text-[#5A524B] shrink-0"
            >
              <option value="All">All categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            {filteredTx.length > 0 ? (
              filteredTx.map((tx) => {
                const acc = accountMap.get(tx.accountId);
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    className="w-full rounded-[16px] bg-white border border-[#EEE8E0] hover:border-[#D9CFC3] px-3.5 py-2.5 flex items-center gap-3 text-left cursor-pointer"
                  >
                    <MerchantBadge name={tx.merchant} category={tx.category} size="sm" />
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold text-[#292522] truncate">{tx.merchant}</p>
                      <p className="text-[11px] text-[#7A7169] truncate">
                        {formatShortDate(tx.date)} · {acc?.name ?? 'Account'}
                      </p>
                    </div>
                    <span
                      className={`text-[13.5px] font-bold num shrink-0 ${
                        tx.type === 'income'
                          ? 'text-[#49633F]'
                          : tx.type === 'transfer'
                          ? 'text-[#7A7169]'
                          : 'text-[#C65D35]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'transfer' ? '' : '-'}
                      {formatINR(tx.amount)}
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="p-6 text-center text-[13px] text-[#7A7169]">No matching transactions.</p>
            )}
          </div>
        </div>
      )}

      {/* Edit Budget Sheet */}
      <SheetModal
        open={Boolean(editingBudget)}
        onClose={() => setEditingBudget(null)}
        title={`Edit ${editingBudget?.category ?? ''} budget`}
        subtitle="Get gentle warnings when you cross 80% of this monthly cap."
      >
        <form onSubmit={handleBudgetSubmit} className="space-y-4">
          <div>
            <label className={labelCls} htmlFor="budget-limit">
              Monthly limit (₹)
            </label>
            <input
              id="budget-limit"
              type="number"
              min="100"
              step="100"
              required
              value={budgetValue}
              onChange={(e) => setBudgetValue(e.target.value)}
              className={inputCls}
            />
          </div>
          <button type="submit" className={`${primaryBtnCls} w-full`}>
            Save budget limit
          </button>
        </form>
      </SheetModal>
    </div>
  );
}
