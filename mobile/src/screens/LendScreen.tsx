import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppState, ComputedLoanStatus, LoanDirection, LoanRecord, Repayment } from '../types';
import {
  computeLoanOutstanding,
  computeLoanRepaid,
  computeLoanStatus,
  computeLoanSummary,
} from '../lib/finance';
import { addDaysISO, formatINR, formatLongDate, formatShortDate, generateId, todayISO } from '../lib/format';
import { Colors, Shadows } from '../theme';
import { EmptyState, FormError, InlineChip, SheetModal, formStyles } from '../components/ui';
import { confirmDestructive } from '../lib/confirm';
import { isValidISODate, parseAmount } from '../lib/validate';

interface LendScreenProps {
  state: AppState;
  onAddLoan: (loan: LoanRecord) => void;
  onDeleteLoan: (loanId: string) => void;
  onAddRepayment: (loanId: string, repayment: Repayment) => void;
  onToast: (message: string) => void;
}

const STATUS_META: Record<ComputedLoanStatus, { label: string; bg: string; fg: string }> = {
  fully_paid: { label: 'Settled', bg: '#66845A', fg: '#FFFFFF' },
  partially_paid: { label: 'Partial', bg: '#D8A64E', fg: '#292522' },
  pending: { label: 'Pending', bg: '#EFEAE2', fg: '#5A524B' },
  overdue: { label: 'Overdue', bg: '#B43C2E', fg: '#FFFFFF' },
};

export function LendScreen({
  state,
  onAddLoan,
  onDeleteLoan,
  onAddRepayment,
  onToast,
}: LendScreenProps) {
  const insets = useSafeAreaInsets();
  const [direction, setDirection] = useState<LoanDirection>('lent');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ComputedLoanStatus>('all');
  const [newSheetOpen, setNewSheetOpen] = useState(false);
  const [detailLoan, setDetailLoan] = useState<LoanRecord | null>(null);
  const [repayLoan, setRepayLoan] = useState<LoanRecord | null>(null);

  const [personName, setPersonName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(addDaysISO(todayISO(), 30));
  const [purpose, setPurpose] = useState('');

  const [repAmount, setRepAmount] = useState('');
  const [repNote, setRepNote] = useState('');
  const [formError, setFormError] = useState('');

  function openNew() {
    setFormError('');
    setDueDate(addDaysISO(todayISO(), 30));
    setNewSheetOpen(true);
  }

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
        if (q && !`${loan.personName} ${loan.purpose}`.toLowerCase().includes(q)) return false;
        if (statusFilter !== 'all' && computeLoanStatus(loan) !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.loans, direction, search, statusFilter]);

  function handleAddLoan() {
    const num = parseAmount(amount);
    if (!personName.trim()) return setFormError("Enter the person's name.");
    if (num === null) return setFormError('Enter an amount of at least ₹1.');
    if (!isValidISODate(dueDate.trim())) return setFormError('Enter the due date as YYYY-MM-DD.');
    onAddLoan({
      id: generateId('loan'),
      direction,
      personName: personName.trim(),
      relationship: 'Friend',
      amount: num,
      date: todayISO(),
      expectedRepaymentDate: dueDate.trim(),
      purpose: purpose.trim() || 'Personal expenses',
      paymentMethod: 'UPI',
      repayments: [],
    });
    setNewSheetOpen(false);
    setPersonName('');
    setAmount('');
    setPurpose('');
    onToast(direction === 'lent' ? `Logged ${formatINR(num)} lent` : `Logged ${formatINR(num)} borrowed`);
  }

  function handleRepaySubmit() {
    if (!repayLoan) return;
    const out = computeLoanOutstanding(repayLoan);
    const num = parseAmount(repAmount);
    if (num === null) return setFormError('Enter an amount of at least ₹1.');
    if (num > out) return setFormError(`Only ${formatINR(out)} is outstanding.`);
    const clamped = num;
    onAddRepayment(repayLoan.id, {
      id: generateId('rep'),
      amount: clamped,
      date: todayISO(),
      paymentMethod: 'UPI',
      note: repNote.trim() || undefined,
    });
    setRepayLoan(null);
    setRepNote('');
    onToast(clamped >= out ? `Settled with ${repayLoan.personName}!` : `Recorded ${formatINR(clamped)} repayment`);
  }

  async function copyReminder(loan: LoanRecord) {
    const out = computeLoanOutstanding(loan);
    const text =
      loan.direction === 'lent'
        ? `Hi ${loan.personName}, gentle reminder regarding ${formatINR(out)} remaining from ${formatLongDate(loan.date)} (${loan.purpose}). Expected date: ${formatLongDate(loan.expectedRepaymentDate)}. Thanks!`
        : `Hi ${loan.personName}, noting down my pending repayment of ${formatINR(out)} (${loan.purpose}) due ${formatLongDate(loan.expectedRepaymentDate)}.`;
    try {
      await Clipboard.setStringAsync(text);
      onToast('Copied polite reminder message');
    } catch {
      onToast('Could not copy the reminder');
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 112 }} showsVerticalScrollIndicator={false}>
      <LinearGradient
        colors={[Colors.terracottaDeep, Colors.terracottaMid, Colors.terracottaBright]}
        style={[styles.hero, Shadows.hero, { paddingTop: Math.max(20, insets.top + 10) }]}
      >
        <View style={styles.rowBetween}>
          <View>
            <Text style={styles.eyebrow}>PERSONAL MONEY LEDGER</Text>
            <Text style={styles.heroTitle}>Lend & Loan</Text>
          </View>
          <TouchableOpacity onPress={openNew} style={styles.addBtn}>
            <Ionicons name="add" size={15} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Record</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.kpiRow}>
          <TouchableOpacity
            onPress={() => setDirection('lent')}
            style={[styles.kpiBox, direction === 'lent' && styles.kpiBoxActive]}
          >
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#D1FAE5' }}>Yet to Receive</Text>
            <Text style={styles.kpiVal}>{formatINR(summary.totalLentOutstanding)}</Text>
            <Text style={styles.kpiSub}>{summary.lentPeopleCount} people</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setDirection('borrowed')}
            style={[styles.kpiBox, direction === 'borrowed' && styles.kpiBoxActive]}
          >
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#FFE4E6' }}>Yet to Repay</Text>
            <Text style={styles.kpiVal}>{formatINR(summary.totalBorrowedOutstanding)}</Text>
            <Text style={styles.kpiSub}>{summary.borrowedPeopleCount} people</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <View style={styles.body}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={16} color="#968C83" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search person or purpose…"
            placeholderTextColor="#968C83"
            value={search}
            onChangeText={setSearch}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[
              { id: 'all', label: 'All' },
              { id: 'pending', label: 'Pending' },
              { id: 'partially_paid', label: 'Partial' },
              { id: 'overdue', label: 'Overdue' },
              { id: 'fully_paid', label: 'Settled' },
            ].map((s) => (
              <TouchableOpacity
                key={s.id}
                onPress={() => setStatusFilter(s.id as typeof statusFilter)}
                style={[styles.filterPill, statusFilter === s.id && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, statusFilter === s.id && { color: '#FFFFFF' }]}>{s.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {filteredLoans.length === 0 && (
          <EmptyState
            icon="cash-outline"
            title={search || statusFilter !== 'all' ? 'No matching records' : 'Nothing recorded yet'}
            body={
              search || statusFilter !== 'all'
                ? 'Try another search or filter.'
                : direction === 'lent'
                  ? 'Note money you lend so it does not slip your mind.'
                  : 'Note money you borrow so you can repay on time.'
            }
            actionLabel="Record"
            onAction={openNew}
          />
        )}

        {filteredLoans.map((loan) => {
          const status = computeLoanStatus(loan);
          const meta = STATUS_META[status];
          const repaid = computeLoanRepaid(loan);
          const out = computeLoanOutstanding(loan);
          const initials = loan.personName.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
          return (
            <View key={loan.id} style={styles.loanCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.avatar, { backgroundColor: status === 'fully_paid' ? Colors.sageSoft : '#F5EDE3' }]}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: status === 'fully_paid' ? Colors.sage : '#9E4529' }}>
                    {initials}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.personName} numberOfLines={1}>{loan.personName}</Text>
                    <View style={[styles.statusPill, { backgroundColor: meta.bg }]}>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: meta.fg }}>{meta.label}</Text>
                    </View>
                  </View>
                  <Text style={styles.mutedSmall}>{loan.purpose} · {loan.paymentMethod}</Text>
                </View>
              </View>

              <View style={styles.statsStrip}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.mutedSmall}>Original</Text>
                  <Text style={styles.stripVal}>{formatINR(loan.amount)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.mutedSmall}>Repaid</Text>
                  <Text style={[styles.stripVal, { color: Colors.sage }]}>{formatINR(repaid)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.mutedSmall}>Balance</Text>
                  <Text style={[styles.stripVal, { color: '#9E4529' }]}>{formatINR(out)}</Text>
                </View>
              </View>

              <Text style={styles.mutedSmall}>
                {formatShortDate(loan.date)} → Due {formatShortDate(loan.expectedRepaymentDate)}
              </Text>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                {out > 0 && (
                  <InlineChip
                    tone="solid"
                    label="Record repayment"
                    style={{ flex: 1 }}
                    onPress={() => {
                      setFormError('');
                      setRepNote('');
                      setRepayLoan(loan);
                      setRepAmount(String(out));
                    }}
                  />
                )}
                <InlineChip tone="neutral" label={`Ledger (${loan.repayments.length})`} onPress={() => setDetailLoan(loan)} />
                {out > 0 && (
                  <TouchableOpacity
                    onPress={() => copyReminder(loan)}
                    style={styles.bellBtn}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="Copy reminder message"
                  >
                    <Ionicons name="copy-outline" size={15} color="#9E4529" />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })}
      </View>

      {/* New Loan */}
      <SheetModal open={newSheetOpen} onClose={() => setNewSheetOpen(false)} title={direction === 'lent' ? 'Record money lent' : 'Record money borrowed'}>
        <View style={{ flexDirection: 'row', gap: 6, backgroundColor: '#EFEAE2', borderRadius: 999, padding: 4 }}>
          {(['lent', 'borrowed'] as const).map((d) => (
            <TouchableOpacity key={d} onPress={() => setDirection(d)} style={[styles.segBtn, direction === d && { backgroundColor: '#FFFFFF' }]}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: direction === d ? '#292522' : '#7A7169' }}>
                {d === 'lent' ? 'I Lent Money' : 'I Borrowed'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View>
          <Text style={formStyles.label}>Person's name</Text>
          <TextInput style={formStyles.input} placeholder="e.g., Rahul Verma" value={personName} onChangeText={setPersonName} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={formStyles.label}>Amount (₹)</Text>
            <TextInput style={formStyles.input} keyboardType="numeric" value={amount} onChangeText={setAmount} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={formStyles.label}>Expected due date</Text>
            <TextInput style={formStyles.input} value={dueDate} onChangeText={setDueDate} />
          </View>
        </View>
        <View>
          <Text style={formStyles.label}>Purpose</Text>
          <TextInput style={formStyles.input} placeholder="e.g., Trip split" value={purpose} onChangeText={setPurpose} />
        </View>
        <FormError message={formError} />
        <TouchableOpacity onPress={handleAddLoan} style={formStyles.primaryBtn}>
          <Text style={formStyles.primaryBtnText}>Save ledger entry</Text>
        </TouchableOpacity>
      </SheetModal>

      {/* Repayment */}
      <SheetModal
        open={Boolean(repayLoan)}
        onClose={() => setRepayLoan(null)}
        title={`Repayment · ${repayLoan?.personName ?? ''}`}
        subtitle={repayLoan ? `Balance: ${formatINR(computeLoanOutstanding(repayLoan))}` : ''}
      >
        <View>
          <Text style={formStyles.label}>Amount (₹)</Text>
          <TextInput style={formStyles.input} keyboardType="numeric" value={repAmount} onChangeText={setRepAmount} />
        </View>
        <View>
          <Text style={formStyles.label}>Note (optional)</Text>
          <TextInput style={formStyles.input} placeholder="Partial settlement" value={repNote} onChangeText={setRepNote} />
        </View>
        <FormError message={formError} />
        <TouchableOpacity onPress={handleRepaySubmit} style={formStyles.primaryBtn}>
          <Text style={formStyles.primaryBtnText}>Save repayment</Text>
        </TouchableOpacity>
      </SheetModal>

      {/* Ledger Detail */}
      <SheetModal open={Boolean(activeLoanDetail)} onClose={() => setDetailLoan(null)} title={activeLoanDetail?.personName ?? 'Ledger'}>
        {activeLoanDetail && (
          <View style={{ gap: 10 }}>
            <View style={styles.detailBox}>
              <Text style={styles.mutedSmall}>Original: {formatINR(activeLoanDetail.amount)} ({formatShortDate(activeLoanDetail.date)})</Text>
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#9E4529', marginTop: 4 }}>
                Outstanding: {formatINR(computeLoanOutstanding(activeLoanDetail))}
              </Text>
            </View>
            {activeLoanDetail.repayments.map((r) => (
              <View key={r.id} style={styles.histRow}>
                <View>
                  <Text style={styles.personName}>{r.note || 'Repayment'}</Text>
                  <Text style={styles.mutedSmall}>{formatShortDate(r.date)} · {r.paymentMethod}</Text>
                </View>
                <Text style={{ fontSize: 14, fontWeight: '800', color: Colors.sage }}>{formatINR(r.amount)}</Text>
              </View>
            ))}
            <TouchableOpacity
              onPress={() =>
                confirmDestructive(
                  'Delete record?',
                  `The ${activeLoanDetail.personName} entry and its repayment history will be removed.`,
                  'Delete',
                  () => {
                    onDeleteLoan(activeLoanDetail.id);
                    setDetailLoan(null);
                    onToast(`Deleted ${activeLoanDetail.personName}`);
                  }
                )
              }
              style={[formStyles.secondaryBtn, { borderColor: '#E8C8C3', backgroundColor: '#FCECE9' }]}
            >
              <Ionicons name="trash-outline" size={16} color={Colors.roseDark} />
              <Text style={[formStyles.secondaryBtnText, { color: Colors.roseDark }]}>Delete record</Text>
            </TouchableOpacity>
          </View>
        )}
      </SheetModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.canvas },
  hero: { paddingHorizontal: 16, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.7, color: Colors.peachText },
  heroTitle: { fontSize: 23, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  addBtnText: { fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' },
  kpiRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  kpiBox: { flex: 1, backgroundColor: 'rgba(0,0,0,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', borderRadius: 16, padding: 12 },
  kpiBoxActive: { backgroundColor: 'rgba(255,255,255,0.22)', borderColor: Colors.gold },
  kpiVal: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  kpiSub: { fontSize: 10, color: Colors.peachText, marginTop: 2 },
  body: { padding: 16, gap: 12 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6DDD2', borderRadius: 999, paddingHorizontal: 14 },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 13, color: '#292522' },
  filterPill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#F3ECE4' },
  filterPillActive: { backgroundColor: Colors.terracottaDark },
  filterText: { fontSize: 11.5, fontWeight: '700', color: '#5C4F45' },
  loanCard: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#EBE4DB', padding: 14, gap: 10 },
  avatar: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  personName: { fontSize: 14.5, fontWeight: '800', color: '#292522' },
  statusPill: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  mutedSmall: { fontSize: 11, color: '#7A7169' },
  statsStrip: { flexDirection: 'row', backgroundColor: '#F7F3EC', borderRadius: 13, paddingHorizontal: 12, paddingVertical: 10 },
  stripVal: { fontSize: 13.5, fontWeight: '800', color: '#292522', marginTop: 2 },
  bellBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#F7E8DE', alignItems: 'center', justifyContent: 'center' },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: 'center' },
  detailBox: { backgroundColor: Colors.terracottaSoft, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#EDE0D1' },
  histRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1EAE1' },
});
