import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/** Small vibrations for taps and results. They do nothing on the web. */
function run(fn: () => Promise<void>) {
  if (Platform.OS === 'web') return;
  fn().catch(() => {});
}

export const haptics = {
  /** A light tick for ordinary taps. */
  tap: () => run(() => Haptics.selectionAsync()),
  /** A firmer thump, e.g. starting the microphone. */
  press: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
