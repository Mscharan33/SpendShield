import { requireOptionalNativeModule } from 'expo-modules-core';

export interface RawSms {
  address: string;
  body: string;
  /** Milliseconds since 1970. */
  date: number;
}

interface SmsInboxNative {
  readInbox(sinceMs: number, limit: number): Promise<RawSms[]>;
}

/** Null on the web, iOS and Expo Go, where the native code is not part of the app. */
const native = requireOptionalNativeModule<SmsInboxNative>('SmsInbox');

export const isSmsInboxAvailable = native !== null;

export async function readInbox(sinceMs: number, limit = 200): Promise<RawSms[]> {
  if (!native) return [];
  return native.readInbox(sinceMs, limit);
}
