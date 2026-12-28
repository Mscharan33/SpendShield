# Lend and borrow

**Code:** `mobile/src/screens/LendScreen.tsx`

A personal ledger of money lent to or borrowed from people.

## What it does
- **Top card:** "You will get" and "You owe" totals.
- **Record:** a new loan with person, amount, purpose, date, expected repayment date and direction (lent or borrowed).
- **Filters and search:** All, Pending, Partial, Overdue, Settled, plus person or purpose search.
- **Each loan:** original, repaid and balance amounts, status badge, due dates.
- **Record repayment:** partial or full. Cannot exceed the balance. Asks for confirmation and says when it settles the loan.
- **Ledger:** every repayment on a loan.
- **Copy reminder:** copies a polite message to the clipboard to send to the person.
- **Delete:** asks for confirmation.

## Notes
- Status (pending, partial, overdue, settled) is computed from repayments and dates (`computeLoanStatus`).
