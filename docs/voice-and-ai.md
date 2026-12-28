# Voice and AI (Sarvam)

**Code:** `mobile/src/lib/sarvam.ts`, `src/lib/audio.ts`, `src/components/QuickAddModal.tsx`, `src/components/SarvamCoachModal.tsx`

Needs `EXPO_PUBLIC_SARVAM_API_KEY` in `mobile/.env` (gitignored). Without it these features show a hint instead of working.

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
The API key is bundled into the app build, so a public release needs a small backend that holds the key. Rotate the key after the hackathon.
