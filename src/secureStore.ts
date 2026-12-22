import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Secret storage: OS keystore on native. Browsers have no keystore, so web falls back to
 * sessionStorage (tab-scoped, cleared on close) — weaker by design, see SECURITY_AUDIT.md.
 */
const isWeb = () => Platform.OS === 'web';
const session = (): Storage | undefined => (globalThis as { sessionStorage?: Storage }).sessionStorage;

export async function getItem(key: string): Promise<string | null> {
  return isWeb() ? session()?.getItem(key) ?? null : SecureStore.getItemAsync(key);
}

export async function setItem(key: string, value: string): Promise<void> {
  if (isWeb()) session()?.setItem(key, value);
  else await SecureStore.setItemAsync(key, value);
}

export async function deleteItem(key: string): Promise<void> {
  if (isWeb()) session()?.removeItem(key);
  else await SecureStore.deleteItemAsync(key);
}
