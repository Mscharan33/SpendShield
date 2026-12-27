# SpendShield

**Stop Money Leaks. Start Building Dreams.**

SpendShield is an Indian personal finance app designed around the warmth of a traditional **terracotta Gullak** — helping students, freshers, and working professionals track accounts, spot repeat small money leaks, manage UPI AutoPay renewals, maintain a personal Lend & Loan ledger, and save toward meaningful goals.

Built for the **Sarvam AI Year-End Hackathon (Dec 25–30)** · Track: **Resolution 03 — Save More Money**

---

## Features

- **Home Dashboard (`HomeScreen`)** — Terracotta Gullak hero with live available balance, hide/show masking, monthly savings rate, linked bank account pills, 5 thumb-first quick actions, cycling contextual insights, animated Digital Gullak drop preview, SVG donut spending chart (`Day / Week / Month`), app-wise spend grid, and searchable recent transactions.
- **Money Leaks (`LeaksScreen`)** — Weighted category bubbles, 4-month spend trend pill bars, frequent small discretionary leak detection (≤ ₹450), category spike alerts vs. last month, editable monthly budget guardrails, merchant breakdown, and full transaction ledger.
- **Digital Gullak (`GullakScreen`)** — Goal-based virtual savings pockets (`Travel`, `Gadget`, `Gift`, `Safety`, `Education`, `Home`), cumulative savings growth sparkline, animated coin deposit, pause/resume, contribution history, and goal completion tracking.
- **Alerts & AutoPay (`AlertsScreen`)** — Upcoming renewal countdowns, unused subscription warnings (30+ days), AutoPay/mandate tracking, manual cancellation logging, and add/edit reminders.
- **Lend & Loan Ledger (`LendScreen`)** — Separate `Yet to Receive` / `Yet to Repay` ledgers, partial & full repayment tracking, overdue badges, chronological history, and one-tap polite reminder copy to clipboard.
- **Shared Sheets & Onboarding** — Quick Add (`Expense / Income / Transfer` with auto-categorization), Accounts & Wallets (**with CSV bank statement import**), Merchant Detail (`Essential` vs. `Discretionary` toggle), Profile & Settings (demo data / empty state / replay tour), and a 3-slide Welcome Onboarding flow.

---

## Project Structure

```text
SpendShield/
├── mobile/                 # React Native (Expo SDK 52 + TypeScript) app base
│   ├── App.tsx             # Root state, AsyncStorage persistence & navigation
│   ├── assets/             # gullak-hero.jpg
│   └── src/
│       ├── theme.ts        # Indian fintech color palette & shadows
│       ├── types.ts        # Shared domain models
│       ├── data/seed.ts    # Realistic Indian sample data & empty state
│       ├── lib/            # finance.ts, format.ts, storage.ts (AsyncStorage)
│       ├── components/     # BottomNav, BrandIcons, MerchantBadge, ui & modals
│       └── screens/        # Home, Leaks, Gullak, Alerts, Lend
├── src/                    # Original Web app (React 18 + Vite 6 + Tailwind v4)
├── public/                 # Web assets
├── package.json            # Web scripts
└── README.md
```

---

## Hackathon Submission Details

- **Event:** Sarvam AI Year-End Hackathon (Dec 25–30)
- **Track:** Resolution 03 — **Save More Money**
- **GitHub Repo (Public):** https://github.com/Mscharan33/SpendShield
- **Registered Email / Name / Team / Discord:** *(Fill on the leaderboard update form using your Luma registration details)*
- **Live Link:** *(To be added after deployment)*
- **Demo Video:** *(To be added before final submission)*

### Sarvam AI Products

| Sarvam Product | Role in SpendShield | Status |
| --- | --- | --- |
| **Sarvam 105B** | Smart expense parser (`QuickAddModal`) & personalized **Gullak Coach** (`SarvamCoachModal`) via `POST /v1/chat/completions` | ✅ Implemented (`mobile/src/lib/sarvam.ts`) |
| **Mayura / Sarvam Translate** | Multi-language translation across English + 10 Indian languages via `POST /translate` (`mayura:v1`) | ✅ Implemented (`mobile/src/lib/sarvam.ts`) |
| **Saaras (STT)** | Voice expense logging in Indian languages & Hinglish | Planned (Sprint 2) |
| **Bulbul (TTS)** | Spoken AutoPay alerts, leak warnings & savings milestones | Planned (Sprint 2) |
| **Sarvam Prism** | `Essential` vs. `Discretionary` probability classification | Planned (Sprint 2) |
| **Document AI** | Receipt / bill & bank statement extraction | Planned (Sprint 3) |

### Daily Progress Log

- **Dec 25 (Day 1):** Converted full SpendShield web UI to a **React Native (Expo SDK 52 + TypeScript)** app base in `mobile/` (all 5 screens, modals, CSV import, onboarding, AsyncStorage, SVG charts); typecheck passing with 0 errors. Next: wire **Sarvam 105B** & **Mayura / Sarvam Translate**.
- **Dec 26–27 (Days 2–3):** Planned — **Saaras (STT)**, **Bulbul (TTS)**, **Sarvam Prism**
- **Dec 28–30 (Days 4–5):** Planned — **Document AI**, Live Web Deploy, Demo Video & Final Submission

---

## Getting Started

### Mobile App (React Native / Expo)

Prerequisites: **Node.js 18+** (or 20+/24+), **Expo Go** on Android/iOS (or an emulator).

```bash
cd mobile
npm install
npm run typecheck   # Verify TypeScript (0 errors)
npm start           # Start Expo dev server
```

> **Windows PowerShell tip:** If `npm.ps1` is blocked by execution policy, use `npm.cmd` instead (e.g., `npm.cmd install`, `npm.cmd start`).

From the Expo menu:
- Press **`a`** for Android emulator
- Press **`i`** for iOS simulator
- Press **`w`** for web preview
- Scan the QR code with **Expo Go** on your phone

### Web App (Vite)

```bash
npm install
npm run dev         # Starts dev server at http://127.0.0.1:5173
npm run build       # Type-check and production build
```

---

## Environment Variables (Upcoming Sarvam AI Integration)

Never commit your API key. When wiring Sarvam AI endpoints, copy `.env.example` to `.env`:

```env
EXPO_PUBLIC_SARVAM_API_KEY=your_indus_api_key_here
```

Get your key from [Sarvam Indus](https://indus.sarvam.ai/key-management).

---

## Tech Stack

- **Mobile:** React Native, Expo SDK 52, TypeScript, `react-native-svg`, `@react-native-async-storage/async-storage`, `expo-linear-gradient`, `expo-clipboard`, `@expo/vector-icons`
- **Web:** React 18, TypeScript, Vite 6, Tailwind CSS v4, Recharts, Lucide React
- **State & Storage:** Deterministic ledger calculations (`finance.ts`), persisted locally via `AsyncStorage` (mobile) / `localStorage` (web)

---

## Demo

Smart Fill with Sarvam 105B turning "Zomato pe 350 kharch kiye" into a filled expense:

<img src="demo/smart-fill.gif" alt="SpendShield home screen, Smart Fill filling in a 350 rupee Zomato expense, then the Leaks and Gullak screens" width="300">

## Privacy Note

Your ledger is stored **locally on your device** (`AsyncStorage` on mobile, `localStorage` on web). No bank credentials or account logins are required.

The **mobile app's AI features send some of that data to [Sarvam AI](https://www.sarvam.ai/)** when you use them:

| Feature | What is sent |
| --- | --- |
| **Gullak Coach** | Your question, plus a summary of your ledger: your name and profile type, monthly budget, this month's income and spending totals, merchant names for frequent small purchases, savings goal names and targets, and subscription and lend/loan totals |
| **Smart Fill** | The text you type into it |
| **Voice entry** (Saaras) | Your recording of up to 30 seconds |
| **Listen** (Bulbul) | The coach's reply that you ask to hear |
| **Translation** | The coach's reply that you ask to translate |

Nothing is sent to Sarvam unless you use one of these features. The web app has no AI features.
