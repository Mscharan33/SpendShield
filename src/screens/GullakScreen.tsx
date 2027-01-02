import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  GraduationCap,
  Heart,
  Home,
  Pause,
  Pencil,
  Plane,
  Play,
  Plus,
  Shield,
  Smartphone,
  Target,
  Trash2,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AppState, GoalContribution, GoalStatus, SavingsChallenge, SavingsGoal } from '../types';
import { computeGoalSaved, computeGullakSummary } from '../lib/finance';
import {
  addDaysISO,
  currentMonthKey,
  daysBetween,
  formatCompactINR,
  formatINR,
  formatShortDate,
  generateId,
  percent,
  previousMonthKey,
  todayISO,
} from '../lib/format';
import { GoldCoinIcon, GullakArt } from '../components/BrandIcons';
import { InlineChip, MoneyNumber, PillProgressBar } from '../components/FinmaUI';
import { SheetModal, inputCls, labelCls, primaryBtnCls, secondaryBtnCls } from '../components/SheetModal';
import { confirmAction } from '../lib/confirm';
import { ChallengeCard, ChallengeModal } from './ChallengeScreen';

interface GullakScreenProps {
  state: AppState;
  onAddGoal: (goal: SavingsGoal) => void;
  onUpdateGoal: (goal: SavingsGoal) => void;
  onDeleteGoal: (goalId: string) => void;
  onAddContribution: (goalId: string, contribution: GoalContribution) => void;
  onChallengeChange: (next: SavingsChallenge | undefined) => void;
  onToast: (message: string) => void;
}

const GOAL_CATEGORIES: SavingsGoal['category'][] = [
  'Travel',
  'Gadget',
  'Gift',
  'Safety',
  'Education',
  'Home',
  'Custom',
];

function getGoalIcon(category: SavingsGoal['category']) {
  switch (category) {
    case 'Travel':
      return Plane;
    case 'Gadget':
      return Smartphone;
    case 'Gift':
      return Heart;
    case 'Safety':
      return Shield;
    case 'Education':
      return GraduationCap;
    case 'Home':
      return Home;
    default:
      return Target;
  }
}

export function GullakScreen({
  state,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onAddContribution,
  onChallengeChange,
  onToast,
}: GullakScreenProps) {
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | GoalStatus>('all');
  const [coinBurstKey, setCoinBurstKey] = useState(0);
  const [lastDropAmount, setLastDropAmount] = useState<number | null>(null);

  const [goalSheetOpen, setGoalSheetOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [depositGoal, setDepositGoal] = useState<SavingsGoal | null>(null);
  const [historyGoal, setHistoryGoal] = useState<SavingsGoal | null>(null);

  const [gName, setGName] = useState('');
  const [gCat, setGCat] = useState<SavingsGoal['category']>('Travel');
  const [gTarget, setGTarget] = useState('');
  const [gMonthly, setGMonthly] = useState('');
  const [gDeadline, setGDeadline] = useState(addDaysISO(todayISO(), 90));
  const [gNotes, setGNotes] = useState('');

  const [depAmount, setDepAmount] = useState('500');
  const [depDate, setDepDate] = useState(todayISO());
  const [depNote, setDepNote] = useState('');

  const today = todayISO();
  const summary = useMemo(() => computeGullakSummary(state.goals, currentMonthKey()), [state.goals]);

  // Cumulative 4-month Gullak growth spline (Finma #1252 Balances curve)
  const growthData = useMemo(() => {
    const m0 = currentMonthKey(today);
    const keys = [
      previousMonthKey(previousMonthKey(previousMonthKey(m0))),
      previousMonthKey(previousMonthKey(m0)),
      previousMonthKey(m0),
      m0,
    ];
    const allContribs = state.goals.flatMap((g) => g.contributions);
    return keys.map((key) => {
      const [y, m] = key.split('-').map(Number);
      const label = new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short' });
      const cumulative = allContribs
        .filter((c) => c.date.slice(0, 7) <= key)
        .reduce((s, c) => s + c.amount, 0);
      return { label, saved: cumulative };
    });
  }, [state.goals, today]);

  const visibleGoals = useMemo(
    () => state.goals.filter((g) => (filter === 'all' ? true : g.status === filter)),
    [state.goals, filter]
  );

  function openNewGoal() {
    setEditingGoal(null);
    setGName('');
    setGCat('Travel');
    setGTarget('');
    setGMonthly('');
    setGDeadline(addDaysISO(today, 90));
    setGNotes('');
    setGoalSheetOpen(true);
  }

  function openEditGoal(goal: SavingsGoal) {
    setEditingGoal(goal);
    setGName(goal.name);
    setGCat(goal.category);
    setGTarget(String(goal.targetAmount));
    setGMonthly(String(goal.monthlyTarget));
    setGDeadline(goal.deadline);
    setGNotes(goal.notes ?? '');
    setGoalSheetOpen(true);
  }

  function handleSaveGoal(e: React.FormEvent) {
    e.preventDefault();
    const target = Number(gTarget);
    const monthly = Number(gMonthly) || 0;
    if (!gName.trim() || !Number.isFinite(target) || target <= 0) return;

    if (editingGoal) {
      onUpdateGoal({
        ...editingGoal,
        name: gName.trim(),
        category: gCat,
        targetAmount: Math.round(target),
        monthlyTarget: Math.round(monthly),
        deadline: gDeadline,
        notes: gNotes.trim() || undefined,
      });
      onToast(`Updated "${gName.trim()}"`);
    } else {
      onAddGoal({
        id: generateId('goal'),
        name: gName.trim(),
        category: gCat,
        targetAmount: Math.round(target),
        monthlyTarget: Math.round(monthly),
        deadline: gDeadline,
        status: 'active',
        createdAt: today,
        notes: gNotes.trim() || undefined,
        contributions: [],
      });
      onToast(`Created Gullak goal "${gName.trim()}"`);
    }
    setGoalSheetOpen(false);
  }

  function triggerCoinAnimation(amount: number) {
    setLastDropAmount(amount);
    setCoinBurstKey((k) => k + 1);
    window.setTimeout(() => setLastDropAmount(null), 1600);
  }

  function handleDeposit(e: React.FormEvent) {
    e.preventDefault();
    if (!depositGoal) return;
    const amt = Number(depAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    onAddContribution(depositGoal.id, {
      id: generateId('gc'),
      amount: Math.round(amt),
      date: depDate,
      note: depNote.trim() || 'Manual Gullak drop',
    });
    const targetName = depositGoal.name;
    setDepositGoal(null);
    setDepNote('');
    setDepAmount('500');
    triggerCoinAnimation(Math.round(amt));
    onToast(`Dropped ${formatINR(amt)} into ${targetName}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function togglePause(goal: SavingsGoal) {
    const nextStatus: GoalStatus = goal.status === 'paused' ? 'active' : 'paused';
    onUpdateGoal({ ...goal, status: nextStatus });
    onToast(nextStatus === 'paused' ? `Paused "${goal.name}"` : `Resumed "${goal.name}"`);
  }

  function markCompleted(goal: SavingsGoal) {
    onUpdateGoal({ ...goal, status: 'completed' });
    onToast(`Marked "${goal.name}" completed!`);
  }

  return (
    <div className="space-y-6 pb-6">
      <header className="-mx-4 -mt-2 gullak-hero text-white px-4 pt-5 pb-5 rounded-b-[28px]">
        <div className="relative z-10 flex items-start justify-between gap-2">
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#D5DEFB]">Goal-Based Savings</p>
            <h1 className="text-[22px] font-extrabold tracking-tight mt-0.5 leading-tight">
              My Digital Gullaks
            </h1>
          </div>
          <button
            type="button"
            onClick={openNewGoal}
            className="inline-flex items-center gap-1 rounded-full bg-white/18 hover:bg-white/28 border border-white/25 text-white text-[11.5px] font-bold px-3 py-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> New goal
          </button>
        </div>

        <div className="flex items-center gap-3.5 mt-4 rounded-2xl bg-white/12 backdrop-blur-sm border border-white/15 p-3.5">
          <div className="relative w-[78px] h-[78px] rounded-2xl bg-[#F2F5FF] flex items-center justify-center shrink-0 overflow-visible">
            {coinBurstKey > 0 && lastDropAmount !== null && (
              <div
                key={coinBurstKey}
                className="absolute top-1 left-1/2 z-20 pointer-events-none animate-coin-drop"
              >
                <GoldCoinIcon className="w-7 h-7 drop-shadow-md" />
              </div>
            )}
            <GullakArt
              key={`pot-${coinBurstKey}`}
              className={`w-[72px] h-[72px] select-none ${
                coinBurstKey > 0 && lastDropAmount !== null ? 'animate-gullak-bounce' : ''
              }`}
            />
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-[10.5px] text-[#E4EAFE]">Total Saved ({summary.activeCount} active goals)</p>
            <p key={summary.totalSaved} className="text-[25px] font-extrabold num leading-tight animate-number-flip">
              {formatINR(summary.totalSaved)}
            </p>
            <div className="mt-2 space-y-1">
              <PillProgressBar percent={summary.progressPct} color="#FCD34D" trackColor="rgba(255,255,255,0.22)" height="h-2" />
              <div className="flex justify-between text-[10px] text-[#E4EAFE] num">
                <span className="font-bold text-white">{summary.progressPct}% overall</span>
                <span>{formatINR(summary.remaining)} left</span>
              </div>
            </div>
          </div>
        </div>
        <p className="text-[10px] text-[#E4EAFE]/80 text-center mt-2.5">
          Virtual savings pockets — does not debit your bank accounts automatically.
        </p>
      </header>

      <ChallengeCard challenge={state.challenge} onOpen={() => setChallengeOpen(true)} />

      {/* FINMA #1252 — Balances Spline Card for Gullak Growth */}
      <section className="rounded-[24px] bg-white border border-[#E3E8EF] p-4.5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11.5px] font-medium text-[#667085]">Savings growth</p>
            <MoneyNumber
              amount={summary.monthlyContributions}
              sign="+"
              suffix="this month"
              className="text-[22px] font-bold text-[#2F6B4F] mt-1"
              symbolClassName="text-[13px] font-semibold text-[#3E8763] align-top mr-0.5"
            />
          </div>
          <span className="rounded-full bg-[#EAF3EE] text-[#2F6B4F] text-[11px] font-semibold px-2.5 py-1 num">
            {summary.activeCount} active
          </span>
        </div>

        <div className="h-[135px] w-full -ml-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={growthData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="gullakGrowthGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3E8763" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#3E8763" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#717D94', fontSize: 11, fontWeight: 500 }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#838EA2', fontSize: 10 }}
                tickFormatter={(v) => formatCompactINR(v).replace('₹', '')}
              />
              <Tooltip
                cursor={{ stroke: '#C4C9D2', strokeDasharray: '3 3' }}
                contentStyle={{
                  backgroundColor: '#0F172A',
                  border: 'none',
                  borderRadius: '12px',
                  color: '#F2F5FF',
                  fontSize: '12px',
                  padding: '6px 10px',
                }}
                formatter={(v: number) => [formatINR(v), 'Total saved']}
              />
              <Area
                type="monotone"
                dataKey="saved"
                stroke="#3E8763"
                strokeWidth={2.5}
                fill="url(#gullakGrowthGrad)"
                dot={{ r: 3.5, fill: '#3E8763', stroke: '#FFFFFF', strokeWidth: 2 }}
                activeDot={{ r: 5.5, fill: '#2F5BEA', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Filter Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {(['all', 'active', 'paused', 'completed'] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold capitalize shrink-0 cursor-pointer ${
              filter === status
                ? 'bg-[#2F5BEA] text-white'
                : 'bg-[#F1F5F9] text-[#475569]'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* FINMA #1251 — Goal Cards */}
      <div className="space-y-3">
        {visibleGoals.length > 0 ? (
          visibleGoals.map((goal) => {
            const Icon = getGoalIcon(goal.category);
            const saved = computeGoalSaved(goal);
            const pct = percent(saved, goal.targetAmount);
            const rem = Math.max(0, goal.targetAmount - saved);
            const daysLeft = Math.max(0, daysBetween(today, goal.deadline));
            return (
              <article
                key={goal.id}
                className={`rounded-[24px] bg-white border border-[#E3E8EF] p-4 space-y-3.5 ${
                  goal.status === 'paused' ? 'opacity-75' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-[13px] flex items-center justify-center shrink-0 ${
                        goal.status === 'completed'
                          ? 'bg-[#EAF3EE] text-[#2F6B4F]'
                          : goal.status === 'paused'
                          ? 'bg-[#EDF0F5] text-[#667085]'
                          : 'bg-[#E4EAFE] text-[#1E3FB8]'
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-bold text-[#0F172A] truncate">{goal.name}</h3>
                      <p className="text-[11px] text-[#667085]">
                        Target {formatShortDate(goal.deadline)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold num shrink-0 ${
                      goal.status === 'completed'
                        ? 'bg-[#3E8763] text-white'
                        : goal.status === 'paused'
                        ? 'bg-[#DEE1E6] text-[#475467]'
                        : 'bg-[#2F5BEA] text-white'
                    }`}
                  >
                    {goal.status === 'completed'
                      ? 'Completed'
                      : goal.status === 'paused'
                      ? 'Paused'
                      : `${daysLeft}d · ${pct}%`}
                  </span>
                </div>

                {/* Finma #1251 2-up Stat Boxes */}
                <div className="grid grid-cols-2 gap-2">
                  <div
                    className={`rounded-[13px] px-3 py-2.5 ${
                      goal.status === 'completed'
                        ? 'bg-[#EAF3EE]'
                        : 'bg-[#FFFDF9] border-[1.5px] border-[#D8A64E]'
                    }`}
                  >
                    <p className="text-[10.5px] font-medium text-[#667085]">
                      {rem > 0 ? 'Left to reach' : 'Target met'}
                    </p>
                    <MoneyNumber
                      amount={rem > 0 ? rem : saved}
                      className="text-[16.5px] font-bold text-[#0F172A] mt-0.5"
                      symbolClassName="text-[10.5px] font-semibold opacity-70 align-top mr-0.5"
                    />
                  </div>
                  <div className="rounded-[13px] bg-[#ECEDF0] px-3 py-2.5">
                    <p className="text-[10.5px] font-medium text-[#667085]">Saved / goal</p>
                    <MoneyNumber
                      amount={saved}
                      suffix={`of ${formatCompactINR(goal.targetAmount)}`}
                      className="text-[16.5px] font-bold text-[#0F172A] mt-0.5"
                      symbolClassName="text-[10.5px] font-semibold opacity-70 align-top mr-0.5"
                    />
                  </div>
                </div>

                <PillProgressBar
                  percent={pct}
                  color={
                    goal.status === 'completed'
                      ? '#3E8763'
                      : goal.status === 'paused'
                      ? '#8C95A8'
                      : '#2F5BEA'
                  }
                  height="h-3"
                />

                <div className="flex items-center gap-2 pt-0.5">
                  {goal.status !== 'completed' && (
                    <InlineChip
                      tone="solid"
                      onClick={() => {
                        setDepositGoal(goal);
                        setDepAmount(String(Math.min(Math.max(500, Math.round(rem / 4)), 2000)));
                        setDepDate(today);
                        setDepNote('');
                      }}
                      className="flex-1 py-2"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add money
                    </InlineChip>
                  )}
                  <InlineChip tone="neutral" onClick={() => setHistoryGoal(goal)} className="py-2">
                    History ({goal.contributions.length})
                  </InlineChip>
                  <button
                    type="button"
                    onClick={() => openEditGoal(goal)}
                    aria-label={`Edit ${goal.name}`}
                    className="w-8 h-8 rounded-full bg-[#EDF0F5] text-[#475467] hover:bg-[#D9DCE2] flex items-center justify-center cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {goal.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => togglePause(goal)}
                      aria-label={goal.status === 'paused' ? `Resume ${goal.name}` : `Pause ${goal.name}`}
                      className="w-8 h-8 rounded-full bg-[#EDF0F5] text-[#475467] hover:bg-[#D9DCE2] flex items-center justify-center cursor-pointer"
                    >
                      {goal.status === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>
              </article>
            );
          })
        ) : (
          <div className="rounded-[24px] bg-white border border-dashed border-[#C6CBD4] p-6 text-center">
            <p className="text-[15px] font-bold text-[#0F172A]">No {filter === 'all' ? '' : filter} goals yet</p>
            <p className="text-[12.5px] text-[#667085] mt-1 mb-3">
              Start a pocket for Goa Trip, Emergency Fund, or a New Smartphone.
            </p>
            <InlineChip tone="solid" onClick={openNewGoal}>
              <Plus className="w-3.5 h-3.5" /> Create first goal
            </InlineChip>
          </div>
        )}
      </div>

      {/* Create / Edit Goal Sheet */}
      <SheetModal
        open={goalSheetOpen}
        onClose={() => setGoalSheetOpen(false)}
        title={editingGoal ? 'Edit savings goal' : 'Create a Gullak goal'}
        subtitle="Track virtually until you are ready to spend or invest."
      >
        <form onSubmit={handleSaveGoal} className="space-y-3.5">
          <div>
            <label className={labelCls} htmlFor="g-name">Goal name</label>
            <input id="g-name" required placeholder="e.g., Goa Trip, Laptop Purchase" value={gName} onChange={(e) => setGName(e.target.value)} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="g-cat">Category</label>
              <select id="g-cat" value={gCat} onChange={(e) => setGCat(e.target.value as SavingsGoal['category'])} className={inputCls}>
                {GOAL_CATEGORIES.map((c) => (<option key={c} value={c}>{c}</option>))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="g-target">Target amount (₹)</label>
              <input id="g-target" type="number" required min="100" value={gTarget} onChange={(e) => setGTarget(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="g-monthly">Monthly target (₹)</label>
              <input id="g-monthly" type="number" min="0" value={gMonthly} onChange={(e) => setGMonthly(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="g-date">Deadline</label>
              <input id="g-date" type="date" required value={gDeadline} onChange={(e) => setGDeadline(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="g-notes">Notes (optional)</label>
            <input id="g-notes" placeholder="Why this goal matters to you" value={gNotes} onChange={(e) => setGNotes(e.target.value)} className={inputCls} />
          </div>
          <div className="flex gap-2 pt-1">
            {editingGoal && (
              <button
                type="button"
                onClick={() => {
                  if (!confirmAction(`Delete "${editingGoal.name}"?`, 'Its saved history is removed too. This cannot be undone.')) return;
                  onDeleteGoal(editingGoal.id);
                  setGoalSheetOpen(false);
                  onToast(`Deleted "${editingGoal.name}"`);
                }}
                className="inline-flex items-center justify-center rounded-xl border border-[#E8C8C3] bg-[#FCECE9] text-[#B43C2E] px-3.5 py-2.5 cursor-pointer"
                aria-label="Delete goal"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button type="submit" className={`${primaryBtnCls} flex-1`}>
              {editingGoal ? 'Save changes' : 'Create goal'}
            </button>
          </div>
        </form>
      </SheetModal>

      <ChallengeModal
        open={challengeOpen}
        onClose={() => setChallengeOpen(false)}
        challenge={state.challenge}
        onChange={onChallengeChange}
        onToast={onToast}
      />

      {/* Deposit into Gullak Sheet */}
      <SheetModal
        open={Boolean(depositGoal)}
        onClose={() => setDepositGoal(null)}
        title={`Drop money into ${depositGoal?.name ?? ''}`}
        subtitle="Adds to your virtual Gullak tracker — no bank debit occurs."
      >
        <form onSubmit={handleDeposit} className="space-y-4">
          <div className="flex gap-2">
            {[200, 500, 1000, 2500].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setDepAmount(String(amt))}
                className={`flex-1 py-2 rounded-full text-[12px] font-semibold cursor-pointer num ${
                  depAmount === String(amt)
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-[#EDF0F5] text-[#0F172A]'
                }`}
              >
                +₹{amt}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="dep-amt">Amount (₹)</label>
              <input id="dep-amt" type="number" min="1" required value={depAmount} onChange={(e) => setDepAmount(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="dep-date">Date</label>
              <input id="dep-date" type="date" required value={depDate} onChange={(e) => setDepDate(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="dep-note">Note (optional)</label>
            <input id="dep-note" placeholder="e.g., Skipped Zomato tonight" value={depNote} onChange={(e) => setDepNote(e.target.value)} className={inputCls} />
          </div>
          <button type="submit" className={`${primaryBtnCls} w-full`}>
            Drop coin into Gullak
          </button>
        </form>
      </SheetModal>

      {/* Contribution History Sheet */}
      <SheetModal
        open={Boolean(historyGoal)}
        onClose={() => setHistoryGoal(null)}
        title={historyGoal?.name ?? 'Contribution history'}
        subtitle={historyGoal ? `${formatINR(computeGoalSaved(historyGoal))} saved of ${formatINR(historyGoal.targetAmount)}` : ''}
      >
        {historyGoal && historyGoal.contributions.length > 0 ? (
          <ul className="divide-y divide-[#E6E8EC]">
            {[...historyGoal.contributions]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((c) => (
                <li key={c.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13.5px] font-semibold text-[#0F172A]">{c.note || 'Gullak drop'}</p>
                    <p className="text-[11.5px] text-[#667085]">{formatShortDate(c.date)}</p>
                  </div>
                  <span className="text-[14px] font-bold text-[#2F6B4F] num">+{formatINR(c.amount)}</span>
                </li>
              ))}
          </ul>
        ) : (
          <p className="text-[13px] text-[#667085] py-4 text-center">No contributions yet.</p>
        )}
        {historyGoal && historyGoal.status !== 'completed' && (
          <button
            type="button"
            onClick={() => {
              markCompleted(historyGoal);
              setHistoryGoal(null);
            }}
            className={`${secondaryBtnCls} w-full mt-4`}
          >
            <CheckCircle2 className="w-4 h-4 text-[#2F6B4F]" />
            Mark goal as completed
          </button>
        )}
      </SheetModal>
    </div>
  );
}
