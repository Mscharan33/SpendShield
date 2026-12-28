# SpendShield proxy

A tiny server that sits between the app and Sarvam AI. The app sends requests here with an app token; the server adds the real Sarvam key and forwards them. The key never ships inside the app.

- **No dependencies.** Runs on Node 18 or newer: `node index.js`.
- **Only four routes** are forwarded: `/v1/chat/completions`, `/translate`, `/speech-to-text`, `/text-to-speech`. Everything else returns 404.
- **App token** (`x-app-token` header) is required. A missing or wrong token gets 401 and never reaches Sarvam.
- **Rate limit** per IP (default 30 requests a minute).
- **Nothing is stored.** The log shows only method, path, status and time.
- `GET /health` says whether the server is configured.

## Run it

```bash
cd server
cp .env.example .env      # then fill in SARVAM_API_KEY and APP_TOKEN
node index.js
```

Check it without a real key: `npm test` runs the proxy against a fake Sarvam server.

## Point the app at it

In `mobile/.env`:

```env
EXPO_PUBLIC_API_BASE_URL=https://your-proxy.example.com
EXPO_PUBLIC_APP_TOKEN=the same value as APP_TOKEN
```

When `EXPO_PUBLIC_API_BASE_URL` is set the app uses the proxy and ignores `EXPO_PUBLIC_SARVAM_API_KEY`. Remove the key from `mobile/.env` for builds you share.

On a real phone use an `https` address. For the web build, list the site in `ALLOWED_ORIGINS`, for example `ALLOWED_ORIGINS=http://localhost:8081`.

## Deploy

Any host that runs Node works (Render, Railway, Fly.io, a small VPS). Set the environment variables from `.env.example` in the host's dashboard, use `node index.js` as the start command, and put it behind https.

## What this does and does not protect

- It keeps the **Sarvam key** out of the APK and web bundle, so it cannot be extracted and reused.
- `EXPO_PUBLIC_APP_TOKEN` is still inside the app, so it is not a secret. It blocks casual misuse, can be changed on the server to cut off old builds, and the rate limit caps cost. It is not per-user sign-in.
- For real per-user control, add sign-in to the app and check it here.
