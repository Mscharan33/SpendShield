# Import (CSV and bank SMS)

**Code:** `mobile/src/components/AccountsModal.tsx` (Import tab), `src/lib/finance.ts` (`parseBankStatementCSV`), `src/lib/bankMessages.ts` (`parseBankMessages`)

Open **Accounts, Import** and paste text. Pick the account to import into, review the count, then import.

## Bank statement CSV
Columns: date, description, amount, type. Dates can be `YYYY-MM-DD`, `DD/MM/YYYY` or `DD-MM-YYYY`.

## Bank SMS and UPI alerts
Paste one or many messages (blank line or one per line). The parser, which runs entirely on the phone:
- reads the amount (`Rs.`, `INR`, `₹`);
- decides debit or credit from words like debited, spent, paid, credited, received, refund;
- finds the merchant (`to VPA name@bank`, `at AMAZON`, `from RAHUL`, `Info: ...`);
- finds the date (`27-12-26`, `26-Dec-26`, `25/12/2026`) or uses today;
- guesses a category with `guessCategory`;
- skips OTP and balance-only messages.

Rows already imported into the same account are skipped, so pasting twice does not double count. UPI messages are saved with the UPI payment method.

## Limits
- This is paste-based. The app does not read SMS or notifications by itself yet.
- Bank wording varies. Anything the parser cannot read is left out, and the count shown before import tells the user how many rows it found.

## Auto-capture on app open (Android build only)
**Code:** `mobile/modules/sms-inbox/` (native reader), `src/lib/smsCapture.ts`, `src/components/SmsReviewModal.tsx`

- Profile has an **Auto-capture bank SMS** switch, shown only in an Android build that includes the native reader. Turning it on asks for the Read SMS permission.
- When the app opens, and each time it returns to the front, it reads texts received since the last scan (the first scan looks back one week).
- Only texts from named senders such as `VM-HDFCBK` are read. Personal phone numbers are skipped.
- Each bank text goes through the same parser as pasted messages. The account is matched by the last four digits in the message, else the first bank account.
- New entries appear in a review sheet. Nothing is added until the user confirms, and each row can be unticked.
- Entries already imported are skipped.
- The reader is read-only. Texts never leave the phone.
- Not available on the web, iPhone or Expo Go. Build the APK with `eas build -p android --profile preview`.

## Next steps
Notification capture (GPay, PhonePe, Paytm) and, for live bank data, a licensed Account Aggregator partner.
