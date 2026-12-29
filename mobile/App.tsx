import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, AppState as RNAppState, BackHandler, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Account,
  AppState,
  CategoryBudget,
  GoalContribution,
  LoanRecord,
  NavTab,
  Repayment,
  SavingsChallenge,
  SavingsGoal,
  Subscription,
  Transaction,
  TransactionType,
  UserProfile,
} from './src/types';
import { createEmptyState, createSeedState } from './src/data/seed';
import { loadState, saveState } from './src/lib/storage';
import { WebFrame } from './src/components/WebFrame';
import {
  DEFAULT_CASH_REMINDER_HOUR,
  addCashReminderTapListener,
  configureNotificationHandler,
  syncNightlyCashReminder,
} from './src/lib/notifications';
import { todayISO } from './src/lib/format';
import {
  computeGoalSaved,
  computeLoanSummary,
  computeSubscriptionSummary,
  rollForwardSubscriptions,
} from './src/lib/finance';
import { Colors } from './src/theme';
import { BottomNav } from './src/components/BottomNav';
import { QuickAddModal } from './src/components/QuickAddModal';
import { AccountsModal } from './src/components/AccountsModal';
import { ProfileModal } from './src/components/ProfileModal';
import { MerchantDetailModal } from './src/components/MerchantDetailModal';
import { OnboardingOverlay } from './src/components/OnboardingOverlay';
import { SarvamCoachModal } from './src/components/SarvamCoachModal';
import { HomeScreen } from './src/screens/HomeScreen';
import { LeaksScreen } from './src/screens/LeaksScreen';
import { GullakScreen } from './src/screens/GullakScreen';
import { AlertsScreen } from './src/screens/AlertsScreen';
import { LendScreen } from './src/screens/LendScreen';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { ToastContext } from './src/components/ui';
import { Pane } from './src/components/motion';
import { haptics } from './src/lib/haptics';
import { SmsReviewModal } from './src/components/SmsReviewModal';
import { SmsDraft, canReadSms, hasSmsPermission, scanBankSms } from './src/lib/smsCapture';
import { generateId } from './src/lib/format';

// Keep layouts intact when the phone's font size is set very large.
(Text as any).defaultProps = { ...((Text as any).defaultProps ?? {}), maxFontSizeMultiplier: 1.3 };
(TextInput as any).defaultProps = { ...((TextInput as any).defaultProps ?? {}), maxFontSizeMultiplier: 1.3 };

configureNotificationHandler();

function SpendShieldApp() {
  const [state, setState] = useState<AppState | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('home');

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddType, setQuickAddType] = useState<TransactionType>('expense');
  const [quickAddPaymentMethod, setQuickAddPaymentMethod] =
    useState<Transaction['paymentMethod']>();
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);
  const [languageCode, setLanguageCode] = useState('en-IN');
  const [inspectMerchant, setInspectMerchant] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;

  const insets = useSafeAreaInsets();
  const canSave = useRef(true);
  const [smsDrafts, setSmsDrafts] = useState<SmsDraft[]>([]);
  const scanning = useRef(false);

  useEffect(() => {
    loadState().then((result) => {
      canSave.current = result.canSave;
      setState(result.state);
      if (!result.state.profile.hasCompletedOnboarding) setOnboardingOpen(true);
      if (result.warning) showToast(result.warning);
    });
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!state || !canSave.current) return;
    saveState(state).then((ok) => {
      if (!ok) showToast('Could not save your changes. Free up storage and try again.');
    });
  }, [state]);

  // Look for new bank texts when the app opens, comes back to the front, or when requested manually.
  const stateRef = useRef<AppState | null>(null);
  stateRef.current = state;
  const pendingScanAt = useRef<number | null>(null);

  async function scanSms(options?: { manual?: boolean; forceEnabled?: boolean; sinceMs?: number }) {
    const current = stateRef.current;
    const enabled = options?.forceEnabled || current?.profile.smsCapture?.enabled;
    if (!canReadSms || scanning.current || !current || !enabled) return;
    if (!options?.manual && !current.profile.hasCompletedOnboarding) return;
    scanning.current = true;
    try {
      if (!(await hasSmsPermission())) {
        if (options?.manual) showToast('Allow SMS permission first to scan bank messages.');
        return;
      }
      const since =
        options?.sinceMs ??
        (options?.manual
          ? Date.now() - 30 * 24 * 3600 * 1000
          : current.profile.smsCapture?.lastScanAt ?? Date.now() - 7 * 24 * 3600 * 1000);
      const started = Date.now();
      const drafts = await scanBankSms(since, current.accounts, current.transactions, () => generateId('sms'));
      if (drafts.length > 0) {
        pendingScanAt.current = started;
        setSmsDrafts(drafts);
      } else {
        setState((prev) =>
          prev
            ? { ...prev, profile: { ...prev.profile, smsCapture: { enabled: true, lastScanAt: started } } }
            : prev
        );
        if (options?.manual) showToast('No new bank or UPI messages found.');
      }
    } catch {
      if (options?.manual) showToast('Could not read SMS messages on this device.');
    } finally {
      scanning.current = false;
    }
  }
  const hasState = state !== null;
  useEffect(() => {
    if (!hasState) return;
    scanSms();
    const sub = RNAppState.addEventListener('change', (s) => {
      if (s === 'active') scanSms();
    });
    return () => sub.remove();
  }, [hasState]);

  function handleAddSmsDrafts(selected: SmsDraft[]) {
    const scanAt = pendingScanAt.current ?? Date.now();
    pendingScanAt.current = null;
    if (selected.length > 0) {
      const txs: Transaction[] = selected.map((d) => ({
        id: generateId('imp'),
        type: d.row.type,
        amount: d.row.amount,
        date: d.row.date,
        merchant: d.row.merchant,
        category: d.row.category,
        accountId: d.accountId,
        isNecessary: ['Groceries', 'Rent & Housing', 'Bills & Utilities', 'Health'].includes(d.row.category),
        paymentMethod: /autopay|mandate|e-?nach/i.test(d.row.raw)
          ? 'Auto-Pay'
          : /\bcard\b/i.test(d.row.raw)
            ? 'Card'
            : /upi|vpa|gpay|phonepe|paytm/i.test(d.row.raw)
              ? 'UPI'
              : 'NetBanking',
        imported: true,
      }));
      setState((prev) =>
        prev
          ? {
              ...prev,
              profile: { ...prev.profile, smsCapture: { enabled: true, lastScanAt: scanAt } },
              transactions: [...txs, ...prev.transactions],
            }
          : prev
      );
      showToast(`Added ${txs.length} ${txs.length === 1 ? 'entry' : 'entries'} from bank messages`);
    } else {
      setState((prev) =>
        prev ? { ...prev, profile: { ...prev.profile, smsCapture: { enabled: true, lastScanAt: scanAt } } } : prev
      );
    }
    setSmsDrafts([]);
  }

  // Android back button returns to Home before leaving the app.
  useEffect(() => {
    if (activeTab === 'home') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setActiveTab('home');
      return true;
    });
    return () => sub.remove();
  }, [activeTab]);

  // Open Quick Add pre-set to Cash when the user taps the nightly reminder.
  useEffect(() => {
    return addCashReminderTapListener(() => {
      setActiveTab('home');
      setEditingTx(null);
      setQuickAddType('expense');
      setQuickAddPaymentMethod('Cash');
      setQuickAddOpen(true);
    });
  }, []);

  const reminderEnabled = state?.profile.cashReminder?.enabled ?? true;
  const reminderHour = state?.profile.cashReminder?.hour ?? DEFAULT_CASH_REMINDER_HOUR;
  const onboarded = state?.profile.hasCompletedOnboarding ?? false;

  useEffect(() => {
    if (!state || !onboarded) return;
    syncNightlyCashReminder(reminderEnabled, reminderHour).catch(() => {});
  }, [Boolean(state), onboarded, reminderEnabled, reminderHour]);

  function showToast(message: string) {
    if (/could not|failed|error|invalid/i.test(message)) haptics.warning();
    else haptics.success();
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    Animated.timing(toastOpacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    toastTimer.current = setTimeout(() => {
      Animated.timing(toastOpacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setToast(null);
      });
    }, Math.max(2600, message.length * 60));
  }

  const subSummary = useMemo(
    () => computeSubscriptionSummary(state?.subscriptions ?? []),
    [state?.subscriptions]
  );
  const loanSummary = useMemo(() => computeLoanSummary(state?.loans ?? []), [state?.loans]);

  if (!state) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loaderText}>Loading SpendShield…</Text>
      </View>
    );
  }

  const alertBadgeCount = subSummary.upcoming.length + subSummary.unused.length;
  const overdueLoanCount = loanSummary.overdueLentCount + loanSummary.overdueBorrowedCount;

  // CRUD handlers
  function handleSaveTransaction(tx: Transaction) {
    setState((prev) => {
      if (!prev) return prev;
      const exists = prev.transactions.some((t) => t.id === tx.id);
      return {
        ...prev,
        transactions: exists
          ? prev.transactions.map((t) => (t.id === tx.id ? tx : t))
          : [tx, ...prev.transactions],
      };
    });
    showToast(editingTx ? 'Transaction updated' : 'Transaction saved');
    setEditingTx(null);
  }

  function handleDeleteTransaction(txId: string) {
    setState((prev) =>
      prev ? { ...prev, transactions: prev.transactions.filter((t) => t.id !== txId) } : prev
    );
    showToast('Transaction deleted');
    setEditingTx(null);
  }

  function handleToggleNecessary(tx: Transaction) {
    const next = !tx.isNecessary;
    setState((prev) =>
      prev
        ? {
            ...prev,
            transactions: prev.transactions.map((t) =>
              t.id === tx.id ? { ...t, isNecessary: next } : t
            ),
          }
        : prev
    );
    showToast(next ? 'Marked as essential need' : 'Marked as discretionary');
  }

  function handleSaveBudget(budget: CategoryBudget) {
    setState((prev) => {
      if (!prev) return prev;
      const exists = prev.budgets.some((b) => b.category === budget.category);
      return {
        ...prev,
        budgets: exists
          ? prev.budgets.map((b) => (b.category === budget.category ? budget : b))
          : [...prev.budgets, budget],
      };
    });
    showToast(`Updated ${budget.category} budget`);
  }

  function handleAddAccount(acc: Account) {
    setState((prev) => (prev ? { ...prev, accounts: [...prev.accounts, acc] } : prev));
  }

  function handleDeleteAccount(id: string) {
    const used = state?.transactions.filter((t) => t.accountId === id || t.toAccountId === id).length ?? 0;
    if (used > 0) {
      showToast(`This account has ${used} transactions. Delete or move them first.`);
      return;
    }
    setState((prev) =>
      prev ? { ...prev, accounts: prev.accounts.filter((a) => a.id !== id) } : prev
    );
  }

  function handleAddGoal(goal: SavingsGoal) {
    setState((prev) => (prev ? { ...prev, goals: [goal, ...prev.goals] } : prev));
  }

  function handleUpdateGoal(goal: SavingsGoal) {
    setState((prev) =>
      prev ? { ...prev, goals: prev.goals.map((g) => (g.id === goal.id ? goal : g)) } : prev
    );
  }

  function handleDeleteGoal(goalId: string) {
    setState((prev) =>
      prev ? { ...prev, goals: prev.goals.filter((g) => g.id !== goalId) } : prev
    );
  }

  /** Returns true when this contribution completes the goal. */
  function handleAddContribution(goalId: string, contribution: GoalContribution): boolean {
    const goal = state?.goals.find((g) => g.id === goalId);
    const completes =
      goal !== undefined &&
      goal.status !== 'completed' &&
      computeGoalSaved(goal) + contribution.amount >= goal.targetAmount;
    setState((prev) =>
      prev
        ? {
            ...prev,
            goals: prev.goals.map((g) =>
              g.id === goalId
                ? {
                    ...g,
                    status: completes ? ('completed' as const) : g.status,
                    contributions: [...g.contributions, contribution],
                  }
                : g
            ),
          }
        : prev
    );
    return Boolean(completes);
  }

  function handleChallengeChange(next: SavingsChallenge | undefined) {
    setState((prev) => (prev ? { ...prev, challenge: next } : prev));
  }

  function handleAddSubscription(sub: Subscription) {
    const [next] = rollForwardSubscriptions([sub]);
    setState((prev) => (prev ? { ...prev, subscriptions: [next, ...prev.subscriptions] } : prev));
  }

  function handleUpdateSubscription(sub: Subscription) {
    const [next] = rollForwardSubscriptions([sub]);
    setState((prev) =>
      prev
        ? { ...prev, subscriptions: prev.subscriptions.map((s) => (s.id === sub.id ? next : s)) }
        : prev
    );
  }

  function handleDeleteSubscription(id: string) {
    setState((prev) =>
      prev ? { ...prev, subscriptions: prev.subscriptions.filter((s) => s.id !== id) } : prev
    );
  }

  function handleAddLoan(loan: LoanRecord) {
    setState((prev) => (prev ? { ...prev, loans: [loan, ...prev.loans] } : prev));
  }

  function handleDeleteLoan(loanId: string) {
    setState((prev) => (prev ? { ...prev, loans: prev.loans.filter((l) => l.id !== loanId) } : prev));
  }

  function handleAddRepayment(loanId: string, repayment: Repayment) {
    setState((prev) =>
      prev
        ? {
            ...prev,
            loans: prev.loans.map((l) =>
              l.id === loanId ? { ...l, repayments: [...l.repayments, repayment] } : l
            ),
          }
        : prev
    );
  }

  function handleUpdateProfile(profile: UserProfile) {
    setState((prev) => (prev ? { ...prev, profile } : prev));
    showToast('Profile saved');
  }

  function handleDismissCashReminder() {
    const today = todayISO();
    setState((prev) =>
      prev
        ? {
            ...prev,
            profile: {
              ...prev.profile,
              cashReminder: {
                enabled: prev.profile.cashReminder?.enabled ?? true,
                hour: prev.profile.cashReminder?.hour ?? DEFAULT_CASH_REMINDER_HOUR,
                lastDismissedDate: today,
              },
            },
          }
        : prev
    );
    showToast('Got it — we will check again tomorrow night');
  }

  return (
    <ToastContext.Provider value={toast}>
    <View style={styles.root}>
      <StatusBar style="dark" />

      <Pane active={activeTab === 'home'}>
        <HomeScreen
          state={state}
          alertCount={alertBadgeCount}
          onNavigate={setActiveTab}
          onOpenQuickAdd={(defaultType = 'expense', defaultPaymentMethod) => {
            setEditingTx(null);
            setQuickAddType(defaultType);
            setQuickAddPaymentMethod(defaultPaymentMethod);
            setQuickAddOpen(true);
          }}
          onDismissCashReminder={handleDismissCashReminder}
          onOpenAccounts={() => setAccountsOpen(true)}
          onOpenProfile={() => setActiveTab('profile')}
          onOpenCoach={() => setCoachOpen(true)}
          onInspectMerchant={setInspectMerchant}
          onEditTransaction={(tx) => {
            setEditingTx(tx);
            setQuickAddOpen(true);
          }}
          onQuickDropGullak={(goalId, contribution, goalName) => {
            const completed = handleAddContribution(goalId, contribution);
            showToast(
              completed
                ? `${goalName} goal reached! 🎉`
                : `Dropped ₹${contribution.amount} into ${goalName} Gullak!`
            );
          }}
        />
      </Pane>

      <Pane active={activeTab === 'leaks'}>
        <LeaksScreen
          state={state}
          onInspectMerchant={setInspectMerchant}
          onEditTransaction={(tx) => {
            setEditingTx(tx);
            setQuickAddOpen(true);
          }}
          onSaveBudget={handleSaveBudget}
        />
      </Pane>

      <Pane active={activeTab === 'gullak'}>
        <GullakScreen
          state={state}
          onAddGoal={handleAddGoal}
          onUpdateGoal={handleUpdateGoal}
          onDeleteGoal={handleDeleteGoal}
          onAddContribution={handleAddContribution}
          onChallengeChange={handleChallengeChange}
          onToast={showToast}
        />
      </Pane>

      <Pane active={activeTab === 'alerts'}>
        <AlertsScreen
          state={state}
          onAddSubscription={handleAddSubscription}
          onUpdateSubscription={handleUpdateSubscription}
          onDeleteSubscription={handleDeleteSubscription}
          onToast={showToast}
        />
      </Pane>

      <Pane active={activeTab === 'lend'}>
        <LendScreen
          state={state}
          onAddLoan={handleAddLoan}
          onDeleteLoan={handleDeleteLoan}
          onAddRepayment={handleAddRepayment}
          onToast={showToast}
        />
      </Pane>

      <Pane active={activeTab === 'profile'}>
        <ProfileModal
          open={activeTab === 'profile'}
          onClose={() => setActiveTab('home')}
          profile={state.profile}
          transactions={state.transactions}
          accounts={state.accounts}
          goals={state.goals}
          onUpdateProfile={handleUpdateProfile}
          onScanSmsNow={() => scanSms({ manual: true, forceEnabled: true })}
          onOpenAccounts={() => setAccountsOpen(true)}
          onLoadEmptyState={() => {
            canSave.current = true;
            setState(createEmptyState(state.profile.name, state.profile.persona));
            showToast('Cleared to empty state');
          }}
          onResetDemoData={() => {
            canSave.current = true;
            setState(createSeedState());
            showToast('Restored realistic sample data');
          }}
          onShowOnboarding={() => setOnboardingOpen(true)}
        />
      </Pane>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        alertCount={alertBadgeCount}
        overdueLoanCount={overdueLoanCount}
        profile={state.profile}
      />

      <QuickAddModal
        open={quickAddOpen}
        onClose={() => {
          setQuickAddOpen(false);
          setEditingTx(null);
          setQuickAddPaymentMethod(undefined);
        }}
        accounts={state.accounts}
        defaultType={quickAddType}
        defaultPaymentMethod={quickAddPaymentMethod}
        editingTx={editingTx}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
        onOpenAccounts={() => setAccountsOpen(true)}
      />

      <AccountsModal
        open={accountsOpen}
        onClose={() => setAccountsOpen(false)}
        state={state}
        onAddAccount={handleAddAccount}
        onDeleteAccount={handleDeleteAccount}
        onImportTransactions={(txs) =>
          setState((prev) => (prev ? { ...prev, transactions: [...txs, ...prev.transactions] } : prev))
        }
        onToast={showToast}
      />

      <MerchantDetailModal
        merchant={inspectMerchant}
        onClose={() => setInspectMerchant(null)}
        state={state}
        onToggleNecessary={handleToggleNecessary}
      />

      <SmsReviewModal
        drafts={smsDrafts}
        accounts={state.accounts}
        onAdd={handleAddSmsDrafts}
        onClose={() => setSmsDrafts([])}
      />

      <OnboardingOverlay
        open={onboardingOpen}
        setup={!(state.profile.hasCompletedOnboarding)}
        onFinish={(setup) => {
          setOnboardingOpen(false);
          setState((prev) => {
            if (!prev) return prev;
            if (!setup) return { ...prev, profile: { ...prev.profile, hasCompletedOnboarding: true } };
            const base = setup.sample ? createSeedState() : createEmptyState(setup.name, setup.persona);
            return {
              ...base,
              profile: {
                ...base.profile,
                name: setup.name,
                persona: setup.persona,
                monthlyBudget: setup.monthlyBudget,
                hasCompletedOnboarding: true,
              },
            };
          });
        }}
      />

      <SarvamCoachModal
        open={coachOpen}
        onClose={() => setCoachOpen(false)}
        state={state}
        languageCode={languageCode}
        onChangeLanguage={setLanguageCode}
      />

      {toast && (
        <Animated.View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={[styles.toast, { opacity: toastOpacity, bottom: 88 + insets.bottom }]}
        >
          <Text style={styles.toastText}>{toast}</Text>
        </Animated.View>
      )}
    </View>
    </ToastContext.Provider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <WebFrame>
        <ErrorBoundary>
          <SpendShieldApp />
        </ErrorBoundary>
      </WebFrame>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  loader: {
    flex: 1,
    backgroundColor: Colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loaderText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '90%',
    backgroundColor: '#0F172A',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  toastText: {
    color: Colors.cream,
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
  },
});
