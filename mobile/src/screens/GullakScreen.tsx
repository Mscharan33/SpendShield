import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PressableScale as TouchableOpacity } from '../components/motion';
import { Ionicons } from '@expo/vector-icons';
import { AppState, GoalContribution, GoalStatus, SavingsChallenge, SavingsGoal } from '../types';
import { ChallengeCard, ChallengeModal } from './ChallengeScreen';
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
import { Colors, Shadows } from '../theme';
import { GoldCoinIcon, GullakArt } from '../components/BrandIcons';
import {
  AreaSparkline,
  EmptyState,
  FormError,
  InlineChip,
  PillProgressBar,
  SheetModal,
  formStyles,
  ScreenHeader,
} from '../components/ui';
import { FadeInUp, animateNext } from '../components/motion';
import { confirmAction, confirmDestructive } from '../lib/confirm';
import { isValidISODate, parseAmount } from '../lib/validate';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface GullakScreenProps {
  state: AppState;
  onAddGoal: (goal: SavingsGoal) => void;
  onUpdateGoal: (goal: SavingsGoal) => void;
  onDeleteGoal: (goalId: string) => void;
  onAddContribution: (goalId: string, contribution: GoalContribution) => boolean;
  onChallengeChange: (next: SavingsChallenge | undefined) => void;
  onToast: (message: string) => void;
}

const GOAL_CATEGORIES: SavingsGoal['category'][] = ['Travel', 'Gadget', 'Gift', 'Safety', 'Education', 'Home', 'Custom'];

function getGoalIcon(cat: SavingsGoal['category']): IconName {
  if (cat === 'Travel') return 'airplane-outline';
  if (cat === 'Gadget') return 'phone-portrait-outline';
  if (cat === 'Gift') return 'heart-outline';
  if (cat === 'Safety') return 'shield-outline';
  if (cat === 'Education') return 'school-outline';
  if (cat === 'Home') return 'home-outline';
  return 'disc-outline';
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
  const [goalSheetOpen, setGoalSheetOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [depositGoal, setDepositGoal] = useState<SavingsGoal | null>(null);
  const [historyGoal, setHistoryGoal] = useState<SavingsGoal | null>(null);
  const coinAnim = useRef(new Animated.Value(0)).current;

  const [gName, setGName] = useState('');
  const [gCat, setGCat] = useState<SavingsGoal['category']>('Travel');
  const [gTarget, setGTarget] = useState('');
  const [gMonthly, setGMonthly] = useState('');
  const [gDeadline, setGDeadline] = useState(addDaysISO(todayISO(), 90));
  const [gNotes, setGNotes] = useState('');

  const [depAmount, setDepAmount] = useState('500');
  const [depDate, setDepDate] = useState(todayISO());
  const [depNote, setDepNote] = useState('');
  const [formError, setFormError] = useState('');

  const today = todayISO();
  const summary = useMemo(() => computeGullakSummary(state.goals, currentMonthKey()), [state.goals]);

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
    setFormError('');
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
    setFormError('');
    setEditingGoal(goal);
    setGName(goal.name);
    setGCat(goal.category);
    setGTarget(String(goal.targetAmount));
    setGMonthly(String(goal.monthlyTarget));
    setGDeadline(goal.deadline);
    setGNotes(goal.notes ?? '');
    setGoalSheetOpen(true);
  }

  function handleSaveGoal(confirmed = false) {
    const target = parseAmount(gTarget);
    const monthly = parseAmount(gMonthly) ?? 0;
    const deadline = gDeadline.trim();
    if (!gName.trim()) return setFormError('Give the goal a name.');
    if (target === null) return setFormError('Enter a target of at least ₹1.');
    if (!isValidISODate(deadline)) return setFormError('Enter the deadline as YYYY-MM-DD.');
    if (editingGoal && !confirmed) {
      confirmAction(
        'Save changes?',
        `Update "${editingGoal.name}" with the new details.`,
        'Save',
        () => handleSaveGoal(true)
      );
      return;
    }
    if (editingGoal) {
      onUpdateGoal({
        ...editingGoal,
        name: gName.trim(),
        category: gCat,
        targetAmount: target,
        monthlyTarget: monthly,
        deadline,
        // Only a changed target can reopen or complete a goal; renaming it must not.
        status:
          target === editingGoal.targetAmount
            ? editingGoal.status
            : computeGoalSaved(editingGoal) >= target
              ? 'completed'
              : editingGoal.status === 'completed'
                ? 'active'
                : editingGoal.status,
        notes: gNotes.trim() || undefined,
      });
      onToast(`Updated "${gName.trim()}"`);
    } else {
      onAddGoal({
        id: generateId('goal'),
        name: gName.trim(),
        category: gCat,
        targetAmount: target,
        monthlyTarget: monthly,
        deadline,
        status: 'active',
        createdAt: today,
        notes: gNotes.trim() || undefined,
        contributions: [],
      });
      onToast(`Created Gullak goal "${gName.trim()}"`);
    }
    setGoalSheetOpen(false);
  }

  function handleDeposit(confirmed = false) {
    if (!depositGoal) return;
    const amt = parseAmount(depAmount);
    if (amt === null) return setFormError('Enter an amount of at least ₹1.');
    if (!confirmed) {
      confirmAction(
        'Add to Gullak?',
        `Add ${formatINR(amt)} to "${depositGoal.name}".`,
        'Add money',
        () => handleDeposit(true)
      );
      return;
    }
    const completed = onAddContribution(depositGoal.id, {
      id: generateId('gc'),
      amount: amt,
      date: depDate,
      note: depNote.trim() || 'Manual Gullak drop',
    });
    const name = depositGoal.name;
    setDepositGoal(null);
    setDepNote('');
    setDepAmount('500');
    coinAnim.setValue(0);
    Animated.timing(coinAnim, { toValue: 1, duration: 700, useNativeDriver: true }).start();
    onToast(completed ? `${name} goal reached! 🎉` : `Dropped ${formatINR(amt)} into ${name}`);
  }

  const chartWidth = Math.min(360, Dimensions.get('window').width - 68);
  const coinY = coinAnim.interpolate({ inputRange: [0, 0.7, 1], outputRange: [-30, 14, 24] });
  const coinOpacity = coinAnim.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] });

  return (
    <View style={{ flex: 1 }}>
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 112 }} showsVerticalScrollIndicator={false}>
      <ScreenHeader
        title="Gullak"
        subtitle={`${summary.activeCount} active goals`}
        actionLabel="New goal"
        onAction={openNewGoal}
      />
      <View style={styles.totalCard}>
        <View style={styles.potBox}>
          <Animated.View
            pointerEvents="none"
            style={{ position: 'absolute', top: 0, zIndex: 5, opacity: coinOpacity, transform: [{ translateY: coinY }] }}
          >
            <GoldCoinIcon size={24} />
          </Animated.View>
          <GullakArt size={74} coin={false} />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.mutedSmall}>Total saved</Text>
          <Text style={styles.totalValue}>{formatINR(summary.totalSaved)}</Text>
          <PillProgressBar percent={summary.progressPct} height={5} />
          <Text style={styles.mutedSmall}>
            {summary.progressPct}% of target · {formatINR(summary.remaining)} to go
          </Text>
        </View>
      </View>

      <View style={styles.body}>
        <ChallengeCard challenge={state.challenge} onOpen={() => setChallengeOpen(true)} />

        {/* Growth Sparkline */}
        <View style={[styles.card, Shadows.card]}>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.mutedSmall}>Savings growth</Text>
              <Text style={{ fontSize: 21, fontWeight: '700', color: Colors.sage, marginTop: 2 }}>
                +{formatINR(summary.monthlyContributions)}{' '}
                <Text style={{ fontSize: 11.5, fontWeight: '500', color: '#667085' }}>this month</Text>
              </Text>
            </View>
            <View style={styles.activeBadge}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: Colors.sage }}>{summary.activeCount} active</Text>
            </View>
          </View>
          <View style={{ alignItems: 'center', marginTop: 8 }}>
            <AreaSparkline data={growthData} width={chartWidth} height={128} />
          </View>
        </View>

        {/* Filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['all', 'active', 'paused', 'completed'] as const).map((status) => (
              <TouchableOpacity
                key={status}
                onPress={() => {
                  animateNext();
                  setFilter(status);
                }}
                style={[styles.filterPill, filter === status && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, filter === status && { color: '#FFFFFF' }]}>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {/* Goal Cards */}
        {visibleGoals.length === 0 && (
          <EmptyState
            icon="disc-outline"
            title={filter === 'all' ? 'No Gullak yet' : `No ${filter} goals`}
            body={
              filter === 'all'
                ? 'Create a goal and drop money into it whenever you skip a small spend.'
                : 'Goals with this status will show up here.'
            }
            actionLabel="New goal"
            onAction={openNewGoal}
          />
        )}
        {visibleGoals.map((goal, goalIndex) => {
          const saved = computeGoalSaved(goal);
          const pct = percent(saved, goal.targetAmount);
          const rem = Math.max(0, goal.targetAmount - saved);
          const daysLeft = Math.max(0, daysBetween(today, goal.deadline));
          return (
            <FadeInUp key={goal.id} delay={Math.min(goalIndex, 6) * 70} style={[styles.card, Shadows.card, goal.status === 'paused' && { opacity: 0.72 }]}>
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                  <View
                    style={[
                      styles.goalIcon,
                      {
                        backgroundColor:
                          goal.status === 'completed' ? Colors.sageSoft : goal.status === 'paused' ? Colors.surfacePill : '#E4EAFE',
                      },
                    ]}
                  >
                    <Ionicons
                      name={getGoalIcon(goal.category)}
                      size={18}
                      color={goal.status === 'completed' ? Colors.sage : goal.status === 'paused' ? '#667085' : '#1E3FB8'}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.goalTitle} numberOfLines={1}>{goal.name}</Text>
                    <Text style={styles.mutedSmall}>Target {formatShortDate(goal.deadline)}</Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: goal.status === 'completed' ? Colors.sageLight : goal.status === 'paused' ? '#E3E8EF' : Colors.ink },
                  ]}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '700', color: goal.status === 'paused' ? '#475467' : '#FFFFFF' }}>
                    {goal.status === 'completed' ? 'Completed' : goal.status === 'paused' ? 'Paused' : `${daysLeft}d · ${pct}%`}
                  </Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <View style={[styles.statBox, goal.status === 'completed' ? { backgroundColor: Colors.sageSoft, borderColor: 'transparent' } : { backgroundColor: Colors.surfaceMuted, borderColor: 'transparent' }]}>
                  <Text style={styles.mutedSmall}>{rem > 0 ? 'Left to reach' : 'Target met'}</Text>
                  <Text style={styles.statNum}>{formatINR(rem > 0 ? rem : saved)}</Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: Colors.surfaceWarm, borderColor: 'transparent' }]}>
                  <Text style={styles.mutedSmall}>Saved / goal</Text>
                  <Text style={styles.statNum}>
                    {formatINR(saved)}{' '}
                    <Text style={{ fontSize: 10, color: '#667085', fontWeight: '500' }}>of {formatCompactINR(goal.targetAmount)}</Text>
                  </Text>
                </View>
              </View>

              <View style={{ marginVertical: 12 }}>
                <PillProgressBar
                  percent={pct}
                  color={goal.status === 'completed' ? Colors.sageLight : goal.status === 'paused' ? '#A59A8F' : '#2F5BEA'}
                  height={11}
                />
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {goal.status !== 'completed' && (
                  <InlineChip
                    tone="solid"
                    icon="add"
                    label="Add money"
                    style={{ flex: 1 }}
                    onPress={() => {
                      setFormError('');
                      setDepositGoal(goal);
                      setDepAmount(String(Math.min(Math.max(500, Math.round(rem / 4)), 2000)));
                      setDepDate(today);
                      setDepNote('');
                    }}
                  />
                )}
                <InlineChip tone="neutral" label={`History (${goal.contributions.length})`} onPress={() => setHistoryGoal(goal)} />
                <TouchableOpacity
                  onPress={() => openEditGoal(goal)}
                  style={styles.iconCircle}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${goal.name}`}
                >
                  <Ionicons name="pencil-outline" size={14} color="#475467" />
                </TouchableOpacity>
                {goal.status !== 'completed' && (
                  <TouchableOpacity
                    onPress={() => {
                      const next: GoalStatus = goal.status === 'paused' ? 'active' : 'paused';
                      confirmAction(
                        next === 'paused' ? 'Pause this goal?' : 'Resume this goal?',
                        next === 'paused'
                          ? `"${goal.name}" stops showing as active and Add ₹500 skips it. Your savings stay safe and you can resume any time.`
                          : `"${goal.name}" becomes active again.`,
                        next === 'paused' ? 'Pause' : 'Resume',
                        () => {
                          onUpdateGoal({ ...goal, status: next });
                          onToast(next === 'paused' ? `Paused "${goal.name}"` : `Resumed "${goal.name}"`);
                        }
                      );
                    }}
                    style={styles.iconCircle}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={goal.status === 'paused' ? 'Resume goal' : 'Pause goal'}
                  >
                    <Ionicons
                      name={goal.status === 'paused' ? 'play-outline' : 'pause-outline'}
                      size={14}
                      color="#475467"
                    />
                  </TouchableOpacity>
                )}
              </View>
            </FadeInUp>
          );
        })}
      </View>

      {/* Create/Edit Goal */}
      <SheetModal open={goalSheetOpen} onClose={() => setGoalSheetOpen(false)} title={editingGoal ? 'Edit savings goal' : 'Create a Gullak goal'}>
        <View>
          <Text style={formStyles.label}>Goal name</Text>
          <TextInput style={formStyles.input} placeholder="e.g., Goa Trip, Laptop" value={gName} onChangeText={setGName} />
        </View>
        <View>
          <Text style={formStyles.label}>Category</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {GOAL_CATEGORIES.map((c) => (
              <TouchableOpacity key={c} onPress={() => setGCat(c)} style={[styles.filterPill, gCat === c && styles.filterPillActive]}>
                <Text style={[styles.filterText, gCat === c && { color: '#FFFFFF' }]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={formStyles.label}>Target (₹)</Text>
            <TextInput style={formStyles.input} keyboardType="numeric" value={gTarget} onChangeText={setGTarget} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={formStyles.label}>Monthly target (₹)</Text>
            <TextInput style={formStyles.input} keyboardType="numeric" value={gMonthly} onChangeText={setGMonthly} />
          </View>
        </View>
        <View>
          <Text style={formStyles.label}>Deadline (YYYY-MM-DD)</Text>
          <TextInput style={formStyles.input} value={gDeadline} onChangeText={setGDeadline} />
        </View>
        <FormError message={formError} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {editingGoal && (
            <TouchableOpacity
              onPress={() =>
                confirmDestructive(
                  'Delete goal?',
                  `"${editingGoal.name}" and its contribution history will be removed.`,
                  'Delete',
                  () => {
                    onDeleteGoal(editingGoal.id);
                    setGoalSheetOpen(false);
                    onToast(`Deleted "${editingGoal.name}"`);
                  }
                )
              }
              style={styles.deleteBtn}
              accessibilityRole="button"
              accessibilityLabel="Delete goal"
            >
              <Ionicons name="trash-outline" size={18} color={Colors.roseDark} />
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => handleSaveGoal()} style={[formStyles.primaryBtn, { flex: 1 }]}>
            <Text style={formStyles.primaryBtnText}>{editingGoal ? 'Save changes' : 'Create goal'}</Text>
          </TouchableOpacity>
        </View>
      </SheetModal>

      {/* Deposit */}
      <SheetModal open={Boolean(depositGoal)} onClose={() => setDepositGoal(null)} title={`Drop into ${depositGoal?.name ?? ''}`}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[200, 500, 1000, 2500].map((amt) => (
            <TouchableOpacity
              key={amt}
              onPress={() => setDepAmount(String(amt))}
              style={[styles.amtPill, depAmount === String(amt) && { backgroundColor: '#0F172A' }]}
            >
              <Text style={[styles.filterText, depAmount === String(amt) && { color: '#FFFFFF' }]}>+₹{amt}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View>
          <Text style={formStyles.label}>Amount (₹)</Text>
          <TextInput style={formStyles.input} keyboardType="numeric" value={depAmount} onChangeText={setDepAmount} />
        </View>
        <View>
          <Text style={formStyles.label}>Note (optional)</Text>
          <TextInput style={formStyles.input} placeholder="e.g., Skipped Zomato tonight" value={depNote} onChangeText={setDepNote} />
        </View>
        <FormError message={formError} />
        <TouchableOpacity onPress={() => handleDeposit()} style={formStyles.primaryBtn}>
          <Text style={formStyles.primaryBtnText}>Drop coin into Gullak</Text>
        </TouchableOpacity>
      </SheetModal>

      {/* History */}
      <SheetModal
        open={Boolean(historyGoal)}
        onClose={() => setHistoryGoal(null)}
        title={historyGoal?.name ?? 'History'}
        subtitle={historyGoal ? `${formatINR(computeGoalSaved(historyGoal))} saved of ${formatINR(historyGoal.targetAmount)}` : ''}
      >
        {historyGoal?.contributions.length ? (
          historyGoal.contributions.map((c) => (
            <View key={c.id} style={styles.histRow}>
              <View>
                <Text style={styles.goalTitle}>{c.note || 'Gullak drop'}</Text>
                <Text style={styles.mutedSmall}>{formatShortDate(c.date)}</Text>
              </View>
              <Text style={{ fontSize: 14, fontWeight: '700', color: Colors.sage }}>+{formatINR(c.amount)}</Text>
            </View>
          ))
        ) : (
          <Text style={{ textAlign: 'center', color: Colors.muted, paddingVertical: 16 }}>No contributions yet.</Text>
        )}
        {historyGoal && historyGoal.status !== 'completed' && (
          <TouchableOpacity
            onPress={() => {
              onUpdateGoal({ ...historyGoal, status: 'completed' });
              onToast(`Marked "${historyGoal.name}" completed!`);
              setHistoryGoal(null);
            }}
            style={formStyles.secondaryBtn}
          >
            <Ionicons name="checkmark-circle-outline" size={16} color={Colors.sage} />
            <Text style={formStyles.secondaryBtnText}>Mark goal as completed</Text>
          </TouchableOpacity>
        )}
      </SheetModal>
    </ScrollView>
      <ChallengeModal
        open={challengeOpen}
        onClose={() => setChallengeOpen(false)}
        challenge={state.challenge}
        onChange={onChallengeChange}
        onToast={onToast}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  totalCard: { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 16, marginTop: 12, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: Colors.border, padding: 16 },
  totalValue: { fontSize: 24, fontWeight: '700', color: Colors.ink },
  screen: { flex: 1, backgroundColor: Colors.canvas },
  hero: { paddingHorizontal: 16, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontSize: 10.5, fontWeight: '700', color: '#D5DEFB' },
  heroTitle: { fontSize: 23, fontWeight: '700', color: '#FFFFFF', marginTop: 2 },
  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  newBtnText: { fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' },
  heroPotCard: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', borderRadius: 14, padding: 14 },
  potBox: { width: 76, height: 76, borderRadius: 16, backgroundColor: Colors.cream, alignItems: 'center', justifyContent: 'center' },
  potImg: { width: 70, height: 70, borderRadius: 14 },
  body: { padding: 16, gap: 14 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E3E8EF', padding: 16 },
  activeBadge: { backgroundColor: Colors.sageSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  filterPill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: Colors.borderLight },
  filterPillActive: { backgroundColor: Colors.ink },
  filterText: { fontSize: 12, fontWeight: '700', color: '#475467' },
  goalIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  goalTitle: { fontSize: 14.5, fontWeight: '700', color: '#0F172A' },
  mutedSmall: { fontSize: 11, color: '#667085' },
  statusPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  statBox: { flex: 1, borderRadius: 13, borderWidth: 1.5, backgroundColor: '#F8FAFC', paddingHorizontal: 12, paddingVertical: 9 },
  statNum: { fontSize: 15.5, fontWeight: '700', color: '#0F172A', marginTop: 2 },
  iconCircle: { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.surfacePill, alignItems: 'center', justifyContent: 'center' },
  amtPill: { flex: 1, paddingVertical: 9, borderRadius: 999, backgroundColor: Colors.surfacePill, alignItems: 'center' },
  deleteBtn: { width: 48, borderRadius: 16, backgroundColor: '#FCECE9', borderWidth: 1, borderColor: '#E8C8C3', alignItems: 'center', justifyContent: 'center' },
  histRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEF2F6' },
});
