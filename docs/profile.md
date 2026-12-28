# Profile

**Code:** `mobile/src/components/ProfileModal.tsx` (a full-screen tab, despite the file name), `Avatar` in `ui.tsx`, `src/lib/photo.ts`

## Main screen
A blue card with the user's picture, name, profile type, member-since month, and three stats: Entries, Day streak and Saved. Below it, a settings list:

| Row | Opens |
|---|---|
| Monthly budget | Change the budget (asks for confirmation) |
| Nightly cash check-in | On/off switch and reminder time (8 to 11 PM) |
| Linked accounts | Accounts sheet |
| Export my data (CSV) | Share sheet with all transactions |
| Replay welcome tour | The onboarding slides |
| Data and reset | Restore sample data, or clear everything (both ask first) |
| About and privacy | What stays on the phone and what goes to Sarvam |

## Edit profile
- **Picture:** choose a photo from the gallery, take one with the camera (phones only), or pick an animated emoji avatar. **Use initials** goes back to the default.
- Name, avatar colour, profile type, optional email and mobile (both validated).
- Photos are copied into the app's own folder and old ones are deleted when replaced.

## Notes
- Nothing here is sent anywhere. Email and mobile are only used inside the app.
