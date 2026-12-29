import { PermissionsAndroid, Platform } from 'react-native';
import { Account, Transaction } from '../types';
import { ParsedCSVRow } from './finance';
import { parseBankMessages } from './bankMessages';
import { isSmsInboxAvailable, readInbox } from '../../modules/sms-inbox';

export interface SmsDraft {
  id: string;
  accountId: string;
  row: ParsedCSVRow;
  /** When the message arrived, in milliseconds. */
  receivedAt: number;
}

/** True only inside an Android build that includes the native reader (not Expo Go, iOS or web). */
export const canReadSms = Platform.OS === 'android' && isSmsInboxAvailable;

/** Asks Android for permission to read texts. Returns whether it was granted. */
export async function requestSmsPermission(): Promise<boolean> {
  if (!canReadSms) return false;
  const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_SMS, {
    title: 'Read bank messages',
    message:
      'SpendShield reads bank and UPI alerts on this phone to suggest entries for you to review. Messages are never uploaded.',
    buttonPositive: 'Allow',
    buttonNegative: 'Not now',
  });
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

export async function hasSmsPermission(): Promise<boolean> {
  if (!canReadSms) return false;
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
}

/**
 * Bank texts come from named senders such as VM-HDFCBK, AD-ICICIT-S, or JX-SBIUPI-T
 * (TRAI DLT headers add a -S/-T/-P/-G suffix). Personal phone numbers are never read.
 */
export function isBankSender(address: string): boolean {
  const a = address.trim();
  if (!a || /^\+?\d[\d\s-]*$/.test(a)) return false;
  return /^[A-Z0-9]{2}-[A-Z0-9]{3,12}(?:-[A-Z0-9])?$/i.test(a) || /^[A-Z][A-Z0-9]{4,12}$/i.test(a);
}

function localISO(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Picks the account whose last four digits appear in the message, else the first bank account. */
function matchAccount(message: string, accounts: Account[]): string | undefined {
  const m = message.match(/(?:a\/c|acct?|account|card)[^\d]{0,14}(\d{4})\b/i);
  if (m) {
    const hit = accounts.find((a) => a.lastFour === m[1]);
    if (hit) return hit.id;
  }
  return (accounts.find((a) => a.type === 'bank') ?? accounts[0])?.id;
}

const keyOf = (t: { type: string; date: string; amount: number; merchant: string }) =>
  `${t.type}|${t.date}|${t.amount}|${t.merchant.toLowerCase()}`;

/**
 * Reads bank texts received after `sinceMs` and returns entries that are not in the ledger yet.
 * Everything is parsed on the phone.
 */
export async function scanBankSms(
  sinceMs: number,
  accounts: Account[],
  existing: Transaction[],
  makeId: () => string
): Promise<SmsDraft[]> {
  if (!canReadSms || accounts.length === 0) return [];
  const inbox = await readInbox(sinceMs, 300);
  const seen = new Map<string, number>();
  for (const t of existing) {
    if (!t.imported) continue;
    seen.set(`${t.accountId}|${keyOf(t)}`, (seen.get(`${t.accountId}|${keyOf(t)}`) ?? 0) + 1);
  }
  const drafts: SmsDraft[] = [];
  for (const sms of [...inbox].reverse()) {
    if (!isBankSender(sms.address)) continue;
    const accountId = matchAccount(sms.body, accounts);
    if (!accountId) continue;
    for (const row of parseBankMessages(sms.body, localISO(sms.date))) {
      const k = `${accountId}|${keyOf(row)}`;
      const left = seen.get(k) ?? 0;
      if (left > 0) {
        seen.set(k, left - 1);
        continue;
      }
      drafts.push({ id: makeId(), accountId, row, receivedAt: sms.date });
    }
  }
  return drafts;
}
