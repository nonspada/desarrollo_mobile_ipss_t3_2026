import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Secret storage: OS keystore on native. Browsers have no keystore, so web falls back to Web Storage
 * (weaker by design, see SECURITY_AUDIT.md risk 10):
 * - default: sessionStorage, tab-scoped (session tokens vanish when the tab closes);
 * - persistent: localStorage, for the AES key, which must live as long as the encrypted tasks in
 *   AsyncStorage (localStorage on web). A tab-scoped key made those tasks unreadable after closing.
 */
export interface StoreOptions {
  persistent?: boolean;
}

const isWeb = () => Platform.OS === 'web';
const webStore = ({ persistent }: StoreOptions = {}): Storage | undefined =>
  (globalThis as { sessionStorage?: Storage; localStorage?: Storage })[persistent ? 'localStorage' : 'sessionStorage'];

export async function getItem(key: string, options?: StoreOptions): Promise<string | null> {
  return isWeb() ? webStore(options)?.getItem(key) ?? null : SecureStore.getItemAsync(key);
}

export async function setItem(key: string, value: string, options?: StoreOptions): Promise<void> {
  if (isWeb()) webStore(options)?.setItem(key, value);
  else await SecureStore.setItemAsync(key, value);
}

export async function deleteItem(key: string, options?: StoreOptions): Promise<void> {
  if (isWeb()) webStore(options)?.removeItem(key);
  else await SecureStore.deleteItemAsync(key);
}
