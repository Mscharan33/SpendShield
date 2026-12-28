# Home

**Code:** `mobile/src/screens/HomeScreen.tsx`

The first tab: where the user sees money at a glance and adds entries.

## What it shows
- **Header:** avatar (opens the Profile tab), greeting, Coach chat button, alerts bell.
- **Balance card:** total across all accounts, with a hide/show eye and a pill per account. Amounts count up when they change.
- **Quick actions:** Expense, Income, Transfer, Lend. These open Quick Add or the Lend tab.
- **This month:** spent, income and a budget bar against the monthly budget set in Profile.
- **Insights:** short tips from `generateContextualInsight` (for example, cut food spends, payments due, money to come back).
- **Gullak preview:** total saved and an **Add ₹500** button that asks for confirmation, then animates a coin drop.
- **Recent transactions:** grouped by day with brand logos, filter pills (All, Spent, Received), and **Show more** pagination.
- **Nightly cash check-in card:** appears when the user has the reminder on, to log forgotten cash spends.

## First run
A new user sees a **Get started** checklist and empty states instead of sample data. Sample data is available from Profile, Data and reset.

## Notes
- Tapping a transaction opens it for editing in Quick Add. Saving asks for confirmation.
- Tapping a merchant opens Merchant detail, where it can be marked Essential or Discretionary.
