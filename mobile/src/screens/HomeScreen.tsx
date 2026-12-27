import React, { useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
import { Colors } from '../theme';
import { MerchantBadge } from '../components/MerchantBadge';
import { PillProgressBar } from '../components/ui';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface HomeScreenProps {
  state: AppState;
  alertCount: number;
  onNavigate: (tab: NavTab) => void;
  onOpenQuickAdd: (defaultType?: 'expense' | 'income' | 'transfer') => void;
  onOpenAccounts: () => void;
  onOpenProfile: () => void;
  onOpenCoach: () => void;
  onInspectMerchant: (merchant: string) => void;
  onEditTransaction: (tx: Transaction) => void;
  onQuickDropGullak: (goalId: string, contribution: GoalContribution, goalName: string) => void;
}

export function HomeScreen({
  state,
  alertCount,
  onNavigate,
  onOpenQuickAdd,
  onOpenAccounts,
  onOpenProfile,
  onOpenCoach,
  onInspectMerchant,
  onEditTransaction,
  onQuickDropGullak,
}: HomeScreenProps) {
  const insets = useSafeAreaInsets();
  const [hideBalances, setHideBalances] = useState(false);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [selectedGoalId, setSelectedGoalId] = useState<string>('all');
  const [txFilter, setTxFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [txSearch, setTxSearch] = useState('');

  const today = todayISO();
  const monthKey = currentMonthKey(today);

  const totalBalance = useMemo(
    () => computeTotalBalance(state.accounts, state.transactions),
    [state.accounts, state.transactions]
  );
  const monthly = useMemo(
    () => computeMonthlySummary(state.transactions, monthKey),
    [state.transactions, monthKey]
  );
  const windows = useMemo(
    () => computeSpendingWindows(state.transactions, today),
    [state.transactions, today]
  );
  const gullak = useMemo(
    () => computeGullakSummary(state.goals, monthKey),
    [state.goals, monthKey]
  );
  const subSummary = useMemo(
    () => computeSubscriptionSummary(state.subscriptions, today),
    [state.subscriptions, today]
  );
  const loanSummary = useMemo(() => computeLoanSummary(state.loans, today), [state.loans, today]);
  const merchants = useMemo(
    () => computeMerchantSummaries(state.transactions, monthKey).slice(0, 6),
    [state.transactions, monthKey]
  );
  const accountMap = useMemo(() => new Map(state.accounts.map((a) => [a.id, a])), [state.accounts]);

  const displayINR = (val: number) => (hideBalances ? '₹••••' : formatINR(val));
  const budget = state.profile.monthlyBudget;
  const budgetPct = budget > 0 ? Math.round((monthly.expenses / budget) * 100) : 0;
  const budgetLeft = budget - monthly.expenses;

  const periodTxs = useMemo(() => {
    if (period === 'daily') return state.transactions.filter((t) => t.date === today);
    if (period === 'weekly') {
      const start = new Date();
      start.setDate(start.getDate() - 6);
      const startISO = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(start.getDate()).padStart(2, '0')}`;
      return state.transactions.filter((t) => t.date >= startISO && t.date <= today);
    }
    return state.transactions.filter((t) => t.date.startsWith(monthKey));
  }, [state.transactions, period, today, monthKey]);

  const periodCats = useMemo(() => computeCategoryBreakdown(periodTxs), [periodTxs]);
  const periodTotal =
    period === 'daily' ? windows.daily : period === 'weekly' ? windows.weekly : windows.monthly;

  const selectedGoal = state.goals.find((g) => g.id === selectedGoalId);
  const gSaved = selectedGoal ? computeGoalSaved(selectedGoal) : gullak.totalSaved;
  const gTarget = selectedGoal ? selectedGoal.targetAmount : gullak.totalTarget;
  const gRem = Math.max(0, gTarget - gSaved);
  const gPct = gTarget > 0 ? Math.min(100, Math.round((gSaved / gTarget) * 100)) : 0;
  const gTitle = selectedGoal ? selectedGoal.name : 'All Digital Gullaks';

  const insights = useMemo(() => {
    const foodCat = periodCats.find((c) => c.category.toLowerCase().includes('food'));
    const foodAmt = foodCat?.amount ?? 0;
    const estSave = Math.round(foodAmt * 0.2);
    const dueTotal = subSummary.upcoming.reduce((s, a) => s + a.amount, 0);

    const list: { icon: IconName; text: string; tab: NavTab }[] = [];
    if (foodAmt > 0) {
      list.push({
        icon: 'restaurant-outline',
        text: `Cut food spends by 20% and save about ${displayINR(estSave)}.`,
        tab: 'leaks',
      });
    }
    if (subSummary.upcoming.length > 0) {
      list.push({
        icon: 'calendar-outline',
        text: `${subSummary.upcoming.length} payments worth ${displayINR(dueTotal)} due in 14 days.`,
        tab: 'alerts',
      });
    }
    if (loanSummary.totalLentOutstanding > 0) {
      list.push({
        icon: 'people-outline',
        text: `${displayINR(loanSummary.totalLentOutstanding)} still to come back to you.`,
        tab: 'lend',
      });
    }
    return list;
  }, [periodCats, subSummary, loanSummary, hideBalances]);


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
      .slice(0, 8);
  }, [state.transactions, txFilter, txSearch, accountMap]);

  function handleDrop500() {
    const target =
      selectedGoal?.status === 'active'
        ? selectedGoal
        : selectedGoal
          ? undefined
          : state.goals.find((g) => g.status === 'active');
    if (!target) {
      // No active goal to receive money: let the user pick or create one.
      onNavigate('gullak');
      return;
    }
    onQuickDropGullak(
      target.id,
      { id: generateId('gc'), amount: 500, date: today, note: 'Quick home Gullak drop' },
      target.name
    );
  }

  const quickActions: { label: string; icon: IconName; onPress: () => void }[] = [
    { label: 'Expense', icon: 'arrow-up', onPress: () => onOpenQuickAdd('expense') },
    { label: 'Income', icon: 'arrow-down', onPress: () => onOpenQuickAdd('income') },
    { label: 'Transfer', icon: 'swap-horizontal', onPress: () => onOpenQuickAdd('transfer') },
    { label: 'Lend', icon: 'people-outline', onPress: () => onNavigate('lend') },
  ];

  const yesterday = (() => {
    const d = new Date(`${today}T00:00:00`);
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();
  const dayLabel = (date: string) =>
    date === today ? 'Today' : date === yesterday ? 'Yesterday' : formatShortDate(date);
  const maxCat = Math.max(1, ...periodCats.map((c) => c.amount));

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: 96, paddingTop: Math.max(14, insets.top + 8) }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onOpenProfile} style={styles.avatar} accessibilityRole="button" accessibilityLabel="Profile and settings">
          <Text style={styles.avatarText}>{state.profile.name.trim().charAt(0).toUpperCase() || 'S'}</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.small}>{getGreeting()}</Text>
          <Text style={styles.name} numberOfLines={1}>{state.profile.name}</Text>
        </View>
        <TouchableOpacity onPress={onOpenCoach} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="Open AI coach">
          <Ionicons name="chatbubble-ellipses-outline" size={21} color={Colors.ink} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onNavigate('alerts')} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="Alerts">
          <Ionicons name="notifications-outline" size={21} color={Colors.ink} />
          {alertCount > 0 && <View style={styles.dot} />}
        </TouchableOpacity>
      </View>

      {/* Balance */}
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.small}>Total balance</Text>
          <TouchableOpacity
            onPress={() => setHideBalances((h) => !h)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hideBalances ? 'Show balances' : 'Hide balances'}
          >
            <Ionicons name={hideBalances ? 'eye-off-outline' : 'eye-outline'} size={18} color={Colors.muted} />
          </TouchableOpacity>
        </View>
        <Text style={styles.balance}>{displayINR(totalBalance)}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
          {state.accounts.map((acc) => (
            <TouchableOpacity key={acc.id} onPress={onOpenAccounts} style={styles.account}>
              <Text style={styles.tiny} numberOfLines={1}>{acc.name}</Text>
              <Text style={styles.accountAmt}>{displayINR(computeAccountBalance(acc, state.transactions))}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity onPress={onOpenAccounts} style={[styles.account, { justifyContent: 'center' }]} accessibilityLabel="Manage accounts">
            <Ionicons name="add" size={20} color={Colors.terracotta} />
          </TouchableOpacity>
        </ScrollView>
      </View>

      <View style={[styles.card, styles.actions]}>
        {quickActions.map((qa) => (
          <TouchableOpacity key={qa.label} onPress={qa.onPress} style={styles.action} accessibilityRole="button" accessibilityLabel={`Add ${qa.label}`}>
            <View style={styles.actionIcon}>
              <Ionicons name={qa.icon} size={20} color={Colors.terracotta} />
            </View>
            <Text style={styles.actionLabel}>{qa.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* This month */}
      <View style={styles.card}>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.small}>Spent this month</Text>
            <Text style={styles.stat}>{displayINR(monthly.expenses)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.small}>Income</Text>
            <Text style={[styles.stat, { color: Colors.emerald }]}>{displayINR(monthly.income)}</Text>
          </View>
        </View>
        {budget > 0 && (
          <TouchableOpacity
            onPress={onOpenProfile}
            style={{ marginTop: 14, gap: 8 }}
            accessibilityRole="button"
            accessibilityLabel={`Monthly budget, ${budgetPct} percent used. Edit budget`}
          >
            <PillProgressBar percent={budgetPct} color={budgetPct >= 100 ? Colors.rose : Colors.terracotta} height={6} />
            <Text style={styles.tiny}>
              {budgetLeft >= 0 ? `${displayINR(budgetLeft)} left` : `${displayINR(-budgetLeft)} over`} of {displayINR(budget)} budget
            </Text>
          </TouchableOpacity>
        )}
        {insights.map((item) => (
          <TouchableOpacity key={item.tab} onPress={() => onNavigate(item.tab)} style={styles.insight}>
            <Ionicons name={item.icon} size={18} color={Colors.muted} />
            <Text style={styles.insightText}>{item.text}</Text>
            <Ionicons name="chevron-forward" size={16} color={Colors.mutedLight} />
          </TouchableOpacity>
        ))}
      </View>

      {/* Gullak */}
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.title}>Gullak</Text>
          <TouchableOpacity onPress={() => onNavigate('gullak')} hitSlop={8}>
            <Text style={styles.link}>View goals</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.gullakRow}>
          <Image source={require('../../assets/gullak-hero.jpg')} style={styles.pot} resizeMode="cover" />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.small} numberOfLines={1}>{selectedGoal ? selectedGoal.name : 'All goals'}</Text>
            <Text style={styles.stat}>{displayINR(gSaved)}</Text>
            <PillProgressBar percent={gPct} height={5} />
            <Text style={styles.tiny}>{gPct}% of {displayINR(gTarget)} · {displayINR(gRem)} to go</Text>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {[{ id: 'all', name: 'All goals' }, ...state.goals].map((g) => (
            <TouchableOpacity
              key={g.id}
              onPress={() => setSelectedGoalId(g.id)}
              style={[styles.chip, selectedGoalId === g.id && styles.chipActive]}
            >
              <Text style={[styles.chipText, selectedGoalId === g.id && styles.chipTextActive]}>{g.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <TouchableOpacity onPress={handleDrop500} style={styles.outlineBtn}>
          <Text style={styles.outlineBtnText}>Add ₹500</Text>
        </TouchableOpacity>
      </View>

      {/* Transactions */}
      <View style={styles.card}>
        <Text style={styles.title}>Transactions</Text>
        <View style={styles.search}>
          <Ionicons name="search-outline" size={16} color={Colors.mutedLight} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search merchant, category or bank"
            placeholderTextColor={Colors.mutedLight}
            value={txSearch}
            onChangeText={setTxSearch}
          />
        </View>
        <View style={{ flexDirection: 'row' }}>
          {(['all', 'expense', 'income'] as const).map((f) => (
            <TouchableOpacity key={f} onPress={() => setTxFilter(f)} style={[styles.chip, txFilter === f && styles.chipActive]}>
              <Text style={[styles.chipText, txFilter === f && styles.chipTextActive]}>
                {f === 'all' ? 'All' : f === 'expense' ? 'Spent' : 'Received'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {recentTx.map((t, idx) => (
          <View key={t.id}>
            {(idx === 0 || recentTx[idx - 1].date !== t.date) && <Text style={styles.day}>{dayLabel(t.date)}</Text>}
            <TouchableOpacity onPress={() => onEditTransaction(t)} style={styles.tx}>
              <MerchantBadge name={t.merchant} category={t.category} size="md" />
              <View style={{ flex: 1 }}>
                <Text style={styles.txName} numberOfLines={1}>{t.merchant}</Text>
                <Text style={styles.tiny} numberOfLines={1}>
                  {t.category} · {accountMap.get(t.accountId)?.name ?? 'Account'}
                </Text>
              </View>
              <Text style={[styles.txAmt, t.type === 'income' && { color: Colors.emerald }]}>
                {t.type === 'income' ? '+' : ''}
                {displayINR(t.amount)}
              </Text>
            </TouchableOpacity>
          </View>
        ))}
        {recentTx.length === 0 && <Text style={styles.empty}>No matching transactions.</Text>}
      </View>

      {/* Spending by category */}
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.title}>Spending</Text>
          <View style={{ flexDirection: 'row' }}>
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <TouchableOpacity key={p} onPress={() => setPeriod(p)} style={[styles.chip, period === p && styles.chipActive]}>
                <Text style={[styles.chipText, period === p && styles.chipTextActive]}>
                  {p === 'daily' ? 'Day' : p === 'weekly' ? 'Week' : 'Month'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <Text style={styles.stat}>{displayINR(periodTotal)}</Text>
        {periodCats.slice(0, 6).map((cat) => (
          <View key={cat.category} style={{ gap: 6, marginTop: 14 }}>
            <View style={styles.row}>
              <Text style={styles.catName}>{cat.category}</Text>
              <Text style={styles.catAmt}>{displayINR(cat.amount)}</Text>
            </View>
            <PillProgressBar percent={(cat.amount / maxCat) * 100} height={4} />
          </View>
        ))}
        {periodCats.length === 0 && <Text style={styles.empty}>No expenses logged for this period.</Text>}
      </View>

      {/* Merchants */}
      {merchants.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.title}>Top merchants this month</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14 }}>
            {merchants.map((m) => (
              <TouchableOpacity key={m.merchant} onPress={() => onInspectMerchant(m.merchant)} style={styles.merchant}>
                <MerchantBadge name={m.merchant} category={m.category} size="lg" />
                <Text style={styles.tiny} numberOfLines={1}>{m.merchant.replace(/\s*\(.*\)/, '')}</Text>
                <Text style={styles.accountAmt}>{displayINR(m.amount)}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.canvas },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 4 },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.ink, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  name: { fontSize: 16, fontWeight: '700', color: Colors.ink },
  iconBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.rose },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, marginHorizontal: 16, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 15, fontWeight: '700', color: Colors.ink },
  link: { fontSize: 13, fontWeight: '600', color: Colors.terracotta },
  small: { fontSize: 12.5, color: Colors.muted },
  tiny: { fontSize: 11.5, color: Colors.muted },
  balance: { fontSize: 32, fontWeight: '700', color: Colors.ink, marginTop: 4 },
  stat: { fontSize: 20, fontWeight: '700', color: Colors.ink, marginTop: 2 },
  account: { borderWidth: 1, borderColor: Colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginRight: 8, minWidth: 48, alignItems: 'flex-start' },
  accountAmt: { fontSize: 13, fontWeight: '600', color: Colors.ink, marginTop: 2 },
  actions: { flexDirection: 'row' },
  action: { flex: 1, alignItems: 'center', gap: 8 },
  actionIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.terracottaTint, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 12, color: Colors.ink },
  insight: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 12, marginTop: 12 },
  insightText: { flex: 1, fontSize: 12.5, lineHeight: 18, color: Colors.ink },
  gullakRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginVertical: 14 },
  pot: { width: 84, height: 84, borderRadius: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: Colors.border, marginRight: 6 },
  chipActive: { backgroundColor: Colors.ink, borderColor: Colors.ink },
  chipText: { fontSize: 12, color: Colors.ink },
  chipTextActive: { color: '#FFFFFF' },
  outlineBtn: { borderWidth: 1, borderColor: Colors.terracotta, borderRadius: 10, paddingVertical: 10, alignItems: 'center', marginTop: 12 },
  outlineBtnText: { fontSize: 13.5, fontWeight: '600', color: Colors.terracotta },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.surfaceMuted, borderRadius: 10, paddingHorizontal: 12, marginVertical: 12 },
  searchInput: { flex: 1, paddingVertical: 9, fontSize: 13, color: Colors.ink },
  day: { fontSize: 12, fontWeight: '600', color: Colors.muted, marginTop: 16, marginBottom: 2 },
  tx: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  txName: { fontSize: 14, fontWeight: '600', color: Colors.ink },
  txAmt: { fontSize: 14, fontWeight: '600', color: Colors.ink },
  catName: { fontSize: 13, color: Colors.inkSecondary },
  catAmt: { fontSize: 13, fontWeight: '600', color: Colors.ink },
  merchant: { width: 84, alignItems: 'center', gap: 6 },
  empty: { textAlign: 'center', color: Colors.muted, fontSize: 12.5, paddingVertical: 20 },
});
