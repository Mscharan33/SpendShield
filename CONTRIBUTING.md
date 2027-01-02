# Contributing to SpendShield

Thanks for helping. The app lives in `mobile/` (Expo + TypeScript); see [docs/README.md](docs/README.md) for how it fits together.

## Set up

```bash
cd mobile
npm install
npm start
```

## Before you open a pull request

```bash
cd mobile && npm run typecheck && npm test
cd ../server && npm test
```

All three must pass.

## Guidelines

- Keep money maths in `mobile/src/lib/` (`finance.ts`, `challenge.ts`), not in screens.
- Anything that changes or deletes data asks first, using `src/lib/confirm.ts`.
- Never commit API keys. `.env` files are gitignored; use `.env.example` for new variables.
- New module or behaviour change: update the matching page in `docs/`.
- Anything that sends user data to Sarvam must be listed in the README Privacy Note.
