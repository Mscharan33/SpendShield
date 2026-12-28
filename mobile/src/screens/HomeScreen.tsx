import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableScale as TouchableOpacity } from '../components/motion';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppState, GoalContribution, NavTab, SavingsGoal, Transaction } from '../types';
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
import { confirmAction } from '../lib/confirm';
import { Avatar, PillProgressBar } from '../components/ui';
import { AnimatedNumber, FadeInUp, animateNext } from '../components/motion';
import { GoldCoinIcon, GullakArt } from '../components/BrandIcons';

// The card entrance plays once per app session, not on every visit to Home.
let homeIntroPlayed = false;

type IconName = React.ComponentProps<typeof Ionicons>['name'];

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
  onDismissCashReminder,
  onOpenAccounts,
  onOpenProfile,
  onOpenCoach,
  onInspectMerchant,
  onEditTransaction,
  onQuickDropGullak,
}: HomeScreenProps) {
  const insets = useSafeAreaInsets();
  const [hideBalances, setHideBalances] = useState(false);
  const coinAnim = useRef(new Animated.Value(0)).current;
  const steps = [
    { label: 'Log your first transaction', done: state.transactions.length > 0, onPress: () => onOpenQuickAdd('expense') },
    { label: 'Create a Gullak savings goal', done: state.goals.length > 0, onPress: () => onNavigate('gullak') },
    { label: 'Track a recurring payment', done: state.subscriptions.length > 0, onPress: () => onNavigate('alerts') },
  ];
  const [txLimit, setTxLimit] = useState(8);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [selectedGoalId, setSelectedGoalId] = useState<string>('all');
  const [txFilter, setTxFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [txSearch, setTxSearch] = useState('');

  useEffect(() => {
    homeIntroPlayed = true;
  }, []);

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
  const money = (val: number, style: object) =>
    hideBalances ? (
      <Text style={style}>₹••••</Text>
    ) : (
      <AnimatedNumber value={val} format={formatINR} style={style} />
    );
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
  }, [state.transactions, txFilter, txSearch, accountMap]);
  const visibleTx = recentTx.slice(0, txLimit);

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
    confirmAction('Add to Gullak?', `Add ${formatINR(500)} to "${target.name}".`, 'Add ₹500', () => dropToGullak(target));
  }

  function dropToGullak(target: SavingsGoal) {
    coinAnim.setValue(0);
    Animated.timing(coinAnim, {
      toValue: 1,
      duration: 900,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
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
          <Avatar name={state.profile.name} color={state.profile.avatarColor} photoUri={state.profile.photoUri} emoji={state.profile.avatarEmoji} size={38} />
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
      <FadeInUp delay={0} skip={homeIntroPlayed} style={[styles.card, styles.hero]}>
        <View style={styles.row}>
          <Text style={styles.heroLabel}>Total balance</Text>
          <TouchableOpacity
            onPress={() => setHideBalances((h) => !h)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hideBalances ? 'Show balances' : 'Hide balances'}
          >
            <Ionicons name={hideBalances ? 'eye-off-outline' : 'eye-outline'} size={18} color="rgba(255,255,255,0.85)" />
          </TouchableOpacity>
        </View>
        {money(totalBalance, styles.heroAmount)}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
          {state.accounts.map((acc) => (
            <TouchableOpacity key={acc.id} onPress={onOpenAccounts} style={styles.heroAccount}>
              <Text style={styles.heroAccountName} numberOfLines={1}>{acc.name}</Text>
              <Text style={styles.heroAccountAmt}>{displayINR(computeAccountBalance(acc, state.transactions))}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity onPress={onOpenAccounts} style={[styles.heroAccount, { justifyContent: 'center' }]} accessibilityLabel="Manage accounts">
            <Ionicons name="add" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </ScrollView>
      </FadeInUp>

      <FadeInUp delay={70} skip={homeIntroPlayed} style={[styles.card, styles.actions]}>
        {quickActions.map((qa) => (
          <TouchableOpacity key={qa.label} onPress={qa.onPress} style={styles.action} accessibilityRole="button" accessibilityLabel={`Add ${qa.label}`}>
            <View style={styles.actionIcon}>
              <Ionicons name={qa.icon} size={20} color={Colors.primary} />
            </View>
            <Text style={styles.actionLabel}>{qa.label}</Text>
          </TouchableOpacity>
        ))}
      </FadeInUp>

      {showCashCheckIn && (
        <FadeInUp delay={140} skip={homeIntroPlayed} style={styles.cashCard}>
          <View style={styles.cashTop}>
            <View style={styles.cashIcon}>
              <Ionicons name="moon-outline" size={18} color={Colors.primaryDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cashTitle}>Any cash spent today?</Text>
              <Text style={styles.cashSub}>
                Chai, auto, snacks — log it by voice before you forget.
              </Text>
            </View>
          </View>
          <View style={styles.cashActions}>
            <TouchableOpacity
              onPress={onDismissCashReminder}
              style={styles.cashSecondaryBtn}
              accessibilityRole="button"
              accessibilityLabel="No cash spent today"
            >
              <Text style={styles.cashSecondaryText}>No cash today</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => onOpenQuickAdd('expense', 'Cash')}
              style={styles.cashPrimaryBtn}
              accessibilityRole="button"
              accessibilityLabel="Log cash spend"
            >
              <Ionicons name="mic-outline" size={15} color="#FFFFFF" />
              <Text style={styles.cashPrimaryText}>Log cash</Text>
            </TouchableOpacity>
          </View>
        </FadeInUp>
      )}

      {/* First steps, until the ledger has some life in it */}
      {steps.some((st) => !st.done) && (
        <FadeInUp delay={170} skip={homeIntroPlayed} style={styles.card}>
          <Text style={styles.title}>Get started</Text>
          <Text style={styles.startSub}>
            {steps.filter((st) => st.done).length} of {steps.length} done. Tap a step to begin.
          </Text>
          {steps.map((st) => (
            <TouchableOpacity key={st.label} onPress={st.onPress} disabled={st.done} style={styles.stepRow}>
              <View style={[styles.stepDot, st.done && styles.stepDotDone]}>
                {st.done ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
              </View>
              <Text style={[styles.stepText, st.done && styles.stepTextDone]}>{st.label}</Text>
              {!st.done && <Ionicons name="chevron-forward" size={16} color={Colors.mutedLight} />}
            </TouchableOpacity>
          ))}
        </FadeInUp>
      )}

      {/* This month */}
      <FadeInUp delay={210} skip={homeIntroPlayed} style={styles.card}>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.small}>Spent this month</Text>
            {money(monthly.expenses, styles.stat)}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.small}>Income</Text>
            {money(monthly.income, [styles.stat, { color: Colors.emerald }])}
          </View>
        </View>
        {budget > 0 && (
          <TouchableOpacity
            onPress={onOpenProfile}
            style={{ marginTop: 14, gap: 8 }}
            accessibilityRole="button"
            accessibilityLabel={`Monthly budget, ${budgetPct} percent used. Edit budget`}
          >
            <PillProgressBar percent={budgetPct} color={budgetPct >= 100 ? Colors.rose : Colors.primary} height={6} />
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
      </FadeInUp>

      {/* Gullak */}
      <FadeInUp delay={280} skip={homeIntroPlayed} style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.title}>Gullak</Text>
          <TouchableOpacity onPress={() => onNavigate('gullak')} hitSlop={8}>
            <Text style={styles.link}>View goals</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.gullakRow}>
          <Animated.View
            style={{
              transform: [
                {
                  scale: coinAnim.interpolate({
                    inputRange: [0, 0.6, 0.8, 1],
                    outputRange: [1, 1, 1.1, 1],
                  }),
                },
              ],
            }}
          >
            <Animated.View
              pointerEvents="none"
              style={[
                styles.coin,
                {
                  opacity: coinAnim.interpolate({ inputRange: [0, 0.1, 0.65, 0.8], outputRange: [0, 1, 1, 0] }),
                  transform: [
                    { translateY: coinAnim.interpolate({ inputRange: [0, 0.7], outputRange: [-34, 30], extrapolate: 'clamp' }) },
                  ],
                },
              ]}
            >
              <GoldCoinIcon size={24} />
            </Animated.View>
            <GullakArt size={84} coin={false} />
          </Animated.View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.small} numberOfLines={1}>{selectedGoal ? selectedGoal.name : 'All goals'}</Text>
            {money(gSaved, styles.stat)}
            <PillProgressBar percent={gPct} height={5} />
            <Text style={styles.tiny}>{gPct}% of {displayINR(gTarget)} · {displayINR(gRem)} to go</Text>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {[{ id: 'all', name: 'All goals' }, ...state.goals].map((g) => (
            <TouchableOpacity
              key={g.id}
              onPress={() => {
                animateNext();
                setSelectedGoalId(g.id);
              }}
              style={[styles.chip, selectedGoalId === g.id && styles.chipActive]}
            >
              <Text style={[styles.chipText, selectedGoalId === g.id && styles.chipTextActive]}>{g.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        {state.goals.length > 0 ? (
          <TouchableOpacity onPress={handleDrop500} style={styles.outlineBtn}>
            <Text style={styles.outlineBtnText}>Add ₹500</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={() => onNavigate('gullak')} style={styles.outlineBtn}>
            <Text style={styles.outlineBtnText}>Create your first goal</Text>
          </TouchableOpacity>
        )}
      </FadeInUp>

      {/* Transactions */}
      <FadeInUp delay={350} skip={homeIntroPlayed} style={styles.card}>
        <Text style={styles.title}>Transactions</Text>
        <View style={styles.search}>
          <Ionicons name="search-outline" size={16} color={Colors.mutedLight} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search merchant, category or bank"
            placeholderTextColor={Colors.mutedLight}
            value={txSearch}
            onChangeText={(v) => {
              setTxSearch(v);
              setTxLimit(8);
            }}
          />
        </View>
        <View style={{ flexDirection: 'row' }}>
          {(['all', 'expense', 'income'] as const).map((f) => (
            <TouchableOpacity key={f} onPress={() => {
                animateNext();
                setTxFilter(f);
              }} style={[styles.chip, txFilter === f && styles.chipActive]}>
              <Text style={[styles.chipText, txFilter === f && styles.chipTextActive]}>
                {f === 'all' ? 'All' : f === 'expense' ? 'Spent' : 'Received'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {visibleTx.map((t, idx) => (
          <View key={t.id}>
            {(idx === 0 || visibleTx[idx - 1].date !== t.date) && <Text style={styles.day}>{dayLabel(t.date)}</Text>}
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
        {recentTx.length > txLimit && (
          <TouchableOpacity
            onPress={() => {
              animateNext();
              setTxLimit((n) => n + 15);
            }}
            style={styles.showMore}
            accessibilityRole="button"
          >
            <Text style={styles.showMoreText}>
              Show more ({recentTx.length - txLimit} older)
            </Text>
          </TouchableOpacity>
        )}
        {txLimit > 8 && recentTx.length <= txLimit && recentTx.length > 8 && (
          <TouchableOpacity
            onPress={() => {
              animateNext();
              setTxLimit(8);
            }}
            style={styles.showMore}
            accessibilityRole="button"
          >
            <Text style={styles.showMoreText}>Show less</Text>
          </TouchableOpacity>
        )}
        {recentTx.length === 0 &&
          (state.transactions.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No transactions yet</Text>
              <Text style={styles.empty}>Add your first one, or say it out loud in Quick Add.</Text>
              <TouchableOpacity onPress={() => onOpenQuickAdd('expense')} style={styles.emptyBtn}>
                <Text style={styles.emptyBtnText}>Add a transaction</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.empty}>No transactions match your search.</Text>
          ))}
      </FadeInUp>

      {/* Spending by category */}
      <FadeInUp delay={420} skip={homeIntroPlayed} style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.title}>Spending</Text>
          <View style={{ flexDirection: 'row' }}>
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <TouchableOpacity key={p} onPress={() => {
                  animateNext();
                  setPeriod(p);
                }} style={[styles.chip, period === p && styles.chipActive]}>
                <Text style={[styles.chipText, period === p && styles.chipTextActive]}>
                  {p === 'daily' ? 'Day' : p === 'weekly' ? 'Week' : 'Month'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        {money(periodTotal, styles.stat)}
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
      </FadeInUp>

      {/* Merchants */}
      {merchants.length > 0 && (
        <FadeInUp delay={490} skip={homeIntroPlayed} style={styles.card}>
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
        </FadeInUp>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.canvas },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 4 },
  avatar: { width: 38, height: 38, borderRadius: 19 },
  avatarText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  name: { fontSize: 16, fontWeight: '700', color: Colors.ink },
  iconBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: Colors.borderLight, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.rose },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: Colors.borderLight, padding: 16, marginHorizontal: 16, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 15, fontWeight: '700', color: Colors.ink, letterSpacing: -0.2 },
  link: { fontSize: 13, fontWeight: '600', color: Colors.primary },
  small: { fontSize: 12.5, color: Colors.muted },
  tiny: { fontSize: 11.5, color: Colors.muted },
  hero: { backgroundColor: Colors.primary, borderColor: Colors.primary, borderRadius: 24, padding: 20 },
  heroLabel: { fontSize: 13, color: 'rgba(255,255,255,0.78)', fontWeight: '500' },
  heroAmount: { fontSize: 36, fontWeight: '800', color: '#FFFFFF', marginTop: 6, letterSpacing: -1 },
  heroAccount: { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.22)', borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 9, marginRight: 8, minWidth: 52, alignItems: 'flex-start' },
  heroAccountName: { fontSize: 11.5, color: 'rgba(255,255,255,0.78)' },
  heroAccountAmt: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF', marginTop: 2 },
  balance: { fontSize: 33, fontWeight: '700', color: Colors.ink, marginTop: 4, letterSpacing: -0.7 },
  stat: { fontSize: 20, fontWeight: '700', color: Colors.ink, marginTop: 2, letterSpacing: -0.3 },
  account: { borderWidth: 1, borderColor: Colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginRight: 8, minWidth: 48, alignItems: 'flex-start' },
  accountAmt: { fontSize: 13, fontWeight: '600', color: Colors.ink, marginTop: 2 },
  actions: { flexDirection: 'row' },
  action: { flex: 1, alignItems: 'center', gap: 8 },
  actionIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: Colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 12, fontWeight: '500', color: Colors.ink },
  cashCard: { backgroundColor: Colors.primarySoft, borderRadius: 18, borderWidth: 1, borderColor: '#D5DEFB', padding: 14, marginHorizontal: 16, marginTop: 12, gap: 12 },
  cashTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cashIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D5DEFB', alignItems: 'center', justifyContent: 'center' },
  cashTitle: { fontSize: 14, fontWeight: '700', color: Colors.primaryDeep },
  cashSub: { fontSize: 12, color: Colors.inkSecondary, marginTop: 2, lineHeight: 16 },
  cashActions: { flexDirection: 'row', gap: 8 },
  cashSecondaryBtn: { flex: 1, borderRadius: 10, borderWidth: 1, borderColor: '#D5DEFB', backgroundColor: '#FFFFFF', paddingVertical: 9, alignItems: 'center', justifyContent: 'center' },
  cashSecondaryText: { fontSize: 12.5, fontWeight: '600', color: Colors.inkSecondary },
  cashPrimaryBtn: { flex: 1, flexDirection: 'row', gap: 6, borderRadius: 10, backgroundColor: Colors.primary, paddingVertical: 9, alignItems: 'center', justifyContent: 'center' },
  cashPrimaryText: { fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' },
  insight: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 12, marginTop: 12 },
  insightText: { flex: 1, fontSize: 12.5, lineHeight: 18, color: Colors.ink },
  gullakRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginVertical: 14 },
  coin: { position: 'absolute', top: 0, left: 30, zIndex: 5 },
  pot: { width: 84, height: 84, borderRadius: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: Colors.border, marginRight: 6 },
  chipActive: { backgroundColor: Colors.ink, borderColor: Colors.ink },
  chipText: { fontSize: 12, color: Colors.ink },
  chipTextActive: { color: '#FFFFFF' },
  outlineBtn: { borderWidth: 1, borderColor: Colors.primary, borderRadius: 10, paddingVertical: 10, alignItems: 'center', marginTop: 12 },
  outlineBtnText: { fontSize: 13.5, fontWeight: '600', color: Colors.primary },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.surfaceMuted, borderRadius: 10, paddingHorizontal: 12, marginVertical: 12 },
  searchInput: { flex: 1, paddingVertical: 9, fontSize: 13, color: Colors.ink },
  day: { fontSize: 12, fontWeight: '600', color: Colors.muted, marginTop: 16, marginBottom: 2 },
  tx: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  txName: { fontSize: 14, fontWeight: '600', color: Colors.ink },
  txAmt: { fontSize: 14, fontWeight: '600', color: Colors.ink },
  catName: { fontSize: 13, color: Colors.inkSecondary },
  catAmt: { fontSize: 13, fontWeight: '600', color: Colors.ink },
  merchant: { width: 84, alignItems: 'center', gap: 6 },
  startSub: { fontSize: 12.5, color: Colors.muted, marginTop: 2, marginBottom: 6 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: Colors.border },
  stepDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: Colors.mutedLight, alignItems: 'center', justifyContent: 'center' },
  stepDotDone: { backgroundColor: Colors.emerald, borderColor: Colors.emerald },
  stepText: { flex: 1, fontSize: 14, fontWeight: '600', color: Colors.ink },
  stepTextDone: { color: Colors.muted, textDecorationLine: 'line-through', fontWeight: '500' },
  showMore: { alignItems: 'center', paddingVertical: 12, marginTop: 4, borderTopWidth: 1, borderTopColor: Colors.border },
  showMoreText: { color: Colors.primary, fontSize: 13, fontWeight: '600' },
  emptyBox: { alignItems: 'center', paddingVertical: 12 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: Colors.ink },
  emptyBtn: { marginTop: 4, backgroundColor: Colors.primary, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 11 },
  emptyBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  empty: { textAlign: 'center', color: Colors.muted, fontSize: 12.5, paddingVertical: 20 },
});
