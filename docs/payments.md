# Payments (subscriptions and AutoPay)

**Code:** `mobile/src/screens/AlertsScreen.tsx`

Tracks recurring payments and warns before they are due.

## What it does
- **Summary:** monthly recurring total and active AutoPay count.
- **Warnings:** subscriptions unused for 30 days or more.
- **Tabs:** Active, Upcoming, Auto-Pay, Cancelled.
- **Each payment:** next date with a days-left tag, reminder lead time, AutoPay or manual.
- **Overdue:** missed manual payments show an "Overdue Nd" tag. They stay in Upcoming until handled.
- **Mark paid:** moves the due date to the next cycle (`advanceSubscriptionDate`). It does **not** add an expense. Asks for confirmation.
- **Mark as used:** records today as the last-used date. Asks for confirmation.
- **Log cancel:** records a cancellation request with an optional reference, then it can be confirmed as cancelled once the provider agrees.
- **Add or edit:** name, amount, frequency, next date, account, AutoPay, reminder days. Editing asks for confirmation.

## Notes
- Payment dates roll forward automatically for AutoPay items (`rollForwardSubscriptions`).
