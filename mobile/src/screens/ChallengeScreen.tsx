import React, { useContext, useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale as TouchableOpacity, FadeInUp } from '../components/motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
import { formatINR, generateId, percent, todayISO } from '../lib/format';
import { confirmAction, confirmDestructive } from '../lib/confirm';
import { haptics } from '../lib/haptics';
import { isValidISODate, parseAmount } from '../lib/validate';
import { Colors, Shadows } from '../theme';
import { GullakArt } from '../components/BrandIcons';
import {
  AreaSparkline,
  FormError,
  InlineChip,
  PillProgressBar,
  SheetModal,
  ToastContext,
  formStyles,
} from '../components/ui';

const GREEN = Colors.sage;
const GREEN_SOFT = Colors.sageSoft;
const PREFUND = '#4A72F0';

function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${monthLabel(iso.slice(0, 7))} ${y}`;
}

function pctLabel(deposited: number, target: number): string {
  if (deposited <= 0) return '0%';
  const p = (deposited / target) * 100;
  return p < 1 ? `${p.toFixed(1)}%` : `${Math.round(p)}%`;
}

function quickAmounts(required: number, plan: number, room: number): number[] {
  const set = new Set<number>([required, plan, 200, 500].filter((n) => n >= 1 && n <= room));
  return [...set].sort((a, b) => a - b).slice(0, 4);
}

function statusLabel(r: DayRow): string {
  if (r.status === 'completed') return 'Completed';
  if (r.status === 'prefunded') return 'Pre-funded';
  return 'Pending';
}

// ---------- card shown inside Gullak ----------

export function ChallengeCard({
  challenge,
  onOpen,
}: {
  challenge?: SavingsChallenge;
  onOpen: () => void;
}) {
  const schedule = useMemo(() => (challenge ? buildSchedule(challenge, todayISO()) : null), [challenge]);
  const pct = schedule ? percent(schedule.deposited, CHALLENGE_TARGET) : 0;
  return (
    <TouchableOpacity
      onPress={onOpen}
      style={[styles.card, Shadows.card, { borderColor: '#CFE5D9' }]}
      accessibilityRole="button"
      accessibilityLabel="Open the 365-Day Smart Savings Challenge"
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={styles.cardArt}>
          <GullakArt size={54} coin={false} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>365-Day Smart Savings Challenge</Text>
          {schedule && challenge ? (
            <Text style={styles.muted}>
              {challenge.status === 'paused'
                ? 'Paused'
                : schedule.notStarted
                  ? `Starts ${longDate(challenge.startDate)}`
                  : `Day ${schedule.currentDay} of ${CHALLENGE_DAYS}`}
              {' · '}
              {formatINR(schedule.deposited)} saved
            </Text>
          ) : (
            <Text style={styles.muted}>Save {formatINR(CHALLENGE_TARGET)} in a year, starting with just ₹1 a day.</Text>
          )}
        </View>
        <Ionicons name="chevron-forward" size={18} color="#98A2B3" />
      </View>
      {schedule ? (
        <View style={{ marginTop: 12, gap: 8 }}>
          <PillProgressBar percent={Math.max(pct, schedule.deposited > 0 ? 2 : 0)} color={GREEN} height={8} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.muted}>{schedule ? pctLabel(schedule.deposited, CHALLENGE_TARGET) : '0%'} of {formatINR(CHALLENGE_TARGET)}</Text>
            {schedule.fund > 0 ? (
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: GREEN }}>
                Future fund {formatINR(schedule.fund)}
              </Text>
            ) : null}
          </View>
        </View>
      ) : (
        <View style={[styles.startPill]}>
          <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Start the challenge</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

// ---------- full screen ----------

interface Props {
  open: boolean;
  onClose: () => void;
  challenge?: SavingsChallenge;
  onChange: (next: SavingsChallenge | undefined) => void;
  onToast: (message: string) => void;
}

export function ChallengeModal({ open, onClose, challenge, onChange, onToast }: Props) {
  const insets = useSafeAreaInsets();
  const toast = useContext(ToastContext);
  const { width: winWidth } = useWindowDimensions();
  const contentWidth = Math.min(winWidth, 430) - 36;

  const today = todayISO();
  const schedule = useMemo(() => (challenge ? buildSchedule(challenge, today) : null), [challenge, today]);
  const insights = useMemo(
    () => (challenge && schedule ? buildInsights(challenge, schedule) : []),
    [challenge, schedule]
  );

  // setup form
  const [startDate, setStartDate] = useState(defaultStartDate(today));
  const [planDaily, setPlanDaily] = useState('100');
  const [planDays, setPlanDays] = useState('120');
  const [setupError, setSetupError] = useState('');

  // dashboard
  const [monthKey, setMonthKey] = useState<string | null>(null);
  const [daySheet, setDaySheet] = useState<number | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [editing, setEditing] = useState<ChallengeDeposit | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const projection = useMemo(() => {
    const daily = parseAmount(planDaily) ?? 0;
    const days = Math.max(0, Math.min(CHALLENGE_DAYS, Math.round(Number(planDays) || 0)));
    return isValidISODate(startDate) && daily > 0 ? planProjection(startDate, daily, days) : null;
  }, [startDate, planDaily, planDays]);

  function startChallenge() {
    const res = createChallenge({
      id: generateId('chal'),
      startDate: startDate.trim(),
      planDaily: parseAmount(planDaily) ?? 0,
      planDays: Number(planDays),
      today,
    });
    if (!res.ok) return setSetupError(res.error);
    setSetupError('');
    onChange(res.challenge);
    onToast('Challenge started. Day 1 needs only ₹1.');
  }

  function openDay(day: number) {
    if (!challenge) return;
    setError('');
    setAmount(String(suggestedAmount(challenge, day)));
    setNote('');
    setDaySheet(day);
  }

  function applyResult(res: ReturnType<typeof confirmDay>, success: string, after?: () => void) {
    if (!res.ok) {
      setError(res.error);
      return false;
    }
    onChange(res.challenge);
    setError('');
    haptics.success();
    onToast(success);
    after?.();
    return true;
  }

  function submitDay(day: number) {
    if (!challenge) return;
    const amt = parseAmount(amount);
    if (amt === null) return setError('Enter an amount of at least ₹1.');
    confirmAction(
      `Confirm deposit for Day ${day}?`,
      `You have put ${formatINR(amt)} aside. Only confirm once the money is really saved.`,
      'Confirm deposit',
      () =>
        applyResult(
          confirmDay(challenge, { id: generateId('cd'), day, amount: amt, today, note: note.trim() || undefined }),
          `Day ${day} confirmed · ${formatINR(amt)}`,
          () => setDaySheet(null)
        )
    );
  }

  function openManual() {
    setError('');
    setAmount('100');
    setDate(today);
    setNote('');
    setManualOpen(true);
  }

  function submitManual(allowDuplicate = false) {
    if (!challenge) return;
    const amt = parseAmount(amount);
    if (amt === null) return setError('Enter an amount of at least ₹1.');
    if (!isValidISODate(date.trim())) return setError('Enter the date as YYYY-MM-DD.');
    const run = (dup: boolean) =>
      applyResult(
        addManualDeposit(challenge, {
          id: generateId('cd'),
          amount: amt,
          date: date.trim(),
          today,
          note: note.trim() || undefined,
          allowDuplicate: dup,
        }),
        `Added ${formatINR(amt)} to the challenge`,
        () => setManualOpen(false)
      );
    const dryRun = addManualDeposit(challenge, {
      id: 'dry',
      amount: amt,
      date: date.trim(),
      today,
      allowDuplicate,
    });
    if (!dryRun.ok && dryRun.duplicate) {
      confirmAction(
        'Add the same amount again?',
        `You already added ${formatINR(amt)} on ${longDate(date.trim())}. Add another one?`,
        'Add again',
        () => run(true)
      );
      return;
    }
    if (!dryRun.ok) return setError(dryRun.error);
    confirmAction(
      'Add this deposit?',
      `${formatINR(amt)} on ${longDate(date.trim())} counts towards your ${formatINR(CHALLENGE_TARGET)} goal.`,
      'Add money',
      () => run(allowDuplicate)
    );
  }

  function openEdit(dep: ChallengeDeposit) {
    setError('');
    setEditing(dep);
    setAmount(String(dep.amount));
    setNote(dep.note ?? '');
  }

  function saveEdit() {
    if (!challenge || !editing) return;
    const amt = parseAmount(amount);
    if (amt === null) return setError('Enter an amount of at least ₹1.');
    confirmAction(
      'Save this change?',
      `Change the deposit on ${longDate(editing.date)} to ${formatINR(amt)}. Your checklist updates right away.`,
      'Save',
      () =>
        applyResult(
          updateDeposit(challenge, editing.id, { amount: amt, note: note.trim() || undefined }, today),
          'Deposit updated',
          () => setEditing(null)
        )
    );
  }

  function deleteDeposit() {
    if (!challenge || !editing) return;
    const dep = editing;
    confirmDestructive(
      'Remove this deposit?',
      `${formatINR(dep.amount)} on ${longDate(dep.date)} is taken out of the challenge. Your checklist updates right away.`,
      'Remove',
      () => {
        onChange(removeDeposit(challenge, dep.id));
        setEditing(null);
        onToast('Deposit removed');
      }
    );
  }

  function togglePause() {
    if (!challenge) return;
    if (challenge.status === 'paused') {
      confirmAction(
        'Resume the challenge?',
        'The calendar moves on by the days you were away, so you do not lose any days.',
        'Resume',
        () => {
          onChange(resumeChallenge(challenge, today));
          onToast('Challenge resumed');
        }
      );
    } else {
      confirmAction(
        'Pause the challenge?',
        'Days stop counting and nothing becomes overdue. Your savings stay safe. Resume any time.',
        'Pause',
        () => {
          onChange(pauseChallenge(challenge, today));
          onToast('Challenge paused');
        }
      );
    }
  }

  function resetChallenge() {
    confirmDestructive(
      'Reset the challenge?',
      'This deletes every deposit you recorded in the challenge. It cannot be undone.',
      'Reset',
      () => {
        onChange(undefined);
        setMonthKey(null);
        onToast('Challenge reset');
      }
    );
  }

  const selectedMonth: MonthSummary | undefined = useMemo(() => {
    if (!schedule) return undefined;
    const key =
      monthKey ??
      (schedule.notStarted ? schedule.months[0]?.key : schedule.rows[Math.max(0, schedule.currentDay - 1)]?.monthKey);
    return schedule.months.find((m) => m.key === key) ?? schedule.months[0];
  }, [schedule, monthKey]);

  const dayRow = schedule && daySheet ? schedule.rows[daySheet - 1] : undefined;
  const dayDeposits = challenge && daySheet ? challenge.deposits.filter((d) => d.day === daySheet) : [];

  const toastBar = toast ? (
    <View pointerEvents="none" style={[styles.toast, { top: insets.top + 12 }]}>
      <Text style={styles.toastText}>{toast}</Text>
    </View>
  ) : null;

  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.screen}>
        <View style={[styles.topBar, { paddingTop: Math.max(14, insets.top + 8) }]}>
          <TouchableOpacity onPress={onClose} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Back to Gullak">
            <Ionicons name="chevron-back" size={20} color={Colors.ink} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.topTitle}>365-Day Smart Savings</Text>
            <Text style={styles.muted}>Part of your Gullak</Text>
          </View>
          {challenge ? (
            <TouchableOpacity
              onPress={togglePause}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel={challenge.status === 'paused' ? 'Resume challenge' : 'Pause challenge'}
            >
              <Ionicons name={challenge.status === 'paused' ? 'play' : 'pause'} size={16} color={Colors.ink} />
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1, paddingBottom: 48 + insets.bottom }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
          overScrollMode="always"
        >
          <View style={styles.column}>
          {!challenge || !schedule ? (
            <>
              <View style={[styles.hero, { backgroundColor: GREEN }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.heroKicker}>Your goal</Text>
                  <Text style={styles.heroAmount}>{formatINR(CHALLENGE_TARGET)}</Text>
                  <Text style={styles.heroSub}>in 1 year. Save ₹1 on Day 1, ₹2 on Day 2, ₹3 on Day 3, and so on up to ₹365.</Text>
                </View>
                <GullakArt size={84} coin={false} />
              </View>

              <View style={[styles.card, Shadows.card]}>
                <Text style={styles.sectionTitle}>Smart plan: save a little more early</Text>
                <Text style={styles.muted}>
                  Early days need only a few rupees, so saving a flat amount at the start builds a Future Savings Fund.
                  That fund pays for your hardest days at the end of the year first, so December feels light.
                </Text>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={formStyles.label}>Save per day (₹)</Text>
                    <TextInput style={formStyles.input} value={planDaily} onChangeText={setPlanDaily} keyboardType="number-pad" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={formStyles.label}>For the first (days)</Text>
                    <TextInput style={formStyles.input} value={planDays} onChangeText={setPlanDays} keyboardType="number-pad" />
                  </View>
                </View>
                <Text style={[formStyles.label, { marginTop: 12 }]}>Start date</Text>
                <TextInput style={formStyles.input} value={startDate} onChangeText={setStartDate} autoCapitalize="none" placeholder="YYYY-MM-DD" />
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  <InlineChip tone="neutral" label={`Start ${longDate(defaultStartDate(today))}`} onPress={() => setStartDate(defaultStartDate(today))} />
                  <InlineChip tone="neutral" label="Start today" onPress={() => setStartDate(today)} />
                </View>
              </View>

              {projection && projection.months.length > 0 ? (
                <View style={[styles.card, Shadows.card]}>
                  <Text style={styles.sectionTitle}>What this plan adds up to</Text>
                  <View style={styles.tableHead}>
                    <Text style={[styles.th, { flex: 1.1 }]}>Month</Text>
                    <Text style={styles.th}>You save</Text>
                    <Text style={styles.th}>Needed</Text>
                    <Text style={styles.th}>Extra</Text>
                  </View>
                  {projection.months.map((m) => (
                    <View key={m.key} style={styles.tr}>
                      <Text style={[styles.td, { flex: 1.1, fontWeight: '700' }]}>{monthLabel(m.key, true)}</Text>
                      <Text style={styles.td}>{formatINR(m.actual)}</Text>
                      <Text style={styles.td}>{formatINR(m.required)}</Text>
                      <Text style={[styles.td, { fontWeight: '700', color: m.extra >= 0 ? GREEN : Colors.rose }]}>
                        {m.extra >= 0 ? '+' : '-'}{formatINR(Math.abs(m.extra))}
                      </Text>
                    </View>
                  ))}
                  <View style={[styles.tr, { borderBottomWidth: 0 }]}>
                    <Text style={[styles.td, { flex: 1.1, fontWeight: '800' }]}>Total</Text>
                    <Text style={[styles.td, { fontWeight: '800' }]}>{formatINR(projection.totalActual)}</Text>
                    <Text style={[styles.td, { fontWeight: '800' }]}>{formatINR(projection.totalRequired)}</Text>
                    <Text style={[styles.td, { fontWeight: '800', color: GREEN }]}>{formatINR(projection.surplus)}</Text>
                  </View>
                  <View style={styles.callout}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: GREEN }}>
                      {formatINR(projection.surplus)} moves into your Future Savings Fund
                    </Text>
                    <Text style={styles.muted}>
                      {projection.windows.map((w) => `${w.label} ${formatINR(w.target)}`).join(' · ')} = {formatINR(projection.windowTarget)} to fund.
                      The fund covers {formatINR(projection.windowCovered)}, leaving {formatINR(projection.windowRemaining)} for later.
                    </Text>
                  </View>
                </View>
              ) : null}

              <FormError message={setupError} />
              <TouchableOpacity style={[formStyles.primaryBtn, { backgroundColor: GREEN }]} onPress={startChallenge}>
                <Text style={formStyles.primaryBtnText}>Start the challenge</Text>
              </TouchableOpacity>
              <Text style={[styles.muted, { textAlign: 'center' }]}>
                Nothing is marked as saved until you confirm a deposit. Your numbers stay on this phone.
              </Text>
            </>
          ) : (
            <>
              {challenge.status === 'paused' ? (
                <View style={styles.pausedBar}>
                  <Ionicons name="pause-circle" size={18} color={Colors.goldDark} />
                  <Text style={{ flex: 1, color: Colors.goldDark, fontWeight: '600', fontSize: 12.5 }}>
                    Paused. Days are not counting. Resume to add money.
                  </Text>
                  <InlineChip tone="neutral" label="Resume" onPress={togglePause} />
                </View>
              ) : null}

              {/* Hero */}
              <FadeInUp style={[styles.hero, { backgroundColor: GREEN, flexDirection: 'column', alignItems: 'stretch' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.heroKicker}>Saved so far</Text>
                    <Text style={styles.heroAmount}>{formatINR(schedule.deposited)}</Text>
                    <Text style={styles.heroSub}>of {formatINR(schedule.target)} goal</Text>
                  </View>
                  <GullakArt size={70} coin={false} />
                </View>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  <View style={styles.heroPill}>
                    <Text style={styles.heroPillText}>
                      {schedule.notStarted ? 'Not started' : `Day ${schedule.currentDay} of ${CHALLENGE_DAYS}`}
                    </Text>
                  </View>
                  {!schedule.notStarted ? (
                    <View style={[styles.heroPill, { backgroundColor: schedule.aheadBy >= 0 ? 'rgba(255,255,255,0.95)' : '#FFE4E1' }]}>
                      <Text style={[styles.heroPillText, { color: schedule.aheadBy >= 0 ? GREEN : Colors.roseDark }]}>
                        {schedule.aheadBy >= 0 ? `Ahead ${formatINR(schedule.aheadBy)}` : `Behind ${formatINR(-schedule.aheadBy)}`}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <View style={{ marginTop: 14 }}>
                  <PillProgressBar percent={Math.max(percent(schedule.deposited, schedule.target), schedule.deposited > 0 ? 2 : 0)} color="#FFFFFF" trackColor="rgba(255,255,255,0.28)" height={10} />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                    <Text style={styles.heroSmall}>{pctLabel(schedule.deposited, schedule.target)} saved</Text>
                    <Text style={styles.heroSmall}>{formatINR(schedule.remaining)} remaining</Text>
                  </View>
                </View>
              </FadeInUp>

              {/* Today */}
              {!schedule.notStarted && challenge.status === 'active' ? (
                <View style={[styles.card, Shadows.card]}>
                  {(() => {
                    const row = schedule.rows[Math.min(schedule.currentDay, CHALLENGE_DAYS) - 1];
                    const done = row.confirmed;
                    return (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.muted}>Today · Day {row.day}</Text>
                          <Text style={styles.sectionTitle}>
                            {done ? `Confirmed ${formatINR(row.actual)}` : `Needs ${formatINR(row.required)}`}
                          </Text>
                          <Text style={styles.muted}>
                            {done
                              ? 'Today is done. Nicely done.'
                              : schedule.aheadBy < 0
                                ? `Save ${formatINR(-schedule.aheadBy)} to catch up on ${schedule.overdueDays + 1} days`
                                : `Smart plan suggests ${formatINR(suggestedAmount(challenge, row.day))}`}
                          </Text>
                        </View>
                        <InlineChip
                          tone={done ? 'sage' : 'solid'}
                          icon={done ? 'checkmark' : 'add'}
                          label={done ? 'View' : 'Confirm'}
                          onPress={() => openDay(row.day)}
                        />
                      </View>
                    );
                  })()}
                </View>
              ) : schedule.notStarted ? (
                <View style={[styles.card, Shadows.card]}>
                  <Text style={styles.sectionTitle}>Starts {longDate(challenge.startDate)}</Text>
                  <Text style={styles.muted}>Day 1 needs only ₹1. Come back on the first day to confirm your first deposit.</Text>
                </View>
              ) : null}

              {/* Insights */}
              <View style={[styles.card, Shadows.card]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Ionicons name="sparkles" size={16} color={GREEN} />
                  <Text style={styles.sectionTitle}>Smart savings assistant</Text>
                </View>
                {insights.map((line, i) => (
                  <View key={i} style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
                    <Text style={{ color: GREEN, fontWeight: '800' }}>•</Text>
                    <Text style={{ flex: 1, fontSize: 13, color: Colors.inkSecondary, lineHeight: 19 }}>{line}</Text>
                  </View>
                ))}
              </View>

              {/* Stats */}
              <View style={styles.grid}>
                <Stat label="Current day" value={schedule.notStarted ? '0' : `${schedule.currentDay}`} sub={`of ${CHALLENGE_DAYS}`} />
                <Stat label="Completed days" value={`${schedule.completedDays}`} sub={schedule.aheadBy >= 0 ? `ahead ${formatINR(schedule.aheadBy)}` : `behind ${formatINR(-schedule.aheadBy)}`} tone={schedule.aheadBy >= 0 ? 'good' : 'bad'} />
                <Stat label="Pending days" value={`${schedule.pendingDays}`} sub={schedule.overdueDays > 0 ? `${schedule.overdueDays} overdue` : 'none overdue'} tone={schedule.overdueDays > 0 ? 'bad' : undefined} />
                <Stat label="Pre-funded" value={`${schedule.prefundedDays}`} sub="days paid ahead" tone="blue" />
                <Stat label="Total remaining" value={formatINR(schedule.remaining)} sub="to reach the goal" />
                <Stat label="Future fund" value={formatINR(schedule.fund)} sub="extra savings" tone="good" />
              </View>

              {/* Year-end funding */}
              <View style={[styles.card, Shadows.card]}>
                <View style={styles.rowBetween}>
                  <Text style={styles.sectionTitle}>Year-end funding</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: GREEN }}>
                    {formatINR(schedule.windowFunded)} of {formatINR(schedule.windowTarget)}
                  </Text>
                </View>
                <Text style={[styles.muted, { marginBottom: 10 }]}>
                  Your Future Savings Fund pays the last, biggest days first, earliest day first.
                </Text>
                {schedule.windows.map((w) => (
                  <View key={w.key} style={{ marginBottom: 10 }}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.rowLabel}>{w.label}</Text>
                      <Text style={styles.muted}>
                        {formatINR(w.funded)} / {formatINR(w.target)} · {w.pct}%
                      </Text>
                    </View>
                    <PillProgressBar percent={w.pct} color={PREFUND} height={8} />
                  </View>
                ))}
                <View style={styles.callout}>
                  <Text style={styles.muted}>
                    Available fund {formatINR(schedule.fund)} · Still to fund {formatINR(schedule.windowRemaining)}
                  </Text>
                </View>
              </View>

              {/* Growth */}
              <View style={[styles.card, Shadows.card]}>
                <Text style={styles.sectionTitle}>Savings growth</Text>
                {schedule.months.filter((m) => m.started).length >= 2 ? (
                  <View style={{ alignItems: 'center', marginTop: 6 }}>
                    <AreaSparkline
                      data={schedule.growth.slice(0, schedule.months.filter((m) => m.started).length)}
                      width={Math.min(contentWidth - 4, 380)}
                      height={128}
                    />
                  </View>
                ) : (
                  <View style={styles.chartEmpty}>
                    <Ionicons name="trending-up" size={22} color={GREEN} />
                    <Text style={[styles.muted, { textAlign: 'center', flex: 1 }]}>
                      Your growth line draws itself as the months go by. So far: {formatINR(schedule.deposited)} saved.
                    </Text>
                  </View>
                )}
              </View>

              {/* Months */}
              <View>
                <View style={[styles.rowBetween, { marginBottom: 8 }]}>
                  <Text style={styles.sectionTitle}>Checklist by month</Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <InlineChip tone="neutral" label="History" onPress={() => setHistoryOpen(true)} />
                    {challenge.status === 'active' && !schedule.notStarted ? (
                      <InlineChip tone="solid" icon="add" label="Add money" onPress={openManual} />
                    ) : null}
                  </View>
                </View>
                <View style={styles.monthGrid}>
                  {schedule.months.map((m) => {
                    const sel = selectedMonth?.key === m.key;
                    const pct = percent(m.actual, m.required);
                    return (
                      <TouchableOpacity
                        key={m.key}
                        onPress={() => {
                          haptics.tap();
                          setMonthKey(m.key);
                        }}
                        style={[styles.monthCard, sel && { borderColor: GREEN, backgroundColor: GREEN_SOFT }]}
                        accessibilityRole="button"
                        accessibilityLabel={`${monthLabel(m.key, true)} ${m.year}`}
                      >
                        <View style={styles.rowBetween}>
                          <Text style={styles.monthName}>{m.label}</Text>
                          {m.fullyCovered ? (
                            <Ionicons name="checkmark-circle" size={15} color={GREEN} />
                          ) : m.key === schedule.asOf.slice(0, 7) ? (
                            <View style={styles.nowBadge}><Text style={styles.nowText}>NOW</Text></View>
                          ) : null}
                        </View>
                        <Text style={styles.monthNeed}>{formatINR(m.required)}</Text>
                        <View style={{ marginVertical: 5 }}>
                          <PillProgressBar percent={pct} color={GREEN} height={4} />
                        </View>
                        <Text style={styles.monthSub}>
                          Saved {formatINR(m.actual)}
                        </Text>
                        {m.started && m.actual > 0 ? (
                          <Text style={[styles.monthSub, { color: m.extra >= 0 ? GREEN : Colors.rose, fontWeight: '700' }]}>
                            {m.extra >= 0 ? '+' : '-'}{formatINR(Math.abs(m.extra))} {m.extra >= 0 ? 'extra' : 'short'}
                          </Text>
                        ) : (
                          <Text style={styles.monthSub}> </Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {selectedMonth ? (
                <CalendarMonth
                  month={selectedMonth}
                  today={schedule.asOf}
                  width={contentWidth}
                  onPick={openDay}
                />
              ) : null}

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                <TouchableOpacity style={[styles.ghostBtn, { flex: 1 }]} onPress={togglePause}>
                  <Ionicons name={challenge.status === 'paused' ? 'play' : 'pause'} size={14} color={Colors.ink} />
                  <Text style={styles.ghostText}>{challenge.status === 'paused' ? 'Resume challenge' : 'Pause challenge'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.ghostBtn, { borderColor: Colors.roseBorder }]} onPress={resetChallenge}>
                  <Ionicons name="trash-outline" size={14} color={Colors.rose} />
                  <Text style={[styles.ghostText, { color: Colors.rose }]}>Reset</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
          </View>
        </ScrollView>
        {toastBar}
      </View>

      {/* Day sheet */}
      <SheetModal
        open={daySheet !== null && Boolean(dayRow)}
        onClose={() => setDaySheet(null)}
        title={dayRow ? `Day ${dayRow.day}` : 'Day'}
        subtitle={dayRow ? longDate(dayRow.date) : undefined}
      >
        {dayRow && challenge ? (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <MiniBox label="Required" value={formatINR(dayRow.required)} />
              <MiniBox label="Actual" value={formatINR(dayRow.actual)} />
              <MiniBox label="Status" value={statusLabel(dayRow)} tone={dayRow.status} />
            </View>
            {dayRow.status === 'prefunded' ? (
              <Text style={styles.muted}>
                Paid ahead from your Future Savings Fund. You do not need to deposit anything for this day.
              </Text>
            ) : null}
            {dayRow.status === 'completed' && !dayRow.confirmed ? (
              <Text style={styles.muted}>Covered by your extra savings from earlier days.</Text>
            ) : null}
            {dayRow.status === 'pending' && dayRow.partial > 0 ? (
              <Text style={styles.muted}>{formatINR(dayRow.partial)} of {formatINR(dayRow.required)} is covered so far.</Text>
            ) : null}
            {dayDeposits.map((dep) => (
              <View key={dep.id} style={styles.depositRow}>
                <Ionicons name="checkbox" size={20} color={GREEN} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowLabel}>{formatINR(dep.amount)} confirmed</Text>
                  <Text style={styles.muted}>{longDate(dep.date)}{dep.note ? ` · ${dep.note}` : ''}</Text>
                </View>
                <InlineChip
                  tone="neutral"
                  label="Edit"
                  onPress={() => {
                    setDaySheet(null);
                    setTimeout(() => openEdit(dep), 260);
                  }}
                />
              </View>
            ))}
            {!dayRow.confirmed && dayRow.due && challenge.status === 'active' ? (
              <>
                <View>
                  <Text style={formStyles.label}>Amount you put aside (₹)</Text>
                  <TextInput style={formStyles.input} value={amount} onChangeText={setAmount} keyboardType="number-pad" />
                  <View style={styles.chipRow}>
                    {quickAmounts(dayRow.required, challenge.planDaily, schedule ? schedule.remaining : 0).map((n) => (
                      <TouchableOpacity
                        key={n}
                        onPress={() => {
                          haptics.tap();
                          setAmount(String(n));
                        }}
                        style={[styles.quick, amount === String(n) && styles.quickOn]}
                      >
                        <Text style={[styles.quickText, amount === String(n) && { color: '#FFFFFF' }]}>{formatINR(n)}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <View>
                  <Text style={formStyles.label}>Note (optional)</Text>
                  <TextInput style={formStyles.input} value={note} onChangeText={setNote} placeholder="e.g. skipped the cab" />
                </View>
                <FormError message={error} />
                <TouchableOpacity style={[formStyles.primaryBtn, { backgroundColor: GREEN }]} onPress={() => submitDay(dayRow.day)}>
                  <Ionicons name="checkbox-outline" size={16} color="#FFFFFF" />
                  <Text style={formStyles.primaryBtnText}>I saved this. Confirm deposit</Text>
                </TouchableOpacity>
              </>
            ) : null}
            {!dayRow.due ? <Text style={styles.muted}>This day opens on {longDate(dayRow.date)}.</Text> : null}
            {challenge.status === 'paused' ? <Text style={styles.muted}>Resume the challenge to add money.</Text> : null}
          </View>
        ) : null}
      </SheetModal>

      {/* Manual deposit */}
      <SheetModal open={manualOpen} onClose={() => setManualOpen(false)} title="Add money" subtitle="Any amount, on any day since you started">
        <View style={{ gap: 12 }}>
          <View>
            <Text style={formStyles.label}>Amount (₹)</Text>
            <TextInput style={formStyles.input} value={amount} onChangeText={setAmount} keyboardType="number-pad" />
            <View style={styles.chipRow}>
              {[50, 100, 200, 500, 1000].map((n) => (
                <TouchableOpacity
                  key={n}
                  onPress={() => {
                    haptics.tap();
                    setAmount(String(n));
                  }}
                  style={[styles.quick, amount === String(n) && styles.quickOn]}
                >
                  <Text style={[styles.quickText, amount === String(n) && { color: '#FFFFFF' }]}>{formatINR(n)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View>
            <Text style={formStyles.label}>Date (YYYY-MM-DD)</Text>
            <TextInput style={formStyles.input} value={date} onChangeText={setDate} autoCapitalize="none" />
          </View>
          <View>
            <Text style={formStyles.label}>Note (optional)</Text>
            <TextInput style={formStyles.input} value={note} onChangeText={setNote} />
          </View>
          <FormError message={error} />
          <TouchableOpacity style={[formStyles.primaryBtn, { backgroundColor: GREEN }]} onPress={() => submitManual()}>
            <Text style={formStyles.primaryBtnText}>Add to challenge</Text>
          </TouchableOpacity>
        </View>
      </SheetModal>

      {/* History */}
      <SheetModal open={historyOpen} onClose={() => setHistoryOpen(false)} title="Deposit history" subtitle={challenge ? `${challenge.deposits.length} deposits` : undefined}>
        <View style={{ gap: 8 }}>
          {challenge && challenge.deposits.length === 0 ? <Text style={styles.muted}>No deposits yet.</Text> : null}
          {challenge
            ? [...challenge.deposits]
                .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
                .map((dep) => (
                  <View key={dep.id} style={styles.depositRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowLabel}>{formatINR(dep.amount)}</Text>
                      <Text style={styles.muted}>
                        {longDate(dep.date)}
                        {dep.day ? ` · Day ${dep.day}` : ''}
                        {dep.note ? ` · ${dep.note}` : ''}
                      </Text>
                    </View>
                    <InlineChip
                      tone="neutral"
                      label="Edit"
                      onPress={() => {
                        setHistoryOpen(false);
                        setTimeout(() => openEdit(dep), 260);
                      }}
                    />
                  </View>
                ))
            : null}
        </View>
      </SheetModal>

      {/* Edit deposit */}
      <SheetModal open={editing !== null} onClose={() => setEditing(null)} title="Edit deposit" subtitle={editing ? longDate(editing.date) : undefined}>
        <View style={{ gap: 12 }}>
          <View>
            <Text style={formStyles.label}>Amount (₹)</Text>
            <TextInput style={formStyles.input} value={amount} onChangeText={setAmount} keyboardType="number-pad" />
          </View>
          <View>
            <Text style={formStyles.label}>Note (optional)</Text>
            <TextInput style={formStyles.input} value={note} onChangeText={setNote} />
          </View>
          <FormError message={error} />
          <TouchableOpacity style={[formStyles.primaryBtn, { backgroundColor: GREEN }]} onPress={saveEdit}>
            <Text style={formStyles.primaryBtnText}>Save changes</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.ghostBtn, { borderColor: Colors.roseBorder, justifyContent: 'center' }]} onPress={deleteDeposit}>
            <Ionicons name="trash-outline" size={14} color={Colors.rose} />
            <Text style={[styles.ghostText, { color: Colors.rose }]}>Remove this deposit</Text>
          </TouchableOpacity>
        </View>
      </SheetModal>
    </Modal>
  );
}

// ---------- pieces ----------

function Stat({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: 'good' | 'bad' | 'blue' }) {
  const color = tone === 'good' ? GREEN : tone === 'bad' ? Colors.rose : tone === 'blue' ? Colors.primaryDark : Colors.ink;
  return (
    <View style={styles.stat}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={[styles.monthSub, tone === 'bad' && { color: Colors.rose }]}>{sub}</Text>
    </View>
  );
}

function MiniBox({ label, value, tone }: { label: string; value: string; tone?: DayRow['status'] }) {
  const color = tone === 'completed' ? GREEN : tone === 'prefunded' ? Colors.primaryDark : Colors.ink;
  return (
    <View style={[styles.mini]}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={{ fontSize: 14.5, fontWeight: '800', color, marginTop: 2 }}>{value}</Text>
    </View>
  );
}

function CalendarMonth({
  month,
  today,
  width,
  onPick,
}: {
  month: MonthSummary;
  today: string;
  width: number;
  onPick: (day: number) => void;
}) {
  const gap = 5;
  const cell = Math.floor((width - 36 - gap * 6) / 7);
  const first = month.days[0];
  const [y, m] = month.key.split('-').map(Number);
  const lead = new Date(Date.UTC(y, m - 1, Number(first.date.slice(8, 10)))).getUTCDay();
  const blanks = Array.from({ length: lead });
  return (
    <View style={[styles.card, Shadows.card]}>
      <View style={styles.rowBetween}>
        <Text style={styles.sectionTitle}>{monthLabel(month.key, true)} {month.year}</Text>
        <Text style={styles.muted}>{formatINR(month.actual)} of {formatINR(month.required)}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap, marginTop: 10, marginBottom: 4 }}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <Text key={i} style={[styles.weekday, { width: cell }]}>{d}</Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
        {blanks.map((_, i) => (
          <View key={`b${i}`} style={{ width: cell, height: cell + 8 }} />
        ))}
        {month.days.map((r) => {
          const isToday = r.date === today;
          const bg =
            r.status === 'completed' ? GREEN : r.status === 'prefunded' ? PREFUND : r.partial > 0 ? '#FEF3C7' : '#F4F6F9';
          const fg = r.status === 'pending' ? Colors.ink : '#FFFFFF';
          return (
            <TouchableOpacity
              key={r.day}
              onPress={() => onPick(r.day)}
              accessibilityRole="button"
              accessibilityLabel={`Day ${r.day}, ${statusLabel(r)}, needs ${r.required} rupees`}
              style={[
                styles.cell,
                { width: cell, height: cell + 8, backgroundColor: bg },
                r.overdue && { borderColor: Colors.rose, borderWidth: 1.5 },
                isToday && { borderColor: Colors.ink, borderWidth: 2 },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '800', color: fg }}>{Number(r.date.slice(8, 10))}</Text>
              {r.status === 'completed' ? (
                <Ionicons name="checkmark" size={11} color="#FFFFFF" />
              ) : r.status === 'prefunded' ? (
                <Ionicons name="arrow-forward-circle" size={11} color="#FFFFFF" />
              ) : (
                <Text style={{ fontSize: 9.5, fontWeight: '600', color: '#667085' }}>₹{r.required}</Text>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={styles.legend}>
        <Legend color={GREEN} label="Completed" />
        <Legend color={PREFUND} label="Pre-funded" />
        <Legend color="#E3E8EF" label="Pending" />
        <Legend color="#FFFFFF" border={Colors.rose} label="Overdue" />
      </View>
    </View>
  );
}

function Legend({ color, label, border }: { color: string; label: string; border?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <View style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: color, borderWidth: border ? 1.5 : 0, borderColor: border }} />
      <Text style={styles.monthSub}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.canvas },
  column: { padding: 18, gap: 14, alignSelf: 'center', width: '100%', maxWidth: 430 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingBottom: 12,
    backgroundColor: Colors.canvas,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { fontSize: 19, fontWeight: '800', color: Colors.ink },
  muted: { fontSize: 12, color: Colors.muted, lineHeight: 17 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardArt: {
    width: 62,
    height: 62,
    borderRadius: 18,
    backgroundColor: GREEN_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 15.5, fontWeight: '800', color: Colors.ink, marginBottom: 2 },
  startPill: {
    marginTop: 12,
    backgroundColor: GREEN,
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
  },
  hero: {
    borderRadius: 22,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroKicker: { color: 'rgba(255,255,255,0.8)', fontSize: 12.5, fontWeight: '600' },
  heroAmount: { color: '#FFFFFF', fontSize: 34, fontWeight: '800', marginVertical: 2 },
  heroSub: { color: 'rgba(255,255,255,0.88)', fontSize: 12.5, lineHeight: 18 },
  heroPill: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  heroPillText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  chartEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: GREEN_SOFT,
    borderRadius: 14,
    padding: 14,
    marginTop: 10,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  quick: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Colors.surfacePill,
  },
  quickOn: { backgroundColor: GREEN },
  quickText: { fontSize: 12.5, fontWeight: '700', color: Colors.ink },
  nowBadge: { backgroundColor: GREEN, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1.5 },
  nowText: { color: '#FFFFFF', fontSize: 8.5, fontWeight: '800', letterSpacing: 0.4 },
  heroSmall: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: Colors.ink },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowLabel: { fontSize: 13.5, fontWeight: '700', color: Colors.ink },
  tableHead: {
    flexDirection: 'row',
    marginTop: 12,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  th: { flex: 1, fontSize: 11, fontWeight: '700', color: Colors.muted },
  tr: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.borderLight },
  td: { flex: 1, fontSize: 12.5, color: Colors.ink },
  callout: {
    marginTop: 12,
    backgroundColor: GREEN_SOFT,
    borderRadius: 12,
    padding: 12,
    gap: 3,
  },
  pausedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.goldSoft,
    borderColor: Colors.goldBorder,
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 16,
    padding: 13,
  },
  statValue: { fontSize: 20, fontWeight: '800', marginTop: 3 },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  monthCard: {
    flexBasis: '30%',
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 16,
    padding: 11,
  },
  monthName: { fontSize: 13, fontWeight: '800', color: Colors.ink },
  monthNeed: { fontSize: 14.5, fontWeight: '800', color: Colors.ink, marginTop: 2 },
  monthSub: { fontSize: 10.5, color: Colors.muted },
  weekday: { textAlign: 'center', fontSize: 10.5, fontWeight: '700', color: Colors.muted },
  cell: {
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 12 },
  mini: {
    flex: 1,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: 12,
    padding: 11,
  },
  depositRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: 14,
    padding: 12,
  },
  ghostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  ghostText: { fontSize: 13, fontWeight: '700', color: Colors.ink },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: Colors.ink,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    maxWidth: '88%',
  },
  toastText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
});
