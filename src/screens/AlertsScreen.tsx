import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { AppState, Subscription, SubscriptionFrequency, SubscriptionStatus } from '../types';
import { computeSubscriptionSummary, isSubscriptionUnused, monthlyEquivalent } from '../lib/finance';
import { addDaysISO, daysBetween, formatINR, formatShortDate, generateId, todayISO } from '../lib/format';
import { MerchantBadge } from '../components/MerchantBadge';
import { CanvasKPI, InlineChip } from '../components/FinmaUI';
import { SheetModal, inputCls, labelCls, primaryBtnCls, secondaryBtnCls } from '../components/SheetModal';
import { confirmAction } from '../lib/confirm';

interface AlertsScreenProps {
  state: AppState;
  onAddSubscription: (sub: Subscription) => void;
  onUpdateSubscription: (sub: Subscription) => void;
  onDeleteSubscription: (id: string) => void;
  onToast: (message: string) => void;
}

type AlertsFilter = 'active' | 'upcoming' | 'autopay' | 'cancellations' | 'expired';

export function AlertsScreen({
  state,
  onAddSubscription,
  onUpdateSubscription,
  onDeleteSubscription,
  onToast,
}: AlertsScreenProps) {
  const [filter, setFilter] = useState<AlertsFilter>('active');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Subscription | null>(null);
  const [cancelRef, setCancelRef] = useState('');

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Entertainment');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<SubscriptionFrequency>('monthly');
  const [nextDate, setNextDate] = useState(addDaysISO(todayISO(), 10));
  const [accountId, setAccountId] = useState(state.accounts[0]?.id ?? '');
  const [isAutoPay, setIsAutoPay] = useState(true);
  const [mandateType, setMandateType] = useState<NonNullable<Subscription['mandateType']>>('UPI AutoPay');
  const [reminderDays, setReminderDays] = useState('3');
  const [notes, setNotes] = useState('');

  const today = todayISO();
  const summary = useMemo(() => computeSubscriptionSummary(state.subscriptions, today), [state.subscriptions, today]);
  const accountMap = useMemo(() => new Map(state.accounts.map((a) => [a.id, a])), [state.accounts]);

  const list = useMemo(() => {
    switch (filter) {
      case 'upcoming':
        return summary.upcoming;
      case 'autopay':
        return state.subscriptions.filter((s) => s.status === 'active' && s.isAutoPay);
      case 'cancellations':
        return state.subscriptions.filter(
          (s) => s.status === 'cancellation_requested' || s.status === 'cancelled'
        );
      case 'expired':
        return state.subscriptions.filter((s) => s.status === 'expired');
      default:
        return state.subscriptions.filter((s) => s.status === 'active');
    }
  }, [state.subscriptions, summary.upcoming, filter]);

  function openNew() {
    setEditing(null);
    setName('');
    setCategory('Entertainment');
    setAmount('');
    setFrequency('monthly');
    setNextDate(addDaysISO(today, 10));
    setAccountId(state.accounts[0]?.id ?? '');
    setIsAutoPay(true);
    setMandateType('UPI AutoPay');
    setReminderDays('3');
    setNotes('');
    setSheetOpen(true);
  }

  function openEdit(sub: Subscription) {
    setEditing(sub);
    setName(sub.name);
    setCategory(sub.category);
    setAmount(String(sub.amount));
    setFrequency(sub.frequency);
    setNextDate(sub.nextPaymentDate);
    setAccountId(sub.paymentAccountId);
    setIsAutoPay(sub.isAutoPay);
    setMandateType(sub.mandateType ?? 'Manual');
    setReminderDays(String(sub.reminderDaysBefore));
    setNotes(sub.notes ?? '');
    setSheetOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(amount);
    if (!name.trim() || !Number.isFinite(num) || num <= 0) return;

    const payload: Subscription = {
      id: editing?.id ?? generateId('sub'),
      name: name.trim(),
      category: category.trim() || 'Entertainment',
      amount: Math.round(num),
      frequency,
      nextPaymentDate: nextDate,
      paymentAccountId: accountId || state.accounts[0]?.id || '',
      isAutoPay,
      mandateType: isAutoPay ? mandateType : 'Manual',
      status: editing?.status ?? 'active',
      reminderDaysBefore: Math.max(0, Number(reminderDays) || 0),
      lastUsedDate: editing?.lastUsedDate ?? today,
      cancellationRequestedDate: editing?.cancellationRequestedDate,
      cancellationReference: editing?.cancellationReference,
      notes: notes.trim() || undefined,
    };

    if (editing) {
      onUpdateSubscription(payload);
      onToast(`Updated ${payload.name}`);
    } else {
      onAddSubscription(payload);
      onToast(`Added ${payload.name} reminder`);
    }
    setSheetOpen(false);
  }

  function submitCancellationRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!cancelTarget) return;
    onUpdateSubscription({
      ...cancelTarget,
      status: 'cancellation_requested',
      cancellationRequestedDate: today,
      cancellationReference: cancelRef.trim() || undefined,
    });
    onToast(`Logged cancellation request for ${cancelTarget.name}`);
    setCancelTarget(null);
    setCancelRef('');
  }

  function markStatus(sub: Subscription, status: SubscriptionStatus, label: string) {
    onUpdateSubscription({ ...sub, status });
    onToast(label);
  }

  return (
    <div className="space-y-6 pb-6">
      <header className="-mx-4 -mt-2 gullak-hero text-white px-4 pt-5 pb-5 rounded-b-[28px]">
        <div className="relative z-10">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#D5DEFB]">Subscriptions &amp; AutoPay</p>
              <h1 className="text-[22px] font-extrabold tracking-tight mt-0.5 leading-tight">
                Upcoming Payments
              </h1>
              <p className="text-[12px] text-[#D5DEFB]/90 mt-1">
                {summary.upcoming.length} recurring deductions due in the next 14 days.
              </p>
            </div>
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1 rounded-full bg-white/18 hover:bg-white/28 border border-white/25 text-white text-[11.5px] font-bold px-3 py-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 mt-4">
            <div className="rounded-2xl bg-black/15 border border-white/15 p-3">
              <p className="text-[10px] text-[#D5DEFB]">Monthly Recurring</p>
              <p className="text-[17px] font-extrabold text-white num mt-0.5">{formatINR(summary.monthlyCommit)}</p>
            </div>
            <div className="rounded-2xl bg-black/15 border border-white/15 p-3">
              <p className="text-[10px] text-[#D5DEFB]">Active AutoPay</p>
              <p className="text-[17px] font-extrabold text-[#FCD34D] num mt-0.5">{summary.autoPayCount} mandates</p>
            </div>
          </div>
        </div>
      </header>

      {/* Rule Flow Pill Banner */}
      <section className="card-soft px-3.5 py-3 flex items-center justify-between gap-2 text-[11.5px]">
        <div className="rounded-full bg-[#EAF0FF] text-[#4668F2] px-2.5 py-1 font-semibold truncate">
          UPI AutoPay
        </div>
        <ArrowRight className="w-3.5 h-3.5 text-[#9296A8] shrink-0" />
        <div className="rounded-full bg-[#171821] text-white px-3 py-1 font-bold tracking-[0.04em] text-[10px] shrink-0">
          RULES
        </div>
        <ArrowRight className="w-3.5 h-3.5 text-[#9296A8] shrink-0" />
        <div className="rounded-full bg-[#E7F6EF] text-[#1B8E63] px-2.5 py-1 font-semibold shrink-0 inline-flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3" /> Tracked
        </div>
      </section>

      {/* Unused Warning */}
      {summary.unused.length > 0 && (
        <section className="rounded-[20px] bg-[#FBF2DD] border border-[#EAD9B0] p-3.5 flex items-start gap-3">
          <div className="w-9 h-9 rounded-[12px] bg-white/85 text-[#8B6217] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-bold text-[#0F172A]">
              {summary.unused[0].name} unused for {daysBetween(summary.unused[0].lastUsedDate ?? today, today)}d
            </p>
            <p className="text-[11.5px] text-[#475467] mt-0.5">
              Next debit {formatINR(summary.unused[0].amount)} on{' '}
              {formatShortDate(summary.unused[0].nextPaymentDate)}.
            </p>
          </div>
        </section>
      )}

      {/* Filter Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {[
          { id: 'active', label: `Active (${summary.activeCount})` },
          { id: 'upcoming', label: `Upcoming (${summary.upcoming.length})` },
          { id: 'autopay', label: `Auto-pay (${summary.autoPayCount})` },
          { id: 'cancellations', label: `Cancelled (${summary.cancellationTracking.length})` },
          { id: 'expired', label: 'Expired' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id as AlertsFilter)}
            className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold shrink-0 cursor-pointer ${
              filter === tab.id ? 'bg-[#1E3FB8] text-white' : 'bg-[#E9EBEE] text-[#484E59]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Subscription Rows (Finma #1253 + #1251 countdown pill) */}
      <div className="space-y-2.5">
        {list.length > 0 ? (
          list.map((sub) => {
            const acc = accountMap.get(sub.paymentAccountId);
            const daysLeft = daysBetween(today, sub.nextPaymentDate);
            const unused = isSubscriptionUnused(sub, today);
            return (
              <article
                key={sub.id}
                className="rounded-[20px] bg-white border border-[#E3E8EF] p-3.5 space-y-3"
              >
                <div className="flex items-start gap-3">
                  <MerchantBadge name={sub.name} category={sub.category} size="md" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[14px] font-bold text-[#0F172A] truncate">{sub.name}</h3>
                      <span className="text-[14.5px] font-bold text-[#0F172A] num shrink-0">
                        {formatINR(sub.amount)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#667085] capitalize mt-0.5">
                      {sub.frequency}
                      {sub.frequency !== 'monthly' ? ` (~${formatINR(monthlyEquivalent(sub))}/mo)` : ''} ·{' '}
                      {acc?.name ?? 'Manual'}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      {sub.status === 'active' && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold num ${
                            daysLeft <= 4 && daysLeft >= 0
                              ? 'bg-[#2F5BEA] text-white'
                              : 'bg-[#EDF0F5] text-[#475467]'
                          }`}
                        >
                          {daysLeft === 0
                            ? 'Due today'
                            : daysLeft > 0
                            ? `${daysLeft}d left`
                            : formatShortDate(sub.nextPaymentDate)}
                        </span>
                      )}
                      {sub.isAutoPay && sub.status === 'active' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF3EE] text-[#2F6B4F] text-[10.5px] font-semibold px-2 py-0.5">
                          <RefreshCw className="w-2.5 h-2.5" /> {sub.mandateType ?? 'Auto-Pay'}
                        </span>
                      )}
                      {unused && (
                        <span className="rounded-full bg-[#FBF2DD] text-[#8B6217] text-[10.5px] font-semibold px-2 py-0.5">
                          Unused 30d+
                        </span>
                      )}
                      {sub.status === 'cancellation_requested' && (
                        <span className="rounded-full bg-[#FBF2DD] text-[#8B6217] text-[10.5px] font-semibold px-2 py-0.5">
                          Cancel requested
                        </span>
                      )}
                      {sub.status === 'cancelled' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF3EE] text-[#2F6B4F] text-[10.5px] font-semibold px-2 py-0.5">
                          <CheckCircle2 className="w-3 h-3" /> Cancelled
                        </span>
                      )}
                      {sub.status === 'expired' && (
                        <span className="rounded-full bg-[#E5E7EC] text-[#5A616E] text-[10.5px] font-semibold px-2 py-0.5">
                          Expired
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {sub.status === 'cancellation_requested' && (
                  <p className="rounded-[12px] bg-[#F0F1F3] px-3 py-2 text-[11px] text-[#475467]">
                    Requested {formatShortDate(sub.cancellationRequestedDate ?? today)}
                    {sub.cancellationReference ? ` · Ref: ${sub.cancellationReference}` : ''}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-0.5">
                  <InlineChip tone="neutral" onClick={() => openEdit(sub)}>
                    Edit
                  </InlineChip>
                  {sub.status === 'active' && (
                    <>
                      <InlineChip
                        tone="terracotta"
                        onClick={() => onToast(`Reminder active: ${sub.reminderDaysBefore}d before ${sub.name}`)}
                      >
                        <Bell className="w-3 h-3" /> {sub.reminderDaysBefore}d alert
                      </InlineChip>
                      <button
                        type="button"
                        onClick={() => {
                          setCancelTarget(sub);
                          setCancelRef('');
                        }}
                        className="ml-auto text-[11.5px] font-semibold text-[#B43C2E] hover:underline cursor-pointer"
                      >
                        Log cancel
                      </button>
                    </>
                  )}
                  {sub.status === 'cancellation_requested' && (
                    <InlineChip
                      tone="sage"
                      onClick={() => markStatus(sub, 'cancelled', `Confirmed cancellation of ${sub.name}`)}
                      className="ml-auto"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Confirm cancelled
                    </InlineChip>
                  )}
                </div>
              </article>
            );
          })
        ) : (
          <div className="rounded-[22px] bg-white border border-dashed border-[#C6CBD4] p-6 text-center text-[13px] text-[#667085]">
            No recurring entries in this view.
          </div>
        )}
      </div>

      <div className="rounded-[16px] bg-[#ECEEF6] px-3.5 py-2.5 text-[11px] text-[#55586C] flex items-start gap-2">
        <AlertCircle className="w-3.5 h-3.5 text-[#1E3FB8] shrink-0 mt-0.5" />
        <span>
          Cancellation requests are logged manually. Disable mandates directly inside your bank or UPI app.
        </span>
      </div>

      {/* Add / Edit Subscription Sheet */}
      <SheetModal
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Add recurring payment'}
        subtitle="Track subscriptions, auto-pay mandates, and renewal alerts."
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className={labelCls} htmlFor="sub-name">Service name</label>
            <input id="sub-name" required placeholder="e.g., Netflix, Spotify, Amazon Prime" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="sub-amt">Amount (₹)</label>
              <input id="sub-amt" type="number" required min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="sub-freq">Billing cycle</label>
              <select id="sub-freq" value={frequency} onChange={(e) => setFrequency(e.target.value as SubscriptionFrequency)} className={inputCls}>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="sub-date">Next payment date</label>
              <input id="sub-date" type="date" required value={nextDate} onChange={(e) => setNextDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="sub-rem">Remind days before</label>
              <input id="sub-rem" type="number" min="0" max="30" value={reminderDays} onChange={(e) => setReminderDays(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="sub-acc">Payment source</label>
              <select id="sub-acc" value={accountId} onChange={(e) => setAccountId(e.target.value)} className={inputCls}>
                {state.accounts.length === 0 && <option value="">Manual</option>}
                {state.accounts.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="sub-cat">Category</label>
              <input id="sub-cat" value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-white border border-[#E3E8EF] px-3.5 py-2.5">
            <div>
              <p className="text-[13px] font-semibold text-[#0F172A]">Auto-pay mandate active</p>
              <p className="text-[11px] text-[#667085]">UPI AutoPay, card mandate, or e-NACH</p>
            </div>
            <input type="checkbox" checked={isAutoPay} onChange={(e) => setIsAutoPay(e.target.checked)} className="w-4.5 h-4.5 accent-[#1E3FB8]" />
          </div>
          {isAutoPay && (
            <div>
              <label className={labelCls} htmlFor="sub-mandate">Mandate type</label>
              <select id="sub-mandate" value={mandateType} onChange={(e) => setMandateType(e.target.value as NonNullable<Subscription['mandateType']>)} className={inputCls}>
                <option value="UPI AutoPay">UPI AutoPay</option>
                <option value="Card Mandate">Card Mandate</option>
                <option value="e-NACH">e-NACH</option>
                <option value="Manual">Manual</option>
              </select>
            </div>
          )}
          <div>
            <label className={labelCls} htmlFor="sub-notes">Notes (optional)</label>
            <input id="sub-notes" placeholder="Plan details or cancellation steps" value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
          </div>
          <div className="flex gap-2 pt-1">
            {editing && (
              <button
                type="button"
                onClick={() => {
                  if (!confirmAction(`Remove ${editing.name}?`, 'This cannot be undone.')) return;
                  onDeleteSubscription(editing.id);
                  setSheetOpen(false);
                  onToast(`Removed ${editing.name}`);
                }}
                className="inline-flex items-center justify-center rounded-xl border border-[#E8C8C3] bg-[#FCECE9] text-[#B43C2E] px-3.5 py-2.5 cursor-pointer"
                aria-label="Delete subscription"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button type="submit" className={`${primaryBtnCls} flex-1`}>
              {editing ? 'Save changes' : 'Add recurring payment'}
            </button>
          </div>
        </form>
      </SheetModal>

      {/* Log Cancellation Sheet */}
      <SheetModal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`Log cancellation: ${cancelTarget?.name ?? ''}`}
        subtitle="Record your manual cancellation request after pausing AutoPay in your provider/UPI app."
      >
        <form onSubmit={submitCancellationRequest} className="space-y-4">
          <div>
            <label className={labelCls} htmlFor="can-ref">Confirmation / ticket reference (optional)</label>
            <input id="can-ref" placeholder="e.g., UPI mandate paused / Ticket #1234" value={cancelRef} onChange={(e) => setCancelRef(e.target.value)} className={inputCls} />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setCancelTarget(null)} className={`${secondaryBtnCls} flex-1`}>Keep active</button>
            <button type="submit" className={`${primaryBtnCls} flex-1`}>Save request</button>
          </div>
        </form>
      </SheetModal>
    </div>
  );
}
