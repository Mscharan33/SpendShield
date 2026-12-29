# Gullak (savings goals)

**Code:** `mobile/src/screens/GullakScreen.tsx`, `mobile/src/screens/ChallengeScreen.tsx`, `mobile/src/lib/challenge.ts`, vector pot art in `BrandIcons.tsx` (`GullakArt`)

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

## 365-Day Smart Savings Challenge

A card at the top of Gullak opens the challenge. Save ₹1 on day 1, ₹2 on day 2, up to ₹365 on day 365: ₹66,795 in total.

- **Smart plan:** by default save ₹100 a day for the first 120 days. That is more than the early days need, so the extra goes to a **Future Savings Fund**. For a 1 January start the plan table is Jan +₹2,604, Feb +₹1,526, Mar +₹775, Apr −₹165, a total surplus of ₹4,740.
- **How money is counted:** every confirmed deposit goes into one pot. Days that have started are paid from it in order. What is left is the fund. The fund pre-funds the year-end days (day 305 onward, November and December for a 1 January start), earliest day first. Money is never counted twice, and the fund shrinks by itself if later days need it.
- **Checklist:** twelve month cards, each opening a calendar. A day is Completed, Pre-funded or Pending, and overdue days are outlined. Tap a day to confirm a deposit. Only one confirmed deposit per day.
- **Safeguards:** every deposit asks for confirmation, repeated amounts on a date are flagged, and a deposit cannot take the total past ₹66,795.
- **History:** every deposit, with edit and remove.
- **Pause or resume:** pausing freezes the day count. Resuming moves the start date on by the days away, so no day is lost.
- **Insights:** short lines such as "You are ahead of your savings schedule by ₹55", written from fixed rules over the numbers (no AI model is involved).

## Notes on the challenge
- The rules live in `mobile/src/lib/challenge.ts` with no screen code. Run the 16 checks with `node --experimental-strip-types --no-warnings src/lib/challenge.test.mjs` from `mobile/`.
- It is saved with the rest of the app data on the phone (`AppState.challenge`).
