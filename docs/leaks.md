# Leaks

**Code:** `mobile/src/screens/LeaksScreen.tsx`

Shows where money goes and which small repeat spends add up.

## What it shows
- **Top stats:** non-essential spend this month and an estimate of what could be saved.
- **Tabs:** Patterns, Apps, All Txns.
- **Where money is going:** categories ranked by spend with bars.
- **Monthly spend:** the last four months as bars.
- **Frequent small spends:** repeat discretionary purchases of ₹450 or less (`computeFrequentSmallTransactions`).
- **Spikes:** categories that rose against last month (`computeUnusualIncreases`).
- **Budgets:** monthly category limits, shown as progress bars and alerts (`computeBudgetAlerts`).
- **Apps:** spend per merchant with its logo (`MerchantBadge`).

## Notes
- "Essential" or "Discretionary" is set per merchant in Merchant detail and changes what counts as a leak.
- Transfers between own accounts are not counted as spending.
