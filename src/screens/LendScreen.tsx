import React, { useMemo, useState } from 'react';
import { BellRing, CheckCircle2, Clock, Plus, Search, Trash2 } from 'lucide-react';
import { AppState, ComputedLoanStatus, LoanDirection, LoanRecord, Repayment } from '../types';
import {
  computeLoanOutstanding,
  computeLoanRepaid,
  computeLoanStatus,
  computeLoanSummary,
} from '../lib/finance';
import { addDaysISO, formatINR, formatLongDate, formatShortDate, generateId, todayISO } from '../lib/format';
import { InlineChip, MoneyNumber } from '../components/FinmaUI';
import { SheetModal, inputCls, labelCls, primaryBtnCls } from '../components/SheetModal';
import { confirmAction } from '../lib/confirm';

interface LendScreenProps {
  state: AppState;
  onAddLoan: (loan: LoanRecord) => void;
  onDeleteLoan: (loanId: string) => void;
  onAddRepayment: (loanId: string, repayment: Repayment) => void;
  onToast: (message: string) => void;
}

const STATUS_META: Record<ComputedLoanStatus, { label: string; bg: string; fg: string }> = {
  fully_paid: { label: 'Settled', bg: '#3E8763', fg: '#FFFFFF' },
  partially_paid: { label: 'Partial', bg: '#D8A64E', fg: '#0F172A' },
  pending: { label: 'Pending', bg: '#E5E7EC', fg: '#475467' },
  overdue: { label: 'Overdue', bg: '#B43C2E', fg: '#FFFFFF' },
};

export function LendScreen({
  state,
  onAddLoan,
  onDeleteLoan,
  onAddRepayment,
  onToast,
}: LendScreenProps) {
  const [direction, setDirection] = useState<LoanDirection>('lent');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ComputedLoanStatus>('all');

  const [newSheetOpen, setNewSheetOpen] = useState(false);
  const [detailLoan, setDetailLoan] = useState<LoanRecord | null>(null);
  const [repayLoan, setRepayLoan] = useState<LoanRecord | null>(null);

  const [personName, setPersonName] = useState('');
  const [relationship, setRelationship] = useState<LoanRecord['relationship']>('Friend');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(addDaysISO(todayISO(), 30));
  const [purpose, setPurpose] = useState('');
  const [method, setMethod] = useState<LoanRecord['paymentMethod']>('UPI');
  const [notes, setNotes] = useState('');

  const [repAmount, setRepAmount] = useState('');
  const [repDate, setRepDate] = useState(todayISO());
  const [repMethod, setRepMethod] = useState<Repayment['paymentMethod']>('UPI');
  const [repNote, setRepNote] = useState('');

  const summary = useMemo(() => computeLoanSummary(state.loans), [state.loans]);

  const activeLoanDetail = useMemo(
    () => (detailLoan ? state.loans.find((l) => l.id === detailLoan.id) ?? null : null),
    [detailLoan, state.loans]
  );

  const filteredLoans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.loans
      .filter((loan) => loan.direction === direction)
      .filter((loan) => {
        if (q) {
          const hay = `${loan.personName} ${loan.purpose} ${loan.date} ${loan.expectedRepaymentDate}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (statusFilter !== 'all' && computeLoanStatus(loan) !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.loans, direction, search, statusFilter]);

  function openNew() {
    setPersonName('');
    setRelationship('Friend');
    setAmount('');
    setDate(todayISO());
    setDueDate(addDaysISO(todayISO(), 30));
    setPurpose('');
    setMethod('UPI');
    setNotes('');
    setNewSheetOpen(true);
  }

  function handleAddLoan(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(amount);
    if (!personName.trim() || !Number.isFinite(num) || num <= 0) return;
    onAddLoan({
      id: generateId('loan'),
      direction,
      personName: personName.trim(),
      relationship,
      amount: Math.round(num),
      date,
      expectedRepaymentDate: dueDate,
      purpose: purpose.trim() || 'Personal expenses',
      paymentMethod: method,
      repayments: [],
      notes: notes.trim() || undefined,
    });
    setNewSheetOpen(false);
    onToast(
      direction === 'lent'
        ? `Logged ${formatINR(num)} lent to ${personName.trim()}`
        : `Logged ${formatINR(num)} borrowed from ${personName.trim()}`
    );
  }

  function openRepayment(loan: LoanRecord) {
    setRepayLoan(loan);
    setRepAmount(String(computeLoanOutstanding(loan)));
    setRepDate(todayISO());
    setRepMethod('UPI');
    setRepNote('');
  }

  function handleRepaySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!repayLoan) return;
    const out = computeLoanOutstanding(repayLoan);
    const num = Number(repAmount);
    if (!Number.isFinite(num) || num <= 0) return;
    const clampedAmt = Math.min(Math.round(num), out);
    onAddRepayment(repayLoan.id, {
      id: generateId('rep'),
      amount: clampedAmt,
      date: repDate,
      paymentMethod: repMethod,
      note: repNote.trim() || undefined,
    });
    setRepayLoan(null);
    onToast(
      clampedAmt >= out
        ? `Settled with ${repayLoan.personName}!`
        : `Recorded ${formatINR(clampedAmt)} partial repayment`
    );
  }

  function copyReminder(loan: LoanRecord) {
    const out = computeLoanOutstanding(loan);
    const text =
      loan.direction === 'lent'
        ? `Hi ${loan.personName}, gentle reminder regarding ${formatINR(out)} remaining from ${formatLongDate(
            loan.date
          )} (${loan.purpose}). Expected date: ${formatLongDate(loan.expectedRepaymentDate)}. Thanks!`
        : `Hi ${loan.personName}, noting down my pending repayment of ${formatINR(out)} (${loan.purpose}) due ${formatLongDate(
            loan.expectedRepaymentDate
          )}.`;
    navigator.clipboard?.writeText(text).catch(() => {});
    onToast('Copied polite reminder message');
  }

  return (
    <div className="space-y-6 pb-6">
      <header className="-mx-4 -mt-2 gullak-hero text-white px-4 pt-5 pb-5 rounded-b-[28px]">
        <div className="relative z-10">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#D5DEFB]">Personal Money Ledger</p>
              <h1 className="text-[22px] font-extrabold tracking-tight mt-0.5 leading-tight">
                Lend &amp; Loan
              </h1>
            </div>
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1 rounded-full bg-white/18 hover:bg-white/28 border border-white/25 text-white text-[11.5px] font-bold px-3 py-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Record
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 mt-4">
            <button
              type="button"
              onClick={() => setDirection('lent')}
              className={`text-left rounded-2xl p-3 transition-all cursor-pointer border ${
                direction === 'lent'
                  ? 'bg-white/22 border-[#FCD34D]/80 shadow-sm'
                  : 'bg-black/15 border-white/12'
              }`}
            >
              <p className="text-[10.5px] font-semibold text-[#D1FAE5]">Yet to Receive</p>
              <p className="text-[20px] font-extrabold num mt-0.5 text-white">
                {formatINR(summary.totalLentOutstanding)}
              </p>
              <p className="text-[10px] text-[#D5DEFB] mt-0.5">
                {summary.lentPeopleCount} {summary.lentPeopleCount === 1 ? 'person' : 'people'}
                {summary.overdueLentCount > 0 ? ` · ${summary.overdueLentCount} overdue` : ''}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setDirection('borrowed')}
              className={`text-left rounded-2xl p-3 transition-all cursor-pointer border ${
                direction === 'borrowed'
                  ? 'bg-white/22 border-[#FCD34D]/80 shadow-sm'
                  : 'bg-black/15 border-white/12'
              }`}
            >
              <p className="text-[10.5px] font-semibold text-[#FFE4E6]">Yet to Repay</p>
              <p className="text-[20px] font-extrabold num mt-0.5 text-white">
                {formatINR(summary.totalBorrowedOutstanding)}
              </p>
              <p className="text-[10px] text-[#D5DEFB] mt-0.5">
                {summary.borrowedPeopleCount} {summary.borrowedPeopleCount === 1 ? 'person' : 'people'}
                {summary.overdueBorrowedCount > 0 ? ` · ${summary.overdueBorrowedCount} overdue` : ''}
              </p>
            </button>
          </div>
        </div>
      </header>

      {/* Search & Status Pills */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#7A8394] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search person, purpose, or date…"
            className="w-full rounded-full border border-[#D7DAE1] bg-white pl-10 pr-4 py-2.5 text-[13px] text-[#0F172A] placeholder:text-[#7A8394] focus:border-[#1E3FB8] focus:outline-none"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'pending', label: 'Pending' },
              { id: 'partially_paid', label: 'Partial' },
              { id: 'overdue', label: 'Overdue' },
              { id: 'fully_paid', label: 'Settled' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStatusFilter(s.id)}
              className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold shrink-0 cursor-pointer ${
                statusFilter === s.id ? 'bg-[#1E3FB8] text-white' : 'bg-[#E9EBEE] text-[#484E59]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* FINMA #1253 — Clean Stacked Entity Ledger Cards */}
      <div className="space-y-2.5">
        {filteredLoans.length > 0 ? (
          filteredLoans.map((loan) => {
            const status = computeLoanStatus(loan);
            const meta = STATUS_META[status];
            const repaid = computeLoanRepaid(loan);
            const outstanding = computeLoanOutstanding(loan);
            const initials = loan.personName
              .split(' ')
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            return (
              <article
                key={loan.id}
                className="rounded-[20px] bg-white border border-[#E3E8EF] p-4 space-y-3"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-11 h-11 rounded-[14px] font-bold text-[13px] flex items-center justify-center shrink-0 ${
                      status === 'fully_paid'
                        ? 'bg-[#EAF3EE] text-[#2F6B4F]'
                        : 'bg-[#E9EBEF] text-[#1E3FB8]'
                    }`}
                  >
                    {status === 'fully_paid' ? <CheckCircle2 className="w-5 h-5" /> : initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[14.5px] font-bold text-[#0F172A] truncate">
                        {loan.personName}
                      </h3>
                      <span
                        className="rounded-full text-[10px] font-bold px-2.5 py-0.5 shrink-0"
                        style={{ backgroundColor: meta.bg, color: meta.fg }}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#667085] truncate mt-0.5">
                      {loan.purpose} · {loan.paymentMethod}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-[14px] bg-[#F0F1F3] px-3 py-2.5">
                  <div>
                    <p className="text-[10px] text-[#667085]">Original</p>
                    <p className="text-[13px] font-bold text-[#0F172A] num">{formatINR(loan.amount)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#667085]">Repaid</p>
                    <p className="text-[13px] font-bold text-[#2F6B4F] num">{formatINR(repaid)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#667085]">Balance</p>
                    <p className="text-[13px] font-bold text-[#1E3FB8] num">{formatINR(outstanding)}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-[#667085]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {formatShortDate(loan.date)} → Due {formatShortDate(loan.expectedRepaymentDate)}
                  </span>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  {outstanding > 0 && (
                    <InlineChip tone="solid" onClick={() => openRepayment(loan)} className="flex-1 py-2">
                      Record repayment
                    </InlineChip>
                  )}
                  <InlineChip tone="neutral" onClick={() => setDetailLoan(loan)} className="py-2">
                    Ledger ({loan.repayments.length})
                  </InlineChip>
                  {outstanding > 0 && (
                    <button
                      type="button"
                      onClick={() => copyReminder(loan)}
                      aria-label={`Copy reminder for ${loan.personName}`}
                      className="w-8 h-8 rounded-full bg-[#E4EAFE] text-[#1E3FB8] hover:bg-[#D5DEFB] flex items-center justify-center cursor-pointer"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })
        ) : (
          <div className="rounded-[24px] bg-white border border-dashed border-[#C6CBD4] p-6 text-center">
            <p className="text-[15px] font-bold text-[#0F172A]">
              No {direction === 'lent' ? 'lending' : 'borrowing'} entries
            </p>
            <p className="text-[12.5px] text-[#667085] mt-1 mb-3">
              Keep clear, polite records of every rupee shared.
            </p>
            <InlineChip tone="solid" onClick={openNew}>
              <Plus className="w-3.5 h-3.5" /> Add first entry
            </InlineChip>
          </div>
        )}
      </div>

      {/* Add Loan Sheet */}
      <SheetModal
        open={newSheetOpen}
        onClose={() => setNewSheetOpen(false)}
        title={direction === 'lent' ? 'Record money lent' : 'Record money borrowed'}
        subtitle="Permanent chronological record with repayment tracking."
      >
        <form onSubmit={handleAddLoan} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#E5E7EC] rounded-full">
            {(['lent', 'borrowed'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDirection(d)}
                className={`py-2 rounded-full text-[12px] font-semibold cursor-pointer ${
                  direction === d ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#667085]'
                }`}
              >
                {d === 'lent' ? 'I Lent Money' : 'I Borrowed'}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="l-name">Person&apos;s name</label>
              <input id="l-name" required placeholder="e.g., Rahul Verma" value={personName} onChange={(e) => setPersonName(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="l-rel">Relationship</label>
              <select id="l-rel" value={relationship} onChange={(e) => setRelationship(e.target.value as LoanRecord['relationship'])} className={inputCls}>
                <option value="Friend">Friend</option>
                <option value="Colleague">Colleague</option>
                <option value="Flatmate">Flatmate</option>
                <option value="Relative">Relative</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="l-amt">Amount (₹)</label>
              <input id="l-amt" type="number" required min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="l-method">Payment method</label>
              <select id="l-method" value={method} onChange={(e) => setMethod(e.target.value as LoanRecord['paymentMethod'])} className={inputCls}>
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Card">Card</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="l-date">Transaction date</label>
              <input id="l-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="l-due">Expected repayment</label>
              <input id="l-due" type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="l-purpose">Purpose</label>
            <input id="l-purpose" required placeholder="e.g., Personal expenses, trip split" value={purpose} onChange={(e) => setPurpose(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="l-notes">Notes (optional)</label>
            <input id="l-notes" placeholder="Extra context for later reference" value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
          </div>
          <button type="submit" className={`${primaryBtnCls} w-full`}>Save ledger entry</button>
        </form>
      </SheetModal>

      {/* Repayment Sheet */}
      <SheetModal
        open={Boolean(repayLoan)}
        onClose={() => setRepayLoan(null)}
        title={`Repayment · ${repayLoan?.personName ?? ''}`}
        subtitle={repayLoan ? `Outstanding balance: ${formatINR(computeLoanOutstanding(repayLoan))}` : ''}
      >
        <form onSubmit={handleRepaySubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="r-amt">Repayment amount (₹)</label>
              <input id="r-amt" type="number" required min="1" max={repayLoan ? computeLoanOutstanding(repayLoan) : undefined} value={repAmount} onChange={(e) => setRepAmount(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="r-date">Date received/paid</label>
              <input id="r-date" type="date" required value={repDate} onChange={(e) => setRepDate(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="r-method">Method</label>
            <select id="r-method" value={repMethod} onChange={(e) => setRepMethod(e.target.value as Repayment['paymentMethod'])} className={inputCls}>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Card">Card</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="r-note">Note (optional)</label>
            <input id="r-note" placeholder="e.g., First partial settlement" value={repNote} onChange={(e) => setRepNote(e.target.value)} className={inputCls} />
          </div>
          <button type="submit" className={`${primaryBtnCls} w-full`}>Save repayment</button>
        </form>
      </SheetModal>

      {/* Ledger History Sheet */}
      <SheetModal
        open={Boolean(activeLoanDetail)}
        onClose={() => setDetailLoan(null)}
        title={activeLoanDetail?.personName ?? 'Ledger history'}
        subtitle={
          activeLoanDetail
            ? `${activeLoanDetail.direction === 'lent' ? 'Lent' : 'Borrowed'} on ${formatLongDate(activeLoanDetail.date)}`
            : ''
        }
      >
        {activeLoanDetail && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#F2F5FF] border border-[#D5DEFB] p-3.5 text-[13px] space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#667085]">Purpose</span>
                <span className="font-semibold text-[#0F172A]">{activeLoanDetail.purpose}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Expected repayment</span>
                <span className="font-semibold text-[#0F172A]">
                  {formatLongDate(activeLoanDetail.expectedRepaymentDate)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">Outstanding balance</span>
                <span className="font-bold text-[#1E3FB8] num">
                  {formatINR(computeLoanOutstanding(activeLoanDetail))}
                </span>
              </div>
            </div>

            <div>
              <h3 className="text-[13px] font-bold text-[#0F172A] mb-2">Chronological history</h3>
              <ol className="space-y-2.5 border-l-2 border-[#E3E8EF] pl-3.5 ml-1.5">
                <li className="relative">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#2F5BEA] absolute -left-[20px] top-1.5" />
                  <p className="text-[13px] font-semibold text-[#0F172A]">
                    Original entry · {formatINR(activeLoanDetail.amount)}
                  </p>
                  <p className="text-[11px] text-[#667085]">
                    {formatLongDate(activeLoanDetail.date)} · {activeLoanDetail.paymentMethod}
                  </p>
                </li>
                {[...activeLoanDetail.repayments]
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((r) => (
                    <li key={r.id} className="relative">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#3E8763] absolute -left-[20px] top-1.5" />
                      <p className="text-[13px] font-semibold text-[#2F6B4F]">
                        Repayment · {formatINR(r.amount)}
                      </p>
                      <p className="text-[11px] text-[#667085]">
                        {formatLongDate(r.date)} · {r.paymentMethod}
                        {r.note ? ` · ${r.note}` : ''}
                      </p>
                    </li>
                  ))}
                {computeLoanOutstanding(activeLoanDetail) === 0 && (
                  <li className="relative flex items-center gap-1.5 text-[12.5px] font-semibold text-[#2F6B4F]">
                    <CheckCircle2 className="w-4 h-4" /> Fully settled
                  </li>
                )}
              </ol>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (!confirmAction(`Delete record for ${activeLoanDetail.personName}?`, 'This cannot be undone.')) return;
                  onDeleteLoan(activeLoanDetail.id);
                  setDetailLoan(null);
                  onToast(`Deleted record for ${activeLoanDetail.personName}`);
                }}
                className="inline-flex items-center justify-center rounded-xl border border-[#E8C8C3] bg-[#FCECE9] text-[#B43C2E] px-3.5 py-2.5 cursor-pointer"
                aria-label="Delete loan record"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              {computeLoanOutstanding(activeLoanDetail) > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const target = activeLoanDetail;
                    setDetailLoan(null);
                    openRepayment(target);
                  }}
                  className={`${primaryBtnCls} flex-1`}
                >
                  Record repayment
                </button>
              )}
            </div>
          </div>
        )}
      </SheetModal>
    </div>
  );
}
