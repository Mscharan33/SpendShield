import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Pause, Pencil, Play, Plus, Trash2, Trophy } from 'lucide-react';
import { ChallengeDeposit, SavingsChallenge } from '../types';
import {
  CHALLENGE_DAYS,
  CHALLENGE_TARGET,
  DayRow,
  MonthSummary,
  addManualDeposit,
  buildInsights,
  buildSchedule,
  confirmDay,
  createChallenge,
  defaultStartDate,
  monthLabel,
  pauseChallenge,
  planProjection,
  removeDeposit,
  resumeChallenge,
  suggestedAmount,
  updateDeposit,
} from '../lib/challenge';
import { formatINR, generateId, todayISO } from '../lib/format';
import { parseAmount } from '../lib/validate';
import { confirmAction } from '../lib/confirm';
import { SheetModal, inputCls, labelCls, primaryBtnCls, secondaryBtnCls } from '../components/SheetModal';

function longDate(iso: string): string {
  const [y, , d] = iso.split('-').map(Number);
  return `${d} ${monthLabel(iso.slice(0, 7))} ${y}`;
}

function pctLabel(deposited: number, target: number): string {
  if (deposited <= 0) return '0%';
  const p = (deposited / target) * 100;
  return p < 1 ? `${p.toFixed(1)}%` : `${Math.round(p)}%`;
}

const STATUS_CLS: Record<DayRow['status'], string> = {
  completed: 'bg-[#DCF3E6] border-[#9AD3B3] text-[#1F6B47]',
  prefunded: 'bg-[#E4EAFE] border-[#B7C5F8] text-[#2F5BEA]',
  pending: 'bg-white border-[#E2E8F0] text-[#475569]',
};

// ---------- card shown inside Gullak ----------

export function ChallengeCard({ challenge, onOpen }: { challenge?: SavingsChallenge; onOpen: () => void }) {
  const today = todayISO();
  const s = useMemo(() => (challenge ? buildSchedule(challenge, today) : null), [challenge, today]);
  const pct = s ? Math.min(100, (s.deposited / CHALLENGE_TARGET) * 100) : 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full text-left rounded-[24px] bg-white border border-[#E3E8EF] p-4 cursor-pointer hover:border-[#B7C5F8] transition-colors"
    >
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-[#E4EAFE] text-[#2F5BEA] flex items-center justify-center shrink-0">
          <CalendarDays className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[14.5px] font-bold text-[#0F172A]">365-Day Savings Challenge</p>
          <p className="text-[12px] text-[#64748B]">
            {s
              ? `Day ${Math.max(s.currentDay, 0)} of ${CHALLENGE_DAYS} · ${formatINR(s.deposited)} of ${formatINR(CHALLENGE_TARGET)}`
              : `Save ₹1 on day 1 up to ₹365: ${formatINR(CHALLENGE_TARGET)} in a year`}
          </p>
        </div>
        <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
      </div>
      {s && (
        <div className="mt-3 h-2 rounded-full bg-[#EEF2F7] overflow-hidden">
          <div className="h-full rounded-full bg-[#2F5BEA]" style={{ width: `${pct}%` }} />
        </div>
      )}
      <p className="text-[10.5px] text-[#94A3B8] mt-2">Demo: numbers are sample data kept in this browser.</p>
    </button>
  );
}

// ---------- full challenge ----------

interface ModalProps {
  open: boolean;
  onClose: () => void;
  challenge?: SavingsChallenge;
  onChange: (next: SavingsChallenge | undefined) => void;
  onToast: (message: string) => void;
}

export function ChallengeModal({ open, onClose, challenge, onChange, onToast }: ModalProps) {
  const today = todayISO();
  const schedule = useMemo(() => (challenge ? buildSchedule(challenge, today) : null), [challenge, today]);
  const insights = useMemo(
    () => (challenge && schedule ? buildInsights(challenge, schedule) : []),
    [challenge, schedule]
  );

  const [startDate, setStartDate] = useState(defaultStartDate(today));
  const [planDaily, setPlanDaily] = useState('100');
  const [planDays, setPlanDays] = useState('120');
  const [error, setError] = useState('');

  const [monthKey, setMonthKey] = useState<string | null>(null);
  const [daySheet, setDaySheet] = useState<number | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [editing, setEditing] = useState<ChallengeDeposit | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);

  const projection = useMemo(
    () => planProjection(startDate, parseAmount(planDaily) ?? 0, Math.max(0, Number(planDays) || 0)),
    [startDate, planDaily, planDays]
  );

  function apply(result: ReturnType<typeof createChallenge>, message: string): boolean {
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    onChange(result.challenge);
    setError('');
    onToast(message);
    return true;
  }

  function handleStart() {
    apply(
      createChallenge({
        id: generateId('ch'),
        startDate,
        planDaily: parseAmount(planDaily) ?? 0,
        planDays: Number(planDays),
        today,
      }),
      'Challenge started (demo)'
    );
  }

  function openDay(row: DayRow) {
    if (!challenge || !row.due) return;
    setError('');
    setAmount(String(suggestedAmount(challenge, row.day)));
    setDaySheet(row.day);
  }

  function handleConfirmDay() {
    if (!challenge || daySheet === null) return;
    const value = parseAmount(amount);
    if (value === null) return setError('Enter an amount of at least ₹1.');
    if (!confirmAction(`Add ${formatINR(value)} for day ${daySheet}?`, 'This is recorded in the demo only. No money moves.')) return;
    if (apply(confirmDay(challenge, { id: generateId('chd'), day: daySheet, amount: value, today }), `Day ${daySheet} saved`)) {
      setDaySheet(null);
    }
  }

  function openManual(dep?: ChallengeDeposit) {
    setError('');
    setEditing(dep ?? null);
    setAmount(dep ? String(dep.amount) : '');
    setDate(dep ? dep.date : today);
    setManualOpen(true);
  }

  function handleManual() {
    if (!challenge) return;
    const value = parseAmount(amount);
    if (value === null) return setError('Enter an amount of at least ₹1.');
    const result = editing
      ? updateDeposit(challenge, editing.id, { amount: value, note: editing.note }, today)
      : addManualDeposit(challenge, { id: generateId('chd'), amount: value, date, today });
    if (apply(result, editing ? 'Deposit updated' : 'Deposit added')) setManualOpen(false);
  }

  function handleRemove(dep: ChallengeDeposit) {
    if (!challenge) return;
    if (!confirmAction(`Remove ${formatINR(dep.amount)} from ${longDate(dep.date)}?`, 'This cannot be undone.')) return;
    onChange(removeDeposit(challenge, dep.id));
    onToast('Deposit removed');
  }

  function handleTogglePause() {
    if (!challenge) return;
    const pausing = challenge.status === 'active';
    if (!confirmAction(pausing ? 'Pause the challenge?' : 'Resume the challenge?', pausing ? 'The day count stops until you resume.' : 'Days away are not counted against you.')) return;
    onChange(pausing ? pauseChallenge(challenge, today) : resumeChallenge(challenge, today));
  }

  function handleReset() {
    if (!confirmAction('Reset the challenge?', 'All deposits are removed. This cannot be undone.')) return;
    onChange(undefined);
    setMonthKey(null);
    onToast('Challenge reset');
  }

  const month: MonthSummary | undefined = schedule?.months.find((m) => m.key === monthKey);
  const activeRow = schedule?.rows.find((r) => r.day === daySheet);

  // ----- setup -----
  if (!challenge || !schedule) {
    return (
      <SheetModal open={open} onClose={onClose} title="365-Day Savings Challenge" subtitle="Demo: nothing here moves real money.">
        <div className="space-y-4">
          <p className="text-[13px] text-[#475569]">
            Save ₹1 on day 1, ₹2 on day 2, up to ₹365: {formatINR(CHALLENGE_TARGET)} in a year. A smart plan saves a bit more early so
            the hard year-end days are already covered.
          </p>
          <div>
            <label className={labelCls}>Start date (day 1)</label>
            <input className={inputCls} value={startDate} onChange={(e) => setStartDate(e.target.value)} placeholder="YYYY-MM-DD" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Daily amount (₹)</label>
              <input className={inputCls} inputMode="numeric" value={planDaily} onChange={(e) => setPlanDaily(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>For first (days)</label>
              <input className={inputCls} inputMode="numeric" value={planDays} onChange={(e) => setPlanDays(e.target.value)} />
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-3 text-[12.5px] text-[#475569] space-y-1">
            <p className="font-semibold text-[#0F172A]">Plan preview</p>
            {projection.months.slice(0, 4).map((m) => (
              <p key={m.key} className="flex justify-between">
                <span>{m.label}</span>
                <span className={m.extra >= 0 ? 'text-[#1F6B47]' : 'text-[#B43C2E]'}>
                  {m.extra >= 0 ? '+' : '−'}
                  {formatINR(Math.abs(m.extra))}
                </span>
              </p>
            ))}
            <p className="flex justify-between font-semibold text-[#0F172A] pt-1 border-t border-[#E2E8F0]">
              <span>Surplus for year end</span>
              <span>{formatINR(projection.surplus)}</span>
            </p>
          </div>
          {error && <p className="text-[12.5px] text-[#B43C2E]">{error}</p>}
          <button type="button" className={`${primaryBtnCls} w-full`} onClick={handleStart}>
            Start challenge
          </button>
        </div>
      </SheetModal>
    );
  }

  // ----- month calendar -----
  if (month) {
    const firstDow = new Date(`${month.days[0].date}T00:00:00Z`).getUTCDay();
    return (
      <>
        <SheetModal open={open} onClose={onClose} title={`${monthLabel(month.key, true)} ${month.year}`} subtitle={`${formatINR(month.actual)} saved of ${formatINR(month.required)}`}>
          <button type="button" onClick={() => setMonthKey(null)} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#2F5BEA] mb-3 cursor-pointer">
            <ChevronLeft className="w-4 h-4" /> All months
          </button>
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <span key={i} className="text-[10px] font-bold text-[#94A3B8]">{d}</span>
            ))}
            {Array.from({ length: firstDow }).map((_, i) => <span key={`b${i}`} />)}
            {month.days.map((r) => (
              <button
                key={r.day}
                type="button"
                disabled={!r.due}
                onClick={() => openDay(r)}
                aria-label={`Day ${r.day}, needs ₹${r.required}, ${r.status}`}
                className={`rounded-xl border py-1.5 leading-tight ${STATUS_CLS[r.status]} ${r.overdue ? 'ring-2 ring-[#E0A39A]' : ''} ${r.due ? 'cursor-pointer' : 'opacity-50 cursor-default'}`}
              >
                <span className="block text-[9.5px] opacity-70">{r.date.slice(8)}</span>
                <span className="block text-[11.5px] font-bold num">₹{r.required}</span>
              </button>
            ))}
          </div>
          <div className="flex gap-3 text-[10.5px] text-[#64748B] mt-3">
            <span>■ <span className="text-[#1F6B47]">Completed</span></span>
            <span>■ <span className="text-[#2F5BEA]">Pre-funded</span></span>
            <span>□ Pending</span>
            <span>Ringed = overdue</span>
          </div>
          <p className="text-[11px] text-[#94A3B8] mt-2">Tap a started day to confirm a deposit.</p>
        </SheetModal>
        {renderDaySheet()}
      </>
    );
  }

  // ----- overview -----
  return (
    <>
      <SheetModal open={open} onClose={onClose} title="365-Day Savings Challenge" subtitle="Demo: sample data, no real money or bank link.">
        <div className="space-y-4">
          <div className="rounded-2xl bg-gradient-to-br from-[#2F5BEA] to-[#1E3FB8] text-white p-4">
            <p className="text-[11px] text-[#E4EAFE]">
              {schedule.notStarted ? `Starts ${longDate(challenge.startDate)}` : `Day ${schedule.currentDay} of ${CHALLENGE_DAYS}`}
              {challenge.status === 'paused' ? ' · Paused' : ''}
            </p>
            <p className="text-[26px] font-extrabold num leading-tight">{formatINR(schedule.deposited)}</p>
            <p className="text-[11.5px] text-[#E4EAFE]">
              of {formatINR(CHALLENGE_TARGET)} · {pctLabel(schedule.deposited, CHALLENGE_TARGET)}
            </p>
            <div className="mt-2 h-2 rounded-full bg-white/25 overflow-hidden">
              <div className="h-full rounded-full bg-[#FCD34D]" style={{ width: `${Math.min(100, (schedule.deposited / CHALLENGE_TARGET) * 100)}%` }} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat label={schedule.aheadBy >= 0 ? 'Ahead by' : 'Behind by'} value={formatINR(Math.abs(schedule.aheadBy))} tone={schedule.aheadBy >= 0 ? 'good' : 'bad'} />
            <Stat label="Future fund" value={formatINR(schedule.fund)} tone="blue" />
            <Stat label="Still to save" value={formatINR(schedule.remaining)} />
          </div>

          {insights.length > 0 && (
            <ul className="rounded-2xl bg-white border border-[#E2E8F0] p-3 space-y-1.5 text-[12.5px] text-[#334155]">
              {insights.map((line) => (
                <li key={line}>• {line}</li>
              ))}
            </ul>
          )}

          {schedule.windows.length > 0 && (
            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-3 space-y-2">
              <p className="text-[12.5px] font-semibold text-[#0F172A]">Year-end fund</p>
              {schedule.windows.map((w) => (
                <div key={w.key}>
                  <div className="flex justify-between text-[11.5px] text-[#475569]">
                    <span>{w.label}</span>
                    <span className="num">{formatINR(w.funded)} / {formatINR(w.target)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#EEF2F7] overflow-hidden mt-1">
                    <div className="h-full bg-[#4A72F0]" style={{ width: `${w.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div>
            <p className="text-[12.5px] font-semibold text-[#0F172A] mb-2">Months</p>
            <div className="grid grid-cols-3 gap-2">
              {schedule.months.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMonthKey(m.key)}
                  className="rounded-xl bg-white border border-[#E2E8F0] hover:border-[#B7C5F8] p-2 text-left cursor-pointer"
                >
                  <span className="block text-[12.5px] font-bold text-[#0F172A]">{m.label} <span className="text-[10px] font-medium text-[#94A3B8]">&rsquo;{String(m.year).slice(2)}</span></span>
                  <span className="block text-[10.5px] text-[#64748B] num">{formatINR(m.actual)} / {formatINR(m.required)}</span>
                  {m.fullyCovered && <span className="text-[10px] text-[#1F6B47] font-semibold">Covered</span>}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <button type="button" className={`${primaryBtnCls} flex-1`} onClick={() => openManual()} disabled={challenge.status === 'paused'}>
              <Plus className="w-4 h-4" /> Add deposit
            </button>
            <button type="button" className={secondaryBtnCls} onClick={() => setHistoryOpen(true)}>History</button>
          </div>
          <div className="flex gap-2">
            <button type="button" className={`${secondaryBtnCls} flex-1`} onClick={handleTogglePause}>
              {challenge.status === 'active' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {challenge.status === 'active' ? 'Pause' : 'Resume'}
            </button>
            <button type="button" className={`${secondaryBtnCls} flex-1 text-[#B43C2E]`} onClick={handleReset}>
              <Trash2 className="w-4 h-4" /> Reset
            </button>
          </div>
          {schedule.deposited >= CHALLENGE_TARGET && (
            <p className="flex items-center gap-2 text-[13px] font-semibold text-[#1F6B47]">
              <Trophy className="w-4 h-4" /> Goal complete!
            </p>
          )}
        </div>
      </SheetModal>

      {renderDaySheet()}

      <SheetModal open={manualOpen} onClose={() => setManualOpen(false)} title={editing ? 'Edit deposit' : 'Add deposit'} subtitle="Demo only: no bank debit.">
        <div className="space-y-3">
          <div>
            <label className={labelCls}>Amount (₹)</label>
            <input className={inputCls} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </div>
          {!editing && (
            <div>
              <label className={labelCls}>Date</label>
              <input className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} placeholder="YYYY-MM-DD" />
            </div>
          )}
          {error && <p className="text-[12.5px] text-[#B43C2E]">{error}</p>}
          <button type="button" className={`${primaryBtnCls} w-full`} onClick={handleManual}>
            {editing ? 'Save changes' : 'Add deposit'}
          </button>
        </div>
      </SheetModal>

      <SheetModal open={historyOpen} onClose={() => setHistoryOpen(false)} title="Deposit history" subtitle={`${challenge.deposits.length} deposits`}>
        {challenge.deposits.length === 0 ? (
          <p className="text-[13px] text-[#64748B]">No deposits yet.</p>
        ) : (
          <ul className="space-y-2">
            {[...challenge.deposits]
              .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
              .map((d) => (
                <li key={d.id} className="flex items-center gap-2 rounded-xl bg-white border border-[#E2E8F0] px-3 py-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-[13.5px] font-bold text-[#0F172A] num">{formatINR(d.amount)}</p>
                    <p className="text-[11px] text-[#64748B]">{longDate(d.date)}{d.day ? ` · Day ${d.day}` : ''}</p>
                  </div>
                  <button type="button" aria-label="Edit deposit" className="p-1.5 text-[#64748B] cursor-pointer" onClick={() => { setHistoryOpen(false); openManual(d); }}>
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button type="button" aria-label="Remove deposit" className="p-1.5 text-[#B43C2E] cursor-pointer" onClick={() => handleRemove(d)}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
          </ul>
        )}
      </SheetModal>
    </>
  );

  function renderDaySheet() {
    return (
      <SheetModal
        open={daySheet !== null && Boolean(activeRow)}
        onClose={() => setDaySheet(null)}
        title={activeRow ? `Day ${activeRow.day}` : 'Day'}
        subtitle={activeRow ? `${longDate(activeRow.date)} · needs ${formatINR(activeRow.required)}` : undefined}
      >
        {activeRow && (
          <div className="space-y-3">
            <p className="text-[12.5px] text-[#475569]">
              {activeRow.status === 'completed' ? 'Completed' : activeRow.status === 'prefunded' ? 'Pre-funded' : 'Pending'}
              {activeRow.confirmed ? ' · already confirmed' : ''}
            </p>
            {!activeRow.confirmed && (
              <>
                <div>
                  <label className={labelCls}>Amount (₹)</label>
                  <input className={inputCls} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
                </div>
                {error && <p className="text-[12.5px] text-[#B43C2E]">{error}</p>}
                <button type="button" className={`${primaryBtnCls} w-full`} onClick={handleConfirmDay}>
                  Confirm deposit
                </button>
              </>
            )}
          </div>
        )}
      </SheetModal>
    );
  }
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'bad' | 'blue' }) {
  const color = tone === 'good' ? 'text-[#1F6B47]' : tone === 'bad' ? 'text-[#B43C2E]' : tone === 'blue' ? 'text-[#2F5BEA]' : 'text-[#0F172A]';
  return (
    <div className="rounded-xl bg-white border border-[#E2E8F0] p-2">
      <p className="text-[10px] text-[#64748B]">{label}</p>
      <p className={`text-[13.5px] font-bold num ${color}`}>{value}</p>
    </div>
  );
}
