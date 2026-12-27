import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppState, GoalContribution, NavTab, Transaction } from '../types';
import {
  computeAccountBalance,
  computeCategoryBreakdown,
  computeGoalSaved,
  computeGullakSummary,
  computeLoanSummary,
  computeLoggingStreak,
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
import { Colors, DONUT_COLORS, Shadows } from '../theme';
import { GoldCoinIcon } from '../components/BrandIcons';
import { MerchantBadge } from '../components/MerchantBadge';
import { DonutChart, PillProgressBar } from '../components/ui';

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
  const [insightIndex, setInsightIndex] = useState(0);
  const [txFilter, setTxFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [txSearch, setTxSearch] = useState('');
  const coinAnim = useRef(new Animated.Value(0)).current;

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

  const savingsRate =
    monthly.income > 0
      ? Math.max(0, Math.round(((monthly.income - monthly.expenses) / monthly.income) * 100))
      : 0;

  const displayINR = (val: number) => (hideBalances ? '₹••••' : formatINR(val));
  const streak = useMemo(
    () => computeLoggingStreak(state.transactions, today),
    [state.transactions, today]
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

    return [
      {
        tag: 'MONEY LEAK INSIGHT',
        text:
          foodAmt > 0
            ? `You spent ${displayINR(foodAmt)} on food & dining. Cutting it by 20% could save ~${displayINR(
                estSave
              )} this month.`
            : 'Keep logging your daily spends to uncover silent money leaks automatically.',
        cta: 'Inspect Leaks →',
        tab: 'leaks' as NavTab,
        bg: Colors.goldSoft,
        border: Colors.goldBorder,
        accent: Colors.goldDark,
        textCol: '#451A03',
        icon: 'sparkles' as IconName,
      },
      {
        tag: 'UPCOMING AUTOPAY ALERT',
        text:
          subSummary.upcoming.length > 0
            ? `${subSummary.upcoming.length} recurring payment${
                subSummary.upcoming.length === 1 ? '' : 's'
              } totaling ${displayINR(dueTotal)} due within 14 days.`
            : 'No upcoming subscriptions due in the next 14 days.',
        cta: 'Review Alerts →',
        tab: 'alerts' as NavTab,
        bg: Colors.roseSoft,
        border: Colors.roseBorder,
        accent: '#BE123C',
        textCol: '#4C0519',
        icon: 'notifications' as IconName,
      },
      {
        tag: 'LEND & LOAN REMINDER',
        text:
          loanSummary.totalLentOutstanding > 0
            ? `You have ${displayINR(loanSummary.totalLentOutstanding)} yet to receive across ${
                loanSummary.lentPeopleCount
              } ${loanSummary.lentPeopleCount === 1 ? 'person' : 'people'}.`
            : 'Your personal lending ledger is all settled.',
        cta: 'Open Ledger →',
        tab: 'lend' as NavTab,
        bg: Colors.indigoSoft,
        border: Colors.indigoBorder,
        accent: '#4338CA',
        textCol: '#1E1B4B',
        icon: 'cash' as IconName,
      },
    ];
  }, [periodCats, subSummary, loanSummary, hideBalances]);

  const activeInsight = insights[insightIndex % insights.length];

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
    coinAnim.setValue(0);
    Animated.timing(coinAnim, {
      toValue: 1,
      duration: 700,
      useNativeDriver: true,
    }).start();
    onQuickDropGullak(
      target.id,
      { id: generateId('gc'), amount: 500, date: today, note: 'Quick home Gullak drop' },
      target.name
    );
  }

  const coinTranslateY = coinAnim.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [-32, 16, 26],
  });
  const coinOpacity = coinAnim.interpolate({
    inputRange: [0, 0.2, 0.8, 1],
    outputRange: [0, 1, 1, 0],
  });

  const quickActions: { label: string; icon: IconName; bg: string; border: string; fg: string; onPress: () => void }[] = [
    { label: 'Add\nExpense', icon: 'remove-circle-outline', bg: Colors.roseSoft, border: '#FFE4E6', fg: Colors.rose, onPress: () => onOpenQuickAdd('expense') },
    { label: 'Add\nIncome', icon: 'add-circle-outline', bg: Colors.emeraldSoft, border: Colors.emeraldBorder, fg: Colors.emerald, onPress: () => onOpenQuickAdd('income') },
    { label: 'Transfer\nRecord', icon: 'swap-horizontal-outline', bg: Colors.skySoft, border: Colors.skyBorder, fg: Colors.sky, onPress: () => onOpenQuickAdd('transfer') },
    { label: 'Add\nSavings', icon: 'disc-outline', bg: Colors.terracottaSoft, border: Colors.terracottaBorder, fg: Colors.terracotta, onPress: handleDrop500 },
    { label: 'Lend\nRecord', icon: 'cash-outline', bg: Colors.indigoSoft, border: '#E0E7FF', fg: Colors.indigo, onPress: () => onNavigate('lend') },
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: 112 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero Header */}
      <LinearGradient
        colors={[Colors.terracottaDeep, Colors.terracottaMid, Colors.terracottaBright]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, Shadows.hero, { paddingTop: Math.max(18, insets.top + 8) }]}
      >
        <View style={styles.heroTopRow}>
          <TouchableOpacity onPress={onOpenProfile} style={styles.avatarBtn} hitSlop={6} accessibilityRole="button" accessibilityLabel="Profile and settings" activeOpacity={0.8}>
            <Ionicons name="person-outline" size={16} color={Colors.cream} />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={styles.greeting} numberOfLines={1}>
              {getGreeting()}, {state.profile.name} •{' '}
              {formatLongDate(today).replace(/,\s*\d{4}$/, '')}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <Text style={styles.brandName}>SpendShield</Text>
              {streak > 1 && (
                <View style={styles.streakPill}>
                  <Ionicons name="flame" size={10} color={Colors.gold} />
                  <Text style={styles.streakText}>{streak}d streak</Text>
                </View>
              )}
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TouchableOpacity onPress={onOpenCoach} style={styles.heroIconBtn} hitSlop={6} accessibilityRole="button" accessibilityLabel="Open AI coach">
              <Ionicons name="sparkles-outline" size={16} color={Colors.gold} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setHideBalances((h) => !h)}
              style={styles.heroIconBtn}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={hideBalances ? 'Show balances' : 'Hide balances'}
            >
              <Ionicons
                name={hideBalances ? 'eye-off-outline' : 'eye-outline'}
                size={16}
                color={Colors.cream}
              />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => onNavigate('alerts')} style={styles.heroIconBtn} hitSlop={6} accessibilityRole="button" accessibilityLabel="Alerts">
              <Ionicons name="notifications-outline" size={16} color={Colors.cream} />
              {alertCount > 0 && <View style={styles.heroDot} />}
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.balanceRow}>
          <View>
            <Text style={styles.balanceLabel}>AVAILABLE BALANCE</Text>
            <Text style={styles.balanceValue}>{displayINR(totalBalance)}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <View style={styles.ratePill}>
              <Ionicons name="trending-up" size={12} color={Colors.gold} />
              <Text style={styles.rateText}>{savingsRate}% Saved</Text>
            </View>
            <Text style={styles.rateSub}>Monthly Savings Rate</Text>
          </View>
        </View>

        {/* 3-Column Overview Strip */}
        <View style={styles.overviewStrip}>
          <View style={{ flex: 1 }}>
            <View style={styles.dotLabel}>
              <View style={[styles.dot, { backgroundColor: '#6EE7B7' }]} />
              <Text style={[styles.stripLabel, { color: '#D1FAE5' }]}>Income</Text>
            </View>
            <Text style={styles.stripVal} numberOfLines={1}>
              {displayINR(monthly.income)}
            </Text>
          </View>
          <View style={[styles.stripMid, { flex: 1 }]}>
            <View style={styles.dotLabel}>
              <View style={[styles.dot, { backgroundColor: '#FDA4AF' }]} />
              <Text style={[styles.stripLabel, { color: '#FFE4E6' }]}>Expenses</Text>
            </View>
            <Text style={styles.stripVal} numberOfLines={1}>
              {displayINR(monthly.expenses)}
            </Text>
          </View>
          <View style={{ flex: 1, paddingLeft: 8 }}>
            <View style={styles.dotLabel}>
              <View style={[styles.dot, { backgroundColor: Colors.gold }]} />
              <Text style={[styles.stripLabel, { color: '#FEF3C7' }]}>Gullak</Text>
            </View>
            <Text style={styles.stripVal} numberOfLines={1}>
              {displayINR(gullak.totalSaved)}
            </Text>
          </View>
        </View>

        {/* Monthly budget progress */}
        {budget > 0 && (
          <TouchableOpacity
            onPress={onOpenProfile}
            activeOpacity={0.8}
            style={styles.budgetBox}
            accessibilityRole="button"
            accessibilityLabel={`Monthly budget, ${budgetPct} percent used. Edit budget`}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.budgetText}>Monthly budget · {budgetPct}% used</Text>
              <Text style={styles.budgetText}>
                {budgetLeft >= 0
                  ? `${displayINR(budgetLeft)} left`
                  : `${displayINR(-budgetLeft)} over`}
              </Text>
            </View>
            <PillProgressBar
              percent={budgetPct}
              color={budgetPct >= 100 ? '#FDA4AF' : budgetPct >= 80 ? Colors.gold : '#6EE7B7'}
              trackColor="rgba(255,255,255,0.22)"
              height={6}
            />
          </TouchableOpacity>
        )}

        {/* Linked Accounts Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {state.accounts.map((acc) => {
              const bal = computeAccountBalance(acc, state.transactions);
              return (
                <TouchableOpacity key={acc.id} onPress={onOpenAccounts} style={styles.accPill}>
                  <Text style={styles.accPillName}>
                    {acc.name.replace(/\s+(Salary|Daily UPI|Reserve|Wallet)$/i, '')}
                  </Text>
                  <Text style={styles.accPillBal}>{displayINR(bal)}</Text>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity onPress={onOpenAccounts} style={styles.managePill}>
              <Ionicons name="add" size={12} color="#FFFFFF" />
              <Text style={styles.accPillBal}>Manage</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </LinearGradient>

      <View style={styles.body}>
        {/* 5 Quick Actions */}
        <View style={styles.quickRow}>
          {quickActions.map((qa) => (
            <TouchableOpacity key={qa.label} onPress={qa.onPress} style={styles.quickItem} activeOpacity={0.8}>
              <View style={[styles.quickIcon, { backgroundColor: qa.bg, borderColor: qa.border }]}>
                <Ionicons name={qa.icon} size={22} color={qa.fg} />
              </View>
              <Text style={styles.quickLabel}>{qa.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Contextual Insight Card */}
        <View
          style={[
            styles.insightCard,
            { backgroundColor: activeInsight.bg, borderColor: activeInsight.border },
          ]}
        >
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Ionicons name={activeInsight.icon} size={13} color={activeInsight.accent} />
              <Text style={[styles.insightTag, { color: activeInsight.accent }]}>
                {activeInsight.tag}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setInsightIndex((i) => i + 1)}>
              <Text style={[styles.nextLink, { color: activeInsight.textCol }]}>Next ›</Text>
            </TouchableOpacity>
          </View>
          <Text style={[styles.insightText, { color: activeInsight.textCol }]}>
            {activeInsight.text}
          </Text>
          <View style={styles.rowBetween}>
            <TouchableOpacity onPress={() => onNavigate(activeInsight.tab)}>
              <Text style={[styles.insightCta, { color: activeInsight.accent }]}>
                {activeInsight.cta}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onOpenCoach}>
              <Text style={[styles.insightCta, { color: Colors.terracotta }]}>
                Ask Gullak AI Coach ›
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Digital Gullak Preview */}
        <LinearGradient
          colors={['#FFF7ED', '#FFEDD5', '#FFFFFF']}
          style={[styles.gullakCard, Shadows.card]}
        >
          <View style={styles.rowBetween}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.gullakEyebrow}>DIGITAL GULLAK</Text>
              <Text style={styles.gullakTitle} numberOfLines={1}>
                {gTitle}
              </Text>
            </View>
            <TouchableOpacity onPress={handleDrop500} style={styles.dropBtn} activeOpacity={0.85}>
              <Ionicons name="add" size={14} color="#FFFFFF" />
              <Text style={styles.dropBtnText}>Drop ₹500</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.gullakMid}>
            <View style={styles.potWrap}>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.coinFloating,
                  { opacity: coinOpacity, transform: [{ translateY: coinTranslateY }] },
                ]}
              >
                <GoldCoinIcon size={26} />
              </Animated.View>
              <Image
                source={require('../../assets/gullak-hero.jpg')}
                style={styles.potImage}
                resizeMode="contain"
              />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={styles.mutedSmall}>Total Saved</Text>
              <Text style={styles.gullakAmt}>{displayINR(gSaved)}</Text>
              <Text style={styles.mutedSmall}>of {displayINR(gTarget)} target</Text>
              <PillProgressBar percent={gPct} color={Colors.terracotta} trackColor="#FED7AA" height={10} />
              <View style={styles.rowBetween}>
                <Text style={styles.mutedSmall}>
                  Left: <Text style={{ fontWeight: '700', color: Colors.inkSlate }}>{displayINR(gRem)}</Text>
                </Text>
                <Text style={{ fontSize: 11, fontWeight: '800', color: Colors.terracotta }}>
                  {gPct}% filled
                </Text>
              </View>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.goalPillScroll}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity
                onPress={() => setSelectedGoalId('all')}
                style={[styles.goalPill, selectedGoalId === 'all' && styles.goalPillDark]}
              >
                <Text
                  style={[
                    styles.goalPillText,
                    selectedGoalId === 'all' && { color: '#FFFFFF' },
                  ]}
                >
                  All Goals
                </Text>
              </TouchableOpacity>
              {state.goals.map((g) => {
                const pct =
                  g.targetAmount > 0
                    ? Math.min(100, Math.round((computeGoalSaved(g) / g.targetAmount) * 100))
                    : 0;
                const active = selectedGoalId === g.id;
                return (
                  <TouchableOpacity
                    key={g.id}
                    onPress={() => setSelectedGoalId(g.id)}
                    style={[styles.goalPill, active && { backgroundColor: Colors.terracotta, borderColor: Colors.terracotta }]}
                  >
                    <Text style={[styles.goalPillText, active && { color: '#FFFFFF' }]}>
                      {g.name} · {pct}%
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </LinearGradient>

        {/* Spending Overview Donut Card */}
        <View style={[styles.card, Shadows.card]}>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.cardTitle}>Spending Overview</Text>
              <Text style={styles.cardBigNum}>{displayINR(periodTotal)}</Text>
            </View>
            <View style={styles.periodWrap}>
              {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                <TouchableOpacity
                  key={p}
                  onPress={() => setPeriod(p)}
                  style={[styles.periodBtn, period === p && styles.periodBtnActive]}
                >
                  <Text style={[styles.periodText, period === p && styles.periodTextActive]}>
                    {p === 'daily' ? 'Day' : p === 'weekly' ? 'Week' : 'Month'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {periodCats.length > 0 ? (
            <>
              <View style={{ alignItems: 'center', marginVertical: 14 }}>
                <DonutChart
                  data={periodCats}
                  centerLabel={period}
                  centerValue={displayINR(periodTotal)}
                />
              </View>
              <View style={styles.legendGrid}>
                {periodCats.slice(0, 6).map((cat, idx) => (
                  <View key={cat.category} style={styles.legendItem}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                      <View
                        style={[
                          styles.legendDot,
                          { backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] },
                        ]}
                      />
                      <Text style={styles.legendName} numberOfLines={1}>
                        {cat.category}
                      </Text>
                    </View>
                    <Text style={styles.legendVal}>
                      {displayINR(cat.amount)}{' '}
                      <Text style={styles.legendPct}>{cat.share}%</Text>
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : (
            <Text style={styles.emptyText}>No expenses logged for this period yet.</Text>
          )}
        </View>

        {/* App-wise Spending */}
        <View style={[styles.card, Shadows.card]}>
          <View style={[styles.rowBetween, { marginBottom: 12 }]}>
            <View>
              <Text style={styles.cardTitle}>App-wise Spending</Text>
              <Text style={styles.mutedSmall}>Most frequent merchants this month</Text>
            </View>
            <TouchableOpacity onPress={() => onNavigate('leaks')}>
              <Text style={styles.seeLink}>See Leaks →</Text>
            </TouchableOpacity>
          </View>
          {merchants.length > 0 ? (
            <View style={styles.merchantGrid}>
              {merchants.map((m) => (
                <TouchableOpacity
                  key={m.merchant}
                  onPress={() => onInspectMerchant(m.merchant)}
                  style={styles.merchantTile}
                  activeOpacity={0.8}
                >
                  <MerchantBadge name={m.merchant} category={m.category} size="sm" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.merchantName} numberOfLines={1}>
                      {m.merchant.replace(/\s*\(.*\)/, '')}
                    </Text>
                    <Text style={styles.merchantAmt}>{displayINR(m.amount)}</Text>
                    <Text style={styles.merchantCnt}>
                      {m.count} {m.count === 1 ? 'txn' : 'txns'}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <Text style={styles.emptyText}>No merchant activity yet.</Text>
          )}
        </View>

        {/* Recent Transactions */}
        <View style={[styles.card, Shadows.card]}>
          <View style={[styles.rowBetween, { marginBottom: 10 }]}>
            <Text style={styles.cardTitle}>Recent Transactions</Text>
            <View style={styles.filterMini}>
              {(['all', 'expense', 'income'] as const).map((f) => (
                <TouchableOpacity
                  key={f}
                  onPress={() => setTxFilter(f)}
                  style={[styles.filterMiniBtn, txFilter === f && styles.periodBtnActive]}
                >
                  <Text
                    style={[
                      styles.filterMiniText,
                      txFilter === f && { color: Colors.inkSlate, fontWeight: '700' },
                    ]}
                  >
                    {f}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={15} color={Colors.mutedLight} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search merchant, category, or bank…"
              placeholderTextColor={Colors.mutedLight}
              value={txSearch}
              onChangeText={setTxSearch}
            />
          </View>

          {recentTx.length > 0 ? (
            <View>
              {recentTx.map((t, idx) => {
                const acc = accountMap.get(t.accountId);
                const isIncome = t.type === 'income';
                const isTransfer = t.type === 'transfer';
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => onEditTransaction(t)}
                    style={[
                      styles.txRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: Colors.borderLight },
                    ]}
                  >
                    <View
                      style={[
                        styles.txIcon,
                        {
                          backgroundColor: isIncome
                            ? Colors.emeraldSoft
                            : isTransfer
                            ? Colors.skySoft
                            : Colors.roseSoft,
                        },
                      ]}
                    >
                      <Ionicons
                        name={isIncome ? 'arrow-down' : isTransfer ? 'swap-horizontal' : 'arrow-up'}
                        size={16}
                        color={isIncome ? Colors.emerald : isTransfer ? Colors.sky : Colors.rose}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.txMerchant} numberOfLines={1}>
                        {t.merchant}
                      </Text>
                      <Text style={styles.txMeta} numberOfLines={1}>
                        {t.category} · {t.paymentMethod ?? 'UPI'} · {formatShortDate(t.date)}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text
                        style={[
                          styles.txAmt,
                          {
                            color: isIncome
                              ? Colors.emerald
                              : isTransfer
                              ? Colors.sky
                              : Colors.inkSlate,
                          },
                        ]}
                      >
                        {isIncome ? '+' : isTransfer ? '' : '-'}
                        {displayINR(t.amount)}
                      </Text>
                      <View style={styles.txAccBadge}>
                        <Text style={styles.txAccText}>{acc?.name.split(' ')[0] ?? 'Bank'}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <Text style={styles.emptyText}>No matching transactions found.</Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.canvas },
  hero: { paddingHorizontal: 16, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  avatarBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  greeting: { fontSize: 10.5, color: Colors.peachText, fontWeight: '500' },
  brandName: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(252,211,77,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(252,211,77,0.35)',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  streakText: { fontSize: 9.5, fontWeight: '700', color: '#FEF3C7' },
  heroIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.gold,
    borderWidth: 1.5,
    borderColor: Colors.terracottaDark,
  },
  balanceRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 16 },
  balanceLabel: { fontSize: 10.5, letterSpacing: 0.8, color: Colors.peachText, fontWeight: '700', marginBottom: 4 },
  balanceValue: { fontSize: 31, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.8 },
  ratePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  rateText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  rateSub: { fontSize: 9.5, color: Colors.peachText, marginTop: 4 },
  overviewStrip: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
  },
  stripMid: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 8 },
  dotLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  stripLabel: { fontSize: 10, fontWeight: '600' },
  stripVal: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF', marginTop: 3 },
  accPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(92,31,14,0.48)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  managePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  accPillName: { fontSize: 10.5, fontWeight: '600', color: Colors.peachText },
  accPillBal: { fontSize: 10.5, fontWeight: '700', color: '#FFFFFF' },
  body: { padding: 16, gap: 14 },
  quickRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  quickItem: { flex: 1, alignItems: 'center', gap: 6 },
  quickIcon: { width: 48, height: 48, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { fontSize: 10, fontWeight: '700', color: '#334155', textAlign: 'center', lineHeight: 13 },
  insightCard: { borderWidth: 1, borderRadius: 18, padding: 14, gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  insightTag: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  nextLink: { fontSize: 11, fontWeight: '700', opacity: 0.75 },
  insightText: { fontSize: 12.5, lineHeight: 18, fontWeight: '500' },
  insightCta: { fontSize: 11.5, fontWeight: '800', marginTop: 2 },
  gullakCard: { borderRadius: 24, borderWidth: 1, borderColor: Colors.terracottaBorder, padding: 16 },
  gullakEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6, color: Colors.terracotta },
  gullakTitle: { fontSize: 15.5, fontWeight: '800', color: Colors.inkSlate, marginTop: 1 },
  dropBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.terracotta,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  dropBtnText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  gullakMid: { flexDirection: 'row', alignItems: 'center', gap: 14, marginVertical: 10 },
  potWrap: { width: 88, height: 88, alignItems: 'center', justifyContent: 'center' },
  potImage: { width: 86, height: 86, borderRadius: 16 },
  coinFloating: { position: 'absolute', top: 0, zIndex: 5 },
  gullakAmt: { fontSize: 22, fontWeight: '800', color: Colors.inkSlate },
  mutedSmall: { fontSize: 10.5, color: '#64748B' },
  goalPillScroll: { borderTopWidth: 1, borderTopColor: 'rgba(254,215,170,0.7)', paddingTop: 10, marginTop: 4 },
  goalPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.terracottaBorder,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  goalPillDark: { backgroundColor: Colors.inkSlate, borderColor: Colors.inkSlate },
  goalPillText: { fontSize: 10.5, fontWeight: '700', color: '#334155' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 24, borderWidth: 1, borderColor: Colors.borderSlate, padding: 16 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: Colors.inkSlate },
  cardBigNum: { fontSize: 18, fontWeight: '800', color: Colors.inkSlate, marginTop: 2 },
  periodWrap: { flexDirection: 'row', backgroundColor: Colors.borderLight, padding: 2, borderRadius: 10, borderWidth: 1, borderColor: Colors.borderSlate },
  periodBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  periodBtnActive: { backgroundColor: '#FFFFFF' },
  periodText: { fontSize: 10.5, fontWeight: '600', color: '#64748B' },
  periodTextActive: { color: Colors.terracottaDark, fontWeight: '700' },
  legendGrid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: Colors.borderLight, paddingTop: 10, gap: 8 },
  legendItem: { width: '48%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendName: { fontSize: 11, color: Colors.inkSecondary, flex: 1 },
  legendVal: { fontSize: 11, fontWeight: '700', color: Colors.inkSlate },
  legendPct: { fontSize: 9.5, color: Colors.mutedLight, fontWeight: '500' },
  seeLink: { fontSize: 11.5, fontWeight: '800', color: Colors.terracottaDark },
  merchantGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  merchantTile: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 16,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  merchantName: { fontSize: 12, fontWeight: '700', color: Colors.inkSlate },
  merchantAmt: { fontSize: 12.5, fontWeight: '800', color: Colors.inkSlate },
  merchantCnt: { fontSize: 10, color: '#64748B' },
  filterMini: { flexDirection: 'row', backgroundColor: Colors.borderLight, padding: 2, borderRadius: 8 },
  filterMiniBtn: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  filterMiniText: { fontSize: 10, fontWeight: '600', color: '#64748B', textTransform: 'capitalize' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.borderSlate,
    borderRadius: 12,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  searchInput: { flex: 1, paddingVertical: 8, fontSize: 12.5, color: Colors.inkSlate },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  txIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  txMerchant: { fontSize: 12.5, fontWeight: '700', color: Colors.inkSlate },
  txMeta: { fontSize: 10.5, color: '#64748B', marginTop: 1 },
  txAmt: { fontSize: 13, fontWeight: '800' },
  txAccBadge: { backgroundColor: Colors.borderLight, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1, marginTop: 2 },
  txAccText: { fontSize: 9, fontWeight: '700', color: '#64748B' },
  budgetBox: { gap: 6, marginBottom: 12 },
  budgetText: { fontSize: 10.5, fontWeight: '700', color: Colors.peachText },
  emptyText: { textAlign: 'center', color: '#64748B', fontSize: 12.5, paddingVertical: 20 },
});
