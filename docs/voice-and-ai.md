# Voice and AI (Sarvam)

**Code:** `mobile/src/lib/sarvam.ts`, `src/lib/audio.ts`, `src/components/QuickAddModal.tsx`, `src/components/SarvamCoachModal.tsx`

Needs either the proxy (`EXPO_PUBLIC_API_BASE_URL` and `EXPO_PUBLIC_APP_TOKEN`, see [`server/`](../server/README.md)) or, for local development, `EXPO_PUBLIC_SARVAM_API_KEY` in `mobile/.env` (gitignored). Without either, these features show a hint instead of working.

| Feature | Sarvam product | Where |
|---|---|---|
| Smart Fill: type "chai 40 cash" and the form fills | Chat (`sarvam-105b`) | Quick Add |
| Voice entry: tap the mic and speak | Saaras speech-to-text | Quick Add |
| Coach: ask about spending in your own words | Chat | Coach button on Home |
| Translate coach replies to Indian languages | Mayura | Coach |
| Spoken replies | Bulbul text-to-speech | Coach |

## What leaves the phone
Only what the user chooses to send: the typed Smart Fill text, a voice recording, or a coach question with a short summary of their ledger. Nothing else.

## Known limit
With the proxy, the Sarvam key stays on the server. A build that uses `EXPO_PUBLIC_SARVAM_API_KEY` carries the key inside the app, so use that only for local development. Rotate the key after the hackathon.
