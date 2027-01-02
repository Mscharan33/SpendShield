import React, { useEffect, useMemo, useState } from 'react';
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
} from './types';
import { createEmptyState, createSeedState } from './data/seed';
import { loadState, saveState } from './lib/storage';
import { computeLoanSummary, computeSubscriptionSummary } from './lib/finance';
import { todayISO } from './lib/format';
import { BottomNav } from './components/BottomNav';
import { QuickAddSheet } from './components/QuickAddSheet';
import { AccountsSheet } from './components/AccountsSheet';
import { MerchantDetailSheet } from './components/MerchantDetailSheet';
import { ProfileSheet } from './components/ProfileSheet';
import { OnboardingOverlay } from './components/OnboardingOverlay';
import { HomeScreen } from './screens/HomeScreen';
import { LeaksScreen } from './screens/LeaksScreen';
import { GullakScreen } from './screens/GullakScreen';
import { AlertsScreen } from './screens/AlertsScreen';
import { LendScreen } from './screens/LendScreen';
import { confirmAction } from './lib/confirm';

export function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [activeTab, setActiveTab] = useState<NavTab>('home');

  // Shared overlays / sheets
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddType, setQuickAddType] = useState<TransactionType>('expense');
  const [quickAddPaymentMethod, setQuickAddPaymentMethod] =
    useState<Transaction['paymentMethod']>();
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [inspectMerchant, setInspectMerchant] = useState<string | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }

  function handleSelectTab(tab: NavTab) {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Badge counts computed deterministically
  const subSummary = useMemo(
    () => computeSubscriptionSummary(state.subscriptions),
    [state.subscriptions]
  );
  const loanSummary = useMemo(() => computeLoanSummary(state.loans), [state.loans]);
  const alertBadgeCount = subSummary.upcoming.length + subSummary.unused.length;
  const overdueLoanCount = loanSummary.overdueLentCount + loanSummary.overdueBorrowedCount;

  // ---------- CRUD HANDLERS ----------
  function handleSaveTransaction(tx: Transaction) {
    setState((prev) => {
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
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== txId),
    }));
    showToast('Transaction deleted');
    setEditingTx(null);
  }

  function handleToggleNecessary(tx: Transaction) {
    const next = !tx.isNecessary;
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === tx.id ? { ...t, isNecessary: next } : t
      ),
    }));
    showToast(next ? 'Marked as essential need' : 'Marked as discretionary');
  }

  function handleSaveBudget(budget: CategoryBudget) {
    setState((prev) => {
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
    setState((prev) => ({ ...prev, accounts: [...prev.accounts, acc] }));
  }

  function handleDeleteAccount(id: string) {
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((a) => a.id !== id),
    }));
  }

  function handleImportTransactions(txs: Transaction[]) {
    setState((prev) => ({
      ...prev,
      transactions: [...txs, ...prev.transactions],
    }));
  }

  function handleAddGoal(goal: SavingsGoal) {
    setState((prev) => ({ ...prev, goals: [goal, ...prev.goals] }));
  }

  function handleUpdateGoal(goal: SavingsGoal) {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === goal.id ? goal : g)),
    }));
  }

  function handleDeleteGoal(goalId: string) {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== goalId),
    }));
  }

  function handleAddContribution(goalId: string, contribution: GoalContribution) {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? { ...g, contributions: [...g.contributions, contribution] }
          : g
      ),
    }));
  }

  function handleAddSubscription(sub: Subscription) {
    setState((prev) => ({ ...prev, subscriptions: [sub, ...prev.subscriptions] }));
  }

  function handleUpdateSubscription(sub: Subscription) {
    setState((prev) => ({
      ...prev,
      subscriptions: prev.subscriptions.map((s) => (s.id === sub.id ? sub : s)),
    }));
  }

  function handleDeleteSubscription(id: string) {
    setState((prev) => ({
      ...prev,
      subscriptions: prev.subscriptions.filter((s) => s.id !== id),
    }));
  }

  function handleAddLoan(loan: LoanRecord) {
    setState((prev) => ({ ...prev, loans: [loan, ...prev.loans] }));
  }

  function handleDeleteLoan(loanId: string) {
    setState((prev) => ({
      ...prev,
      loans: prev.loans.filter((l) => l.id !== loanId),
    }));
  }

  function handleAddRepayment(loanId: string, repayment: Repayment) {
    setState((prev) => ({
      ...prev,
      loans: prev.loans.map((l) =>
        l.id === loanId ? { ...l, repayments: [...l.repayments, repayment] } : l
      ),
    }));
  }

  function handleUpdateProfile(profile: UserProfile) {
    setState((prev) => ({ ...prev, profile }));
    showToast('Profile saved');
  }

  function handleDismissCashReminder() {
    const today = todayISO();
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        cashReminder: {
          enabled: prev.profile.cashReminder?.enabled ?? true,
          hour: prev.profile.cashReminder?.hour ?? 21,
          lastDismissedDate: today,
        },
      },
    }));
    showToast('Got it — we will check again tomorrow night');
  }

  return (
    <div className="min-h-dvh flex justify-center overflow-x-hidden">
      <div className="w-full max-w-[460px] min-h-dvh bg-[#F4F6F9] sm:border-x sm:border-[#DBDEE3] sm:shadow-[0_0_50px_-20px_rgba(15,23,42,0.18)] flex flex-col relative">
        {/* Scrollable screen canvas */}
        <main className="flex-1 px-4 pt-2 pb-28 w-full min-w-0">
          {activeTab === 'home' && (
            <HomeScreen
              state={state}
              alertCount={alertBadgeCount}
              onNavigate={handleSelectTab}
              onOpenQuickAdd={(defaultType = 'expense', defaultPaymentMethod) => {
                setEditingTx(null);
                setQuickAddType(defaultType);
                setQuickAddPaymentMethod(defaultPaymentMethod);
                setQuickAddOpen(true);
              }}
              onDismissCashReminder={handleDismissCashReminder}
              onOpenAccounts={() => setAccountsOpen(true)}
              onOpenProfile={() => setProfileOpen(true)}
              onInspectMerchant={(m) => setInspectMerchant(m)}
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
              onInspectMerchant={(m) => setInspectMerchant(m)}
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
              onChallengeChange={(next) => setState((prev) => ({ ...prev, challenge: next }))}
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
        </main>

        {/* Fixed 5-item bottom navigation */}
        <BottomNav
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          alertCount={alertBadgeCount}
          overdueLoanCount={overdueLoanCount}
        />

        {/* Shared Interactive Sheets */}
        <QuickAddSheet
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

        <AccountsSheet
          open={accountsOpen}
          onClose={() => setAccountsOpen(false)}
          state={state}
          onAddAccount={handleAddAccount}
          onDeleteAccount={handleDeleteAccount}
          onImportTransactions={handleImportTransactions}
          onToast={showToast}
        />

        <MerchantDetailSheet
          merchant={inspectMerchant}
          onClose={() => setInspectMerchant(null)}
          state={state}
          onToggleNecessary={handleToggleNecessary}
        />

        <ProfileSheet
          open={profileOpen}
          onClose={() => setProfileOpen(false)}
          profile={state.profile}
          onUpdateProfile={handleUpdateProfile}
          onOpenAccounts={() => setAccountsOpen(true)}
          onLoadEmptyState={() => {
            if (!confirmAction('Clear all data?', 'Every account, entry and goal is removed.')) return;
            setState(createEmptyState(state.profile.name, state.profile.persona));
            showToast('Cleared to empty state preview');
          }}
          onResetDemoData={() => {
            if (!confirmAction('Restore sample data?', 'Your current data is replaced.')) return;
            setState(createSeedState());
            showToast('Restored realistic sample data');
          }}
          onShowOnboarding={() => setOnboardingOpen(true)}
        />

        <OnboardingOverlay
          open={onboardingOpen}
          onFinish={() => setOnboardingOpen(false)}
        />

        {/* Toast confirmation */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 max-w-[360px] px-4 py-2.5 rounded-full bg-[#0F172A] text-[#F2F5FF] text-[12.5px] font-semibold shadow-[0_10px_24px_-6px_rgba(41,37,34,0.45)] animate-toast-in whitespace-nowrap"
          >
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
