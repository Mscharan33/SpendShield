import { Alert, Platform } from 'react-native';

/** Confirmation for destructive actions. Alert.alert is a no-op on web, so use window.confirm there. */
export function confirmDestructive(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void
) {
  ask(title, message, confirmLabel, onConfirm, 'destructive');
}

/** Confirmation for actions that change data but can be undone, such as pause, edit or mark paid. */
export function confirmAction(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void
) {
  ask(title, message, confirmLabel, onConfirm, 'default');
}

function ask(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
  style: 'default' | 'destructive'
) {
  if (Platform.OS === 'web') {
    const confirmFn = (globalThis as { confirm?: (text: string) => boolean }).confirm;
    if (!confirmFn || confirmFn(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style, onPress: onConfirm },
  ]);
}
