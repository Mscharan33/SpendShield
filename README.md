# SpendShield

**Stop Money Leaks. Start Building Dreams.**

SpendShield is an Indian personal finance app built around the **Gullak**, the traditional clay savings pot — helping students, freshers, and working professionals track accounts, spot repeat small money leaks, manage UPI AutoPay renewals, maintain a personal Lend & Loan ledger, and save toward meaningful goals.

Built for the **Sarvam AI Year-End Hackathon (Dec 25–30)** · Track: **Resolution 03 — Save More Money**

---

## Features

- **Home (`HomeScreen`)** — Live balance card with hide/show, account pills, quick actions, month spend vs budget, short insights, Gullak preview with a confirmed **Add ₹500**, recent transactions with real brand logos, and a nightly cash check-in.
- **Leaks (`LeaksScreen`)** — Where money goes by category, 4-month trend, frequent small spends (≤ ₹450), category spikes, budget guardrails, merchant breakdown and the full ledger.
- **Gullak (`GullakScreen`)** — Goal-based savings pockets with a growth chart, deposits, history, pause/resume, edit and goal-reached celebration.
- **365-Day Smart Savings Challenge (`ChallengeScreen`)** — Save ₹1 on day 1, ₹2 on day 2, up to ₹365, for ₹66,795 in a year. A smart plan (default ₹100 a day for the first 120 days) puts the early extra into a Future Savings Fund that pre-funds the hardest year-end days first. Monthly cards, a calendar checklist, a confirmation before every deposit, deposit history with edit and remove, pause and resume, and plain-language insights. All the maths is in one tested module (`mobile/src/lib/challenge.ts`).
- **Payments (`AlertsScreen`)** — Renewal countdowns, unused-subscription warnings, AutoPay tracking, **overdue manual payments with Mark paid**, and cancellation logging.
- **Lend (`LendScreen`)** — "You will get" and "You owe" ledgers, partial and full repayments, overdue badges and one-tap polite reminders.
- **Profile tab (`ProfileModal`)** — Full-screen profile with photo, camera or animated avatar, stats (entries, streak, saved), budget, reminders, export and privacy pages.
- **Voice and AI (Sarvam)** — Smart Fill, voice entry (Saaras), AI coach, translation (Mayura) and spoken replies (Bulbul).
  - **Smart Fill** turns "Zomato pe 350 kharch kiye" into an amount, merchant, category and payment method. It was tested with typed text in English plus 10 Indian languages (Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Odia), including mixed with English, powered by Sarvam AI.
- **Import** — Paste a bank CSV, or paste bank and UPI **SMS alerts**: they are read on the phone into transactions. On an Android build, optional **auto-capture** reads bank texts when the app opens and asks you to review them first.
- **First-run flow** — 4-slide tour, a short setup, and an empty start with a Get started checklist (sample data is optional).
- **Careful by design** — Pause, edit, mark paid, deposits and repayments ask for confirmation. Deletes and resets always do.

More detail for each module is in [`docs/`](docs/README.md). Contributions: see [CONTRIBUTING.md](CONTRIBUTING.md). Licensed under [MIT](LICENSE).

---

## Project Structure

```text
SpendShield/
├── mobile/                 # React Native (Expo SDK 52 + TypeScript) app base
│   ├── App.tsx             # Root state, AsyncStorage persistence & navigation
│   ├── assets/             # icons, splash, merchant logos
│   ├── modules/sms-inbox/  # Android-only native SMS reader
│   ├── scripts/            # export-web.sh (web build for Vercel)
│   └── src/
│       ├── theme.ts        # Blue brand palette
│       ├── types.ts        # Shared domain models
│       ├── data/seed.ts    # Realistic Indian sample data & empty state
│       ├── lib/            # finance.ts, format.ts, storage.ts (AsyncStorage)
│       ├── components/     # BottomNav, BrandIcons, MerchantBadge, ui & modals
│       └── screens/        # Home, Leaks, Gullak, Challenge, Alerts (Payments), Lend
├── server/                 # Small proxy that keeps the Sarvam key off the phone (with tests)
├── docs/                   # One page per module
├── demo/                   # Demo video and GIF
├── src/                    # Original Web app (React 18 + Vite 6 + Tailwind v4)
├── public/                 # Web assets
├── package.json            # Web scripts
├── LICENSE
├── CONTRIBUTING.md
└── README.md
```

---

## Hackathon Submission Details

- **Event:** Sarvam AI Year-End Hackathon (Dec 25–30)
- **Track:** Resolution 03 — **Save More Money**
- **GitHub Repo (Public):** https://github.com/Mscharan33/SpendShield
- **Registered Email / Name / Team / Discord:** *(Fill on the leaderboard update form using your Luma registration details)*
- **Live Link:** https://spendshield-demo.vercel.app
- **Demo Video:** [`demo/spendshield-demo.mp4`](demo/spendshield-demo.mp4) · GIF preview below

### Sarvam AI Products

| Sarvam Product | Role in SpendShield | Status |
| --- | --- | --- |
| **Sarvam 105B** | Smart expense parser (`QuickAddModal`) & personalized **Gullak Coach** (`SarvamCoachModal`) via `POST /v1/chat/completions` | ✅ Implemented (`mobile/src/lib/sarvam.ts`) |
| **Mayura / Sarvam Translate** | Multi-language translation across English + 10 Indian languages via `POST /translate` (`mayura:v1`) | ✅ Implemented (`mobile/src/lib/sarvam.ts`) |
| **Saaras (STT)** | Voice expense logging in Indian languages & Hinglish | ✅ Implemented (`QuickAddModal`) |
| **Bulbul (TTS)** | Spoken coach replies | ✅ Implemented (`SarvamCoachModal`) |
| **Sarvam Prism** | `Essential` vs. `Discretionary` probability classification | Planned (Sprint 2) |
| **Document AI** | Receipt / bill & bank statement extraction | Planned (Sprint 3) |

### Daily Progress Log

- **Dec 25 (Day 1):** Converted full SpendShield web UI to a **React Native (Expo SDK 52 + TypeScript)** app base in `mobile/` (all 5 screens, modals, CSV import, onboarding, AsyncStorage, SVG charts); typecheck passing with 0 errors. Next: wire **Sarvam 105B** & **Mayura / Sarvam Translate**.
- **Dec 26–27 (Days 2–3):** Wired **Saaras (STT)**, **Bulbul (TTS)** and Smart Fill; added the Sarvam proxy in `server/`.
- **Dec 28–30 (Days 4–5):** Added the 365-Day Savings Challenge, bank SMS import, first-run flow, live web demo and demo video. **Sarvam Prism** and **Document AI** are still planned.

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

### Tests

```bash
cd mobile
npm test            # challenge maths + offline Smart Fill parser
cd ../server
npm test            # proxy, against a fake Sarvam server (no key needed)
```

### Web demo build

```bash
cd mobile
npm run export:web  # writes dist/ in a form Vercel serves correctly
```

### Web App (Vite)

The Vite web app is a demo. It includes the 365-Day Challenge (sample data kept in the browser, no real money), but not bank SMS import or the Sarvam AI features, since a browser cannot read SMS.

```bash
npm install
npm run dev         # Starts dev server at http://127.0.0.1:5173
npm run build       # Type-check and production build
```

---

## Environment Variables

Never commit your API key. For a build you share, run the [proxy in `server/`](server/README.md) so the key stays on the server, and set in `mobile/.env`:

```env
EXPO_PUBLIC_API_BASE_URL=https://your-proxy.example.com
EXPO_PUBLIC_APP_TOKEN=the_same_value_as_APP_TOKEN_on_the_server
```

For local development only, you can call Sarvam directly by copying `mobile/.env.example` to `mobile/.env` and setting:

```env
EXPO_PUBLIC_SARVAM_API_KEY=your_indus_api_key_here
```

A key set this way is bundled into the app, so do not ship a build that contains it.

Get your key from [Sarvam Indus](https://indus.sarvam.ai/key-management).

---

## Tech Stack

- **Mobile:** React Native, Expo SDK 52, TypeScript, `react-native-svg`, `expo-image-picker`, `expo-haptics`, `@react-native-async-storage/async-storage`, `expo-linear-gradient`, `expo-clipboard`, `@expo/vector-icons`
- **Web:** React 18, TypeScript, Vite 6, Tailwind CSS v4, Recharts, Lucide React
- **State & Storage:** Deterministic ledger calculations (`finance.ts`), persisted locally via `AsyncStorage` (mobile) / `localStorage` (web)

---

## Demo

**Live demo:** https://spendshield-demo.vercel.app (best on a phone, or any browser: it shows as a phone-sized screen). Tap "Explore with sample data" to see it filled in.

A silent walkthrough of every module: the welcome screen, Home, Smart Fill turning "Zomato pe 350 kharch kiye" into a filled expense, Leaks, Gullak and the 365-day savings challenge, Payments, Lend, Profile, and bank SMS import:

<img src="demo/spendshield-demo.gif" alt="SpendShield demo: welcome, Home, Smart Fill, Leaks, Gullak, 365-day challenge, Payments, Lend, Profile and bank SMS import" width="300">

Full video (about one minute, no sound): [`demo/spendshield-demo.mp4`](demo/spendshield-demo.mp4)

### Build an Android APK

Bank SMS auto-capture needs a native build (it does not run in Expo Go or on the web):

```bash
cd mobile
npx eas-cli login
npx eas-cli build -p android --profile preview
```

## Roadmap: what comes next

These are ideas for after the hackathon. None of them is built yet, so please read them as plans, not features.

- **Bank SMS auto-capture, beta.** A first version exists on Android (a local Kotlin module that reads bank texts on the phone). It still needs testing on real devices and across more Indian bank formats before it is ready.
- **Hosted proxy for everyone.** The Sarvam key already stays on a small server, not in the app. The next step is making it production-ready with per-user limits and sign-in, so a public release cannot be abused.
- **One-tap UPI AutoPay cancel.** Today the app flags unused subscriptions and lets you log a cancellation. The plan is a guided flow that takes you straight to the right place in your UPI app to cancel.
- **Wider language testing.** Test voice entry in every supported language, and add spoken replies in the user's own language.
- **Smarter savings nudges.** Suggest the daily amount for the 365-day challenge from the user's real spending, and send a gentle reminder when a day is missed.

## Privacy Note

Your ledger is stored **locally on your device** (`AsyncStorage` on mobile, `localStorage` on web). No bank credentials or account logins are required.

The **mobile app's AI features send some of that data to [Sarvam AI](https://www.sarvam.ai/)** when you use them:

| Feature | What is sent |
| --- | --- |
| **Gullak Coach** | Your question, plus a summary of your ledger: your name and profile type, monthly budget, this month's income and spending totals, merchant names for frequent small purchases, savings goal names and targets, and subscription and lend/loan totals |
| **Smart Fill** | The text you type into it |
| **Voice entry** (Saaras) | Your recording of up to 30 seconds |
| **Listen** (Bulbul) | The coach's reply that you ask to hear |
| **Translation** (Mayura) | The coach's reply that you ask to translate |

**Bank SMS** is read on the phone only. The text of those messages is never uploaded, and nothing is added to your ledger until you review it.

Nothing is sent to Sarvam unless you use one of these features. The web app has no AI features.
