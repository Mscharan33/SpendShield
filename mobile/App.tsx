import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Account,
  AppState,
  CategoryBudget,
  GoalContribution,
  LoanRecord,
  NavTab,
  Repayment,
  SavingsGoal,
  Subscription,
  Transaction,
  TransactionType,
  UserProfile,
} from './src/types';
import { createEmptyState, createSeedState } from './src/data/seed';
import { loadState, saveState } from './src/lib/storage';
import { computeLoanSummary, computeSubscriptionSummary } from './src/lib/finance';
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

function SpendShieldApp() {
  const [state, setState] = useState<AppState | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('home');

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddType, setQuickAddType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);
  const [languageCode, setLanguageCode] = useState('en-IN');
  const [inspectMerchant, setInspectMerchant] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadState().then((loaded) => setState(loaded));
  }, []);

  useEffect(() => {
    if (state) {
      saveState(state);
    }
  }, [state]);

  function showToast(message: string) {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    Animated.timing(toastOpacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    toastTimer.current = setTimeout(() => {
      Animated.timing(toastOpacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => {
        setToast(null);
      });
    }, 2600);
  }

  const subSummary = useMemo(
    () => computeSubscriptionSummary(state?.subscriptions ?? []),
    [state?.subscriptions]
  );
  const loanSummary = useMemo(() => computeLoanSummary(state?.loans ?? []), [state?.loans]);

  if (!state) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={Colors.terracotta} />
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

  function handleAddContribution(goalId: string, contribution: GoalContribution) {
    setState((prev) =>
      prev
        ? {
            ...prev,
            goals: prev.goals.map((g) =>
              g.id === goalId ? { ...g, contributions: [...g.contributions, contribution] } : g
            ),
          }
        : prev
    );
  }

  function handleAddSubscription(sub: Subscription) {
    setState((prev) => (prev ? { ...prev, subscriptions: [sub, ...prev.subscriptions] } : prev));
  }

  function handleUpdateSubscription(sub: Subscription) {
    setState((prev) =>
      prev
        ? { ...prev, subscriptions: prev.subscriptions.map((s) => (s.id === sub.id ? sub : s)) }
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

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {activeTab === 'home' && (
        <HomeScreen
          state={state}
          alertCount={alertBadgeCount}
          onNavigate={setActiveTab}
          onOpenQuickAdd={(defaultType = 'expense') => {
            setEditingTx(null);
            setQuickAddType(defaultType);
            setQuickAddOpen(true);
          }}
          onOpenAccounts={() => setAccountsOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenCoach={() => setCoachOpen(true)}
          onInspectMerchant={setInspectMerchant}
          onEditTransaction={(tx) => {
            setEditingTx(tx);
            setQuickAddOpen(true);
          }}
          onQuickDropGullak={(goalId, contribution, goalName) => {
            handleAddContribution(goalId, contribution);
            showToast(`Dropped ₹${contribution.amount} into ${goalName} Gullak!`);
          }}
        />
      )}

      {activeTab === 'leaks' && (
        <LeaksScreen
          state={state}
          onInspectMerchant={setInspectMerchant}
          onEditTransaction={(tx) => {
            setEditingTx(tx);
            setQuickAddOpen(true);
          }}
          onSaveBudget={handleSaveBudget}
        />
      )}

      {activeTab === 'gullak' && (
        <GullakScreen
          state={state}
          onAddGoal={handleAddGoal}
          onUpdateGoal={handleUpdateGoal}
          onDeleteGoal={handleDeleteGoal}
          onAddContribution={handleAddContribution}
          onToast={showToast}
        />
      )}

      {activeTab === 'alerts' && (
        <AlertsScreen
          state={state}
          onAddSubscription={handleAddSubscription}
          onUpdateSubscription={handleUpdateSubscription}
          onDeleteSubscription={handleDeleteSubscription}
          onToast={showToast}
        />
      )}

      {activeTab === 'lend' && (
        <LendScreen
          state={state}
          onAddLoan={handleAddLoan}
          onDeleteLoan={handleDeleteLoan}
          onAddRepayment={handleAddRepayment}
          onToast={showToast}
        />
      )}

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        alertCount={alertBadgeCount}
        overdueLoanCount={overdueLoanCount}
      />

      <QuickAddModal
        open={quickAddOpen}
        onClose={() => {
          setQuickAddOpen(false);
          setEditingTx(null);
        }}
        accounts={state.accounts}
        defaultType={quickAddType}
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

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        profile={state.profile}
        onUpdateProfile={handleUpdateProfile}
        onOpenAccounts={() => setAccountsOpen(true)}
        onLoadEmptyState={() => {
          setState(createEmptyState(state.profile.name, state.profile.persona));
          showToast('Cleared to empty state');
        }}
        onResetDemoData={() => {
          setState(createSeedState());
          showToast('Restored realistic sample data');
        }}
        onShowOnboarding={() => setOnboardingOpen(true)}
      />

      <OnboardingOverlay
        open={onboardingOpen}
        onFinish={() => setOnboardingOpen(false)}
      />

      <SarvamCoachModal
        open={coachOpen}
        onClose={() => setCoachOpen(false)}
        state={state}
        languageCode={languageCode}
        onChangeLanguage={setLanguageCode}
      />

      {toast && (
        <Animated.View pointerEvents="none" style={[styles.toast, { opacity: toastOpacity }]}>
          <Text style={styles.toastText}>{toast}</Text>
        </Animated.View>
      )}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SpendShieldApp />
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
    color: Colors.terracottaDark,
  },
  toast: {
    position: 'absolute',
    bottom: 96,
    alignSelf: 'center',
    backgroundColor: '#292522',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  toastText: {
    color: Colors.cream,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
