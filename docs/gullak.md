# Gullak (savings goals)

**Code:** `mobile/src/screens/GullakScreen.tsx`, vector pot art in `BrandIcons.tsx` (`GullakArt`)

Goal-based savings pockets.

## What it does
- **Goals:** name, category, target amount, monthly target, deadline, notes.
- **Totals:** total saved, percent of target, and a growth chart for the last months.
- **Add money:** deposit into a goal with a date and note. Asks for confirmation first. Reaching the target marks the goal completed with a celebration toast.
- **History:** every deposit per goal.
- **Pause or resume:** asks for confirmation. A paused goal is skipped by the Home **Add ₹500** button.
- **Edit goal:** asks for confirmation. Changing the target can complete or reopen a goal.
- **Filters:** All, Active, Paused, Completed.

## Notes
- Deposits are bookkeeping inside the app. They do not move money in a bank.
- The saved amount is the sum of a goal's contributions (`computeGoalSaved`).
