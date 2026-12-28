import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PressableScale as TouchableOpacity } from '../components/motion';
import { Ionicons } from '@expo/vector-icons';
import { AppState, Subscription, SubscriptionFrequency, SubscriptionStatus } from '../types';
import { advanceSubscriptionDate, computeSubscriptionSummary, isSubscriptionUnused, monthlyEquivalent } from '../lib/finance';
import { addDaysISO, daysBetween, formatINR, formatShortDate, generateId, todayISO } from '../lib/format';
import { Colors, Shadows } from '../theme';
import { MerchantBadge } from '../components/MerchantBadge';
import { EmptyState, FormError, InlineChip, SheetModal, formStyles, ScreenHeader } from '../components/ui';
import { FadeInUp, animateNext } from '../components/motion';
import { confirmAction, confirmDestructive } from '../lib/confirm';
import { isValidISODate, parseAmount } from '../lib/validate';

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
  const [reminderDays, setReminderDays] = useState('3');
  const [formError, setFormError] = useState('');

  const today = todayISO();
  const summary = useMemo(() => computeSubscriptionSummary(state.subscriptions, today), [state.subscriptions, today]);
  const accountMap = useMemo(() => new Map(state.accounts.map((a) => [a.id, a])), [state.accounts]);

  const list = useMemo(() => {
    switch (filter) {
      case 'upcoming': return summary.upcoming;
      case 'autopay': return state.subscriptions.filter((s) => s.status === 'active' && s.isAutoPay);
      case 'cancellations': return state.subscriptions.filter((s) => s.status === 'cancellation_requested' || s.status === 'cancelled');
      case 'expired': return state.subscriptions.filter((s) => s.status === 'expired');
      default: return state.subscriptions.filter((s) => s.status === 'active');
    }
  }, [state.subscriptions, summary.upcoming, filter]);

  function openNew() {
    setFormError('');
    setEditing(null);
    setName('');
    setCategory('Entertainment');
    setAmount('');
    setFrequency('monthly');
    setNextDate(addDaysISO(today, 10));
    setAccountId(state.accounts[0]?.id ?? '');
    setIsAutoPay(true);
    setReminderDays('3');
    setSheetOpen(true);
  }

  function openEdit(sub: Subscription) {
    setFormError('');
    setEditing(sub);
    setName(sub.name);
    setCategory(sub.category);
    setAmount(String(sub.amount));
    setFrequency(sub.frequency);
    setNextDate(sub.nextPaymentDate);
    setAccountId(sub.paymentAccountId);
    setIsAutoPay(sub.isAutoPay);
    setReminderDays(String(sub.reminderDaysBefore));
    setSheetOpen(true);
  }

  function handleSave(confirmed = false) {
    const num = parseAmount(amount);
    if (!name.trim()) return setFormError('Enter the service name.');
    if (num === null) return setFormError('Enter an amount of at least ₹1.');
    if (!isValidISODate(nextDate.trim())) return setFormError('Enter the date as YYYY-MM-DD.');
    if (editing && !confirmed) {
      confirmAction('Save changes?', `Update ${editing.name} with the new details.`, 'Save', () => handleSave(true));
      return;
    }
    const payload: Subscription = {
      ...editing,
      id: editing?.id ?? generateId('sub'),
      name: name.trim(),
      category: category.trim() || 'Entertainment',
      amount: num,
      frequency,
      nextPaymentDate: nextDate.trim(),
      billingDay: nextDate.trim() === editing?.nextPaymentDate ? editing.billingDay : undefined,
      paymentAccountId: accountId || state.accounts[0]?.id || '',
      isAutoPay,
      mandateType: isAutoPay ? 'UPI AutoPay' : 'Manual',
      status: editing?.status ?? 'active',
      reminderDaysBefore: Math.max(0, Number(reminderDays) || 0),
      lastUsedDate: editing?.lastUsedDate ?? today,
      cancellationRequestedDate: editing?.cancellationRequestedDate,
      cancellationReference: editing?.cancellationReference,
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

  function markStatus(sub: Subscription, status: SubscriptionStatus, label: string) {
    confirmAction(
      status === 'cancelled' ? 'Confirm cancellation?' : 'Update status?',
      status === 'cancelled'
        ? `Mark ${sub.name} as fully cancelled. Only do this once the provider has confirmed it.`
        : `Change the status of ${sub.name}.`,
      'Confirm',
      () => {
        onUpdateSubscription({ ...sub, status });
        onToast(label);
      }
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 112 }} showsVerticalScrollIndicator={false}>
      <ScreenHeader
        title="Payments"
        subtitle={
          summary.overdue.length > 0
            ? `${summary.overdue.length} overdue · ${summary.upcoming.length - summary.overdue.length} due in 14 days`
            : `${summary.upcoming.length} due in the next 14 days`
        }
        actionLabel="Add"
        onAction={openNew}
      />
      <View style={styles.statsCard}>
        <View style={[styles.statCol]}>
          <Text style={styles.statLabel}>Monthly recurring</Text>
          <Text style={styles.statValue}>{formatINR(summary.monthlyCommit)}</Text>
        </View>
        <View style={[styles.statCol, styles.statDivider]}>
          <Text style={styles.statLabel}>Active auto-pay</Text>
          <Text style={styles.statValue}>{summary.autoPayCount}</Text>
        </View>
      </View>

      <View style={styles.body}>
        {/* Unused Alert */}
        {summary.unused.length > 0 && (
          <View style={styles.warnCard}>
            <View style={styles.warnIcon}>
              <Ionicons name="shield-outline" size={18} color="#8B6217" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>
                {summary.unused[0].name} unused for {daysBetween(summary.unused[0].lastUsedDate ?? today, today)}d
              </Text>
              <Text style={{ fontSize: 11.5, color: '#475467', marginTop: 2 }}>
                Next debit {formatINR(summary.unused[0].amount)} on {formatShortDate(summary.unused[0].nextPaymentDate)}.
              </Text>
            </View>
          </View>
        )}

        {/* Filter Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[
              { id: 'active', label: `Active (${summary.activeCount})` },
              { id: 'upcoming', label: `Upcoming (${summary.upcoming.length})` },
              { id: 'autopay', label: `Auto-pay (${summary.autoPayCount})` },
              { id: 'cancellations', label: `Cancelled (${summary.cancellationTracking.length})` },
              { id: 'expired', label: 'Expired' },
            ].map((t) => (
              <TouchableOpacity
                key={t.id}
                onPress={() => {
                  animateNext();
                  setFilter(t.id as AlertsFilter);
                }}
                style={[styles.filterPill, filter === t.id && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, filter === t.id && { color: '#FFFFFF' }]}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {/* Subscription List */}
        {list.length > 0 ? (
          list.map((sub, subIndex) => {
            const acc = accountMap.get(sub.paymentAccountId);
            const daysLeft = daysBetween(today, sub.nextPaymentDate);
            const unused = isSubscriptionUnused(sub, today);
            return (
              <FadeInUp key={sub.id} delay={Math.min(subIndex, 6) * 60} style={styles.subCard}>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <MerchantBadge name={sub.name} category={sub.category} size="md" />
                  <View style={{ flex: 1 }}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.subName} numberOfLines={1}>{sub.name}</Text>
                      <Text style={styles.subAmt}>{formatINR(sub.amount)}</Text>
                    </View>
                    <Text style={styles.mutedSmall}>
                      {sub.frequency}
                      {sub.frequency !== 'monthly' ? ` (~${formatINR(monthlyEquivalent(sub))}/mo)` : ''} · {acc?.name ?? 'Manual'}
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      {sub.status === 'active' && (
                        <View style={[styles.tag, { backgroundColor: daysLeft < 0 ? Colors.roseDark : daysLeft <= 4 ? '#2F5BEA' : Colors.surfacePill }]}>
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: daysLeft <= 4 ? '#FFFFFF' : '#475467' }}>
                            {daysLeft === 0 ? 'Due today' : daysLeft > 0 ? `${daysLeft}d left` : `Overdue ${-daysLeft}d`}
                          </Text>
                        </View>
                      )}
                      {sub.isAutoPay && sub.status === 'active' && (
                        <View style={[styles.tag, { backgroundColor: Colors.sageSoft }]}>
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: Colors.sage }}>{sub.mandateType ?? 'Auto-Pay'}</Text>
                        </View>
                      )}
                      {unused && (
                        <View style={[styles.tag, { backgroundColor: '#FBF2DD' }]}>
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#8B6217' }}>Unused 30d+</Text>
                        </View>
                      )}
                      {sub.status === 'cancellation_requested' && (
                        <View style={[styles.tag, { backgroundColor: '#FBF2DD' }]}>
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#8B6217' }}>Cancel requested</Text>
                        </View>
                      )}
                      {sub.status === 'cancelled' && (
                        <View style={[styles.tag, { backgroundColor: Colors.sageSoft }]}>
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: Colors.sage }}>Cancelled</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
                  <InlineChip tone="neutral" label="Edit" onPress={() => openEdit(sub)} />
                  {sub.status === 'active' && !sub.isAutoPay && daysLeft <= 14 && (
                    <InlineChip
                      tone="sage"
                      icon="checkmark-circle-outline"
                      label="Mark paid"
                      onPress={() => {
                        const next = advanceSubscriptionDate(sub);
                        confirmAction(
                          'Mark as paid?',
                          `${sub.name} (${formatINR(sub.amount)}) moves to its next due date, ${formatShortDate(next.nextPaymentDate)}. This does not add an expense.`,
                          'Mark paid',
                          () => {
                            onUpdateSubscription(next);
                            onToast(`${sub.name} paid. Next due ${formatShortDate(next.nextPaymentDate)}`);
                          }
                        );
                      }}
                    />
                  )}
                  {sub.status === 'active' && (
                    <>
                      <InlineChip
                        tone="primary"
                        icon="notifications-outline"
                        label={`${sub.reminderDaysBefore}d alert`}
                        onPress={() => onToast(`Reminder active: ${sub.reminderDaysBefore}d before ${sub.name}`)}
                      />
                      <TouchableOpacity onPress={() => { setCancelTarget(sub); setCancelRef(''); }} style={{ marginLeft: 'auto' }}>
                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: Colors.roseDark }}>Log cancel</Text>
                      </TouchableOpacity>
                    </>
                  )}
                  {unused && (
                    <InlineChip
                      tone="sage"
                      label="I used it"
                      onPress={() =>
                        confirmAction('Mark as used?', `Record that you used ${sub.name} today.`, 'Yes, I used it', () => {
                          onUpdateSubscription({ ...sub, lastUsedDate: today });
                          onToast(`Marked ${sub.name} as used today`);
                        })
                      }
                    />
                  )}
                  {sub.status === 'cancellation_requested' && (
                    <InlineChip
                      tone="sage"
                      icon="checkmark-circle-outline"
                      label="Confirm cancelled"
                      style={{ marginLeft: 'auto' }}
                      onPress={() => markStatus(sub, 'cancelled', `Confirmed cancellation of ${sub.name}`)}
                    />
                  )}
                </View>
              </FadeInUp>
            );
          })
        ) : (
          <EmptyState
            icon="notifications-outline"
            title="Nothing here"
            body="No recurring payments in this view."
            actionLabel="Add payment"
            onAction={openNew}
          />
        )}
      </View>

      {/* Add/Edit Subscription */}
      <SheetModal open={sheetOpen} onClose={() => setSheetOpen(false)} title={editing ? `Edit ${editing.name}` : 'Add recurring payment'}>
        <View>
          <Text style={formStyles.label}>Service name</Text>
          <TextInput style={formStyles.input} placeholder="e.g., Netflix, Spotify" value={name} onChangeText={setName} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={formStyles.label}>Amount (₹)</Text>
            <TextInput style={formStyles.input} keyboardType="numeric" value={amount} onChangeText={setAmount} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={formStyles.label}>Remind days before</Text>
            <TextInput style={formStyles.input} keyboardType="numeric" value={reminderDays} onChangeText={setReminderDays} />
          </View>
        </View>
        <View>
          <Text style={formStyles.label}>Billing cycle</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {(['weekly', 'monthly', 'quarterly', 'yearly'] as const).map((f) => (
              <TouchableOpacity key={f} onPress={() => setFrequency(f)} style={[styles.filterPill, frequency === f && styles.filterPillActive]}>
                <Text style={[styles.filterText, frequency === f && { color: '#FFFFFF' }]}>{f}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <View>
          <Text style={formStyles.label}>Next payment date (YYYY-MM-DD)</Text>
          <TextInput style={formStyles.input} value={nextDate} onChangeText={setNextDate} />
        </View>
        <View style={styles.switchRow}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Auto-pay mandate active</Text>
          <Switch value={isAutoPay} onValueChange={setIsAutoPay} trackColor={{ false: '#D5DBE3', true: '#8FA8F5' }} thumbColor={isAutoPay ? Colors.primary : '#FFFFFF'} />
        </View>
        <FormError message={formError} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {editing && (
            <TouchableOpacity
              onPress={() =>
                confirmDestructive(
                  'Remove payment?',
                  `${editing.name} will no longer be tracked. This does not cancel the mandate with your bank.`,
                  'Remove',
                  () => {
                    onDeleteSubscription(editing.id);
                    setSheetOpen(false);
                    onToast(`Removed ${editing.name}`);
                  }
                )
              }
              style={styles.deleteBtn}
              accessibilityRole="button"
              accessibilityLabel="Remove payment"
            >
              <Ionicons name="trash-outline" size={18} color={Colors.roseDark} />
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => handleSave()} style={[formStyles.primaryBtn, { flex: 1 }]}>
            <Text style={formStyles.primaryBtnText}>{editing ? 'Save changes' : 'Add payment'}</Text>
          </TouchableOpacity>
        </View>
      </SheetModal>

      {/* Cancel Request */}
      <SheetModal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`Log cancellation: ${cancelTarget?.name ?? ''}`}
        subtitle="Disable the AutoPay mandate in your UPI/bank app too."
      >
        <View>
          <Text style={formStyles.label}>Reference / ticket (optional)</Text>
          <TextInput style={formStyles.input} placeholder="e.g., UPI mandate paused" value={cancelRef} onChangeText={setCancelRef} />
        </View>
        <TouchableOpacity
          onPress={() => {
            if (!cancelTarget) return;
            const target = cancelTarget;
            confirmAction(
              'Log this cancellation?',
              `${target.name} will be marked as cancellation requested. You can confirm it later once the provider agrees.`,
              'Log it',
              () => {
                onUpdateSubscription({
                  ...target,
                  status: 'cancellation_requested',
                  cancellationRequestedDate: today,
                  cancellationReference: cancelRef.trim() || undefined,
                });
                onToast(`Logged cancellation for ${target.name}`);
                setCancelTarget(null);
              }
            );
          }}
          style={formStyles.primaryBtn}
        >
          <Text style={formStyles.primaryBtnText}>Save request</Text>
        </TouchableOpacity>
      </SheetModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  statsCard: { flexDirection: 'row', marginHorizontal: 16, marginTop: 12, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: Colors.border, paddingVertical: 16 },
  statCol: { flex: 1, paddingHorizontal: 16 },
  statDivider: { borderLeftWidth: 1, borderLeftColor: Colors.border },
  statLabel: { fontSize: 12, color: Colors.muted },
  statValue: { fontSize: 20, fontWeight: '700', color: Colors.ink, marginTop: 4 },
  screen: { flex: 1, backgroundColor: Colors.canvas },
  hero: { paddingHorizontal: 16, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontSize: 10.5, fontWeight: '700', color: Colors.peachText },
  heroTitle: { fontSize: 23, fontWeight: '700', color: '#FFFFFF', marginTop: 2 },
  heroSub: { fontSize: 12, color: Colors.peachText, marginTop: 2 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  addBtnText: { fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' },
  kpiRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  kpiBox: { flex: 1, backgroundColor: 'rgba(0,0,0,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', borderRadius: 16, padding: 12 },
  kpiLabel: { fontSize: 10.5, color: Colors.peachText },
  kpiVal: { fontSize: 17.5, fontWeight: '700', color: '#FFFFFF', marginTop: 2 },
  body: { padding: 16, gap: 12 },
  warnCard: { flexDirection: 'row', gap: 10, backgroundColor: '#FBF2DD', borderWidth: 1, borderColor: '#E3E8EF', borderRadius: 18, padding: 13 },
  warnIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' },
  filterPill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#EDF0F5' },
  filterPillActive: { backgroundColor: Colors.ink },
  filterText: { fontSize: 11.5, fontWeight: '700', color: '#475467', textTransform: 'capitalize' },
  subCard: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E3E8EF', padding: 14 },
  subName: { fontSize: 14, fontWeight: '700', color: '#0F172A', flex: 1, marginRight: 8 },
  subAmt: { fontSize: 14.5, fontWeight: '700', color: '#0F172A' },
  mutedSmall: { fontSize: 11, color: '#667085', marginTop: 1, textTransform: 'capitalize' },
  tag: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3E8EF', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
  deleteBtn: { width: 48, borderRadius: 16, backgroundColor: '#FCECE9', borderWidth: 1, borderColor: '#E8C8C3', alignItems: 'center', justifyContent: 'center' },
});
