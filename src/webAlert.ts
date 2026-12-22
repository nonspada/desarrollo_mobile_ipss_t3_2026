import { Alert, Platform, type AlertButton } from 'react-native';

/**
 * react-native-web ships Alert.alert as a no-op, which would silently skip delete
 * confirmations and error notices. On web, map it to the browser's native dialogs:
 * one non-cancel button → window.alert; otherwise window.confirm runs the last
 * non-cancel button on OK and the cancel button on Cancel.
 */
export function webAlert(title: string, message?: string, buttons: AlertButton[] = []): void {
  const text = [title, message].filter(Boolean).join('\n\n');
  const cancel = buttons.find((b) => b.style === 'cancel');
  const actions = buttons.filter((b) => b !== cancel);
  if (!cancel || actions.length === 0) {
    globalThis.alert?.(text);
    (actions[0] ?? cancel)?.onPress?.();
    return;
  }
  if (globalThis.confirm?.(text)) actions[actions.length - 1].onPress?.();
  else cancel.onPress?.();
}

if (Platform.OS === 'web') Alert.alert = webAlert;
