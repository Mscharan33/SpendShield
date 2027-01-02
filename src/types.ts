export type NavTab = 'home' | 'leaks' | 'gullak' | 'alerts' | 'lend';

export type AccountType = 'bank' | 'cash' | 'wallet';

export type AccountPurpose =
  | 'Salary'
  | 'Daily UPI'
  | 'Savings'
  | 'Pocket Money'
  | 'Cash Wallet'
  | 'Bills & Mandates';

export interface Account {
  id: string;
  name: string;
  institution: string;
  lastFour?: string;
  type: AccountType;
  purpose: AccountPurpose;
  openingBalance: number;
  color: string;
  isPrimary?: boolean;
  notes?: string;
}

export type TransactionType = 'expense' | 'income' | 'transfer';

export type ExpenseCategory =
  | 'Food & Dining'
  | 'Groceries'
  | 'Transport'
  | 'Shopping'
  | 'Subscriptions'
  | 'Bills & Utilities'
  | 'Rent & Housing'
  | 'Health'
  | 'Education'
  | 'Entertainment'
  | 'Personal Care'
  | 'Travel'
  | 'Miscellaneous';

export type IncomeCategory =
  | 'Salary'
  | 'Pocket Money'
  | 'Freelance'
  | 'Refund'
  | 'Interest'
  | 'Gift'
  | 'Other Income';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  merchant: string;
  category: string;
  accountId: string;
  toAccountId?: string; // only when type === 'transfer'
  note?: string;
  isNecessary?: boolean; // prevents mislabelling essentials as waste
  paymentMethod?: 'UPI' | 'Card' | 'Cash' | 'NetBanking' | 'Auto-Pay' | 'Wallet';
  imported?: boolean;
}

export interface CategoryBudget {
  category: ExpenseCategory;
  limit: number;
}

export type GoalStatus = 'active' | 'paused' | 'completed';

export interface GoalContribution {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
  sourceAccountId?: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  category: 'Travel' | 'Gadget' | 'Gift' | 'Safety' | 'Education' | 'Home' | 'Custom';
  targetAmount: number;
  deadline: string; // YYYY-MM-DD
  monthlyTarget: number;
  status: GoalStatus;
  createdAt: string;
  notes?: string;
  contributions: GoalContribution[];
}

export type SubscriptionFrequency = 'monthly' | 'quarterly' | 'yearly' | 'weekly';

export type SubscriptionStatus =
  | 'active'
  | 'paused'
  | 'expired'
  | 'cancellation_requested'
  | 'cancelled';

export interface Subscription {
  id: string;
  name: string;
  category: string;
  amount: number;
  frequency: SubscriptionFrequency;
  nextPaymentDate: string; // YYYY-MM-DD
  paymentAccountId: string;
  isAutoPay: boolean;
  mandateType?: 'UPI AutoPay' | 'Card Mandate' | 'e-NACH' | 'Manual';
  status: SubscriptionStatus;
  reminderDaysBefore: number;
  lastUsedDate?: string; // helps flag unused/forgotten subscriptions
  cancellationRequestedDate?: string;
  cancellationReference?: string;
  notes?: string;
}

export type LoanDirection = 'lent' | 'borrowed';

export interface Repayment {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  paymentMethod: 'UPI' | 'Cash' | 'Bank Transfer' | 'Card';
  note?: string;
}

export interface LoanRecord {
  id: string;
  direction: LoanDirection;
  personName: string;
  relationship: 'Friend' | 'Colleague' | 'Relative' | 'Flatmate' | 'Other';
  amount: number;
  date: string; // YYYY-MM-DD
  expectedRepaymentDate: string; // YYYY-MM-DD
  purpose: string;
  paymentMethod: 'UPI' | 'Cash' | 'Bank Transfer' | 'Card';
  accountId?: string;
  repayments: Repayment[];
  notes?: string;
}

export type ComputedLoanStatus = 'fully_paid' | 'partially_paid' | 'pending' | 'overdue';

export type UserPersona = 'IT Employee' | 'Fresher' | 'College Student' | 'Working Professional';

export interface CashReminderSettings {
  enabled: boolean;
  hour: number; // 0-23, default 21 (9 PM)
  lastDismissedDate?: string; // YYYY-MM-DD
}

export interface UserProfile {
  name: string;
  persona: UserPersona;
  monthlyIncomeEstimate: number;
  monthlyBudget: number;
  hasCompletedOnboarding: boolean;
  joinedDate: string;
  cashReminder?: CashReminderSettings;
}

export interface AppState {
  version: number;
  profile: UserProfile;
  accounts: Account[];
  transactions: Transaction[];
  budgets: CategoryBudget[];
  goals: SavingsGoal[];
  subscriptions: Subscription[];
  loans: LoanRecord[];
  /** The 365-day Smart Savings Challenge (demo data in the web app). */
  challenge?: SavingsChallenge;
}

/** One confirmed deposit into the 365-day challenge. */
export interface ChallengeDeposit {
  id: string;
  amount: number; // whole rupees
  date: string; // YYYY-MM-DD
  /** Challenge day (1-365) this deposit was confirmed for. */
  day?: number;
  note?: string;
}

export interface SavingsChallenge {
  id: string;
  startDate: string; // YYYY-MM-DD, day 1
  status: 'active' | 'paused';
  pausedOn?: string;
  planDaily: number;
  planDays: number;
  deposits: ChallengeDeposit[];
  createdAt: string;
}
