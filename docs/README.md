# SpendShield module guide

One short page per part of the mobile app (`mobile/`). Each page says what the module does, where the code lives, and how the data behaves.

| Module | Page | Screen |
|---|---|---|
| Home | [home.md](home.md) | `HomeScreen.tsx` |
| Leaks | [leaks.md](leaks.md) | `LeaksScreen.tsx` |
| Gullak | [gullak.md](gullak.md) | `GullakScreen.tsx` |
| Savings Challenge | [gullak.md](gullak.md#365-day-smart-savings-challenge) | `ChallengeScreen.tsx`, `challenge.ts` |
| Payments | [payments.md](payments.md) | `AlertsScreen.tsx` |
| Lend | [lend.md](lend.md) | `LendScreen.tsx` |
| Profile | [profile.md](profile.md) | `ProfileModal.tsx` (full-screen tab) |
| Import (CSV and bank SMS) | [import.md](import.md) | `AccountsModal.tsx`, `bankMessages.ts` |
| Voice and AI (Sarvam) | [voice-and-ai.md](voice-and-ai.md) | `sarvam.ts`, `QuickAddModal.tsx`, `SarvamCoachModal.tsx` |
| Proxy server | [../server/README.md](../server/README.md) | `server/index.js` |

## How the app fits together

- `App.tsx` holds all data in one state object and saves it to the phone (AsyncStorage). Screens receive the state and call handlers such as `handleSaveTransaction`.
- Money maths lives in `src/lib/finance.ts`. Screens only display what it returns.
- Bottom tabs: Home, Leaks, Gullak, Payments, Lend, Profile. Quick Add, Accounts and Merchant detail open as sheets above the tabs.
- Actions that change data ask for confirmation through `src/lib/confirm.ts` (`confirmAction` for reversible changes, `confirmDestructive` for deletes and resets).
- All data stays on the phone. Only text, audio or questions the user sends to the Sarvam features leave the device.
