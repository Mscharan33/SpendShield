import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const CASH_REMINDER_ID = 'nightly-cash-checkin';
const CASH_CHANNEL_ID = 'cash-reminders';

export const DEFAULT_CASH_REMINDER_HOUR = 21; // 9:00 PM

export function configureNotificationHandler() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export function formatReminderHour(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const display = h % 12 === 0 ? 12 : h % 12;
  return `${display}:00 ${suffix}`;
}

export async function cancelNightlyCashReminder(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(CASH_REMINDER_ID);
  } catch {
    // Notification may not exist yet.
  }
}

/**
 * Schedules a daily local reminder at the chosen hour (default 9 PM).
 * Returns false if permissions were denied or scheduling is unavailable.
 */
export async function syncNightlyCashReminder(
  enabled: boolean,
  hour: number = DEFAULT_CASH_REMINDER_HOUR
): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await cancelNightlyCashReminder();
  if (!enabled) return true;

  try {
    const existing = await Notifications.getPermissionsAsync();
    let granted = existing.granted;
    if (!granted) {
      const requested = await Notifications.requestPermissionsAsync();
      granted = requested.granted;
    }
    if (!granted) return false;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CASH_CHANNEL_ID, {
        name: 'Cash check-in reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    await Notifications.scheduleNotificationAsync({
      identifier: CASH_REMINDER_ID,
      content: {
        title: 'Any cash spent today?',
        body: 'Tap to log it by voice in 5 seconds before you forget.',
        data: { action: 'cash_checkin' },
        ...(Platform.OS === 'android' ? { channelId: CASH_CHANNEL_ID } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: Math.min(23, Math.max(0, hour)),
        minute: 0,
      },
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Calls onTap when the user taps the nightly cash check-in, whether the app was open or was
 * launched by the tap itself.
 */
export function addCashReminderTapListener(onTap: () => void): () => void {
  if (Platform.OS === 'web') return () => {};
  let active = true;

  const isCashCheckIn = (response: Notifications.NotificationResponse) => {
    const data = response.notification.request.content.data as { action?: string } | undefined;
    return data?.action === 'cash_checkin';
  };
  const handle = (response: Notifications.NotificationResponse) => {
    if (!isCashCheckIn(response)) return;
    // Forget the tap, or the next cold start would replay this old one.
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
    onTap();
  };

  // A tap that launched the app arrives before any listener exists, so ask for it.
  Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      if (active && response) handle(response);
    })
    .catch(() => {});

  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => {
    active = false;
    sub.remove();
  };
}
