import { AESEncryptionKey, AESKeySize, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import * as SecureStore from './secureStore';
import { safeKey } from './sanitize';

const PREFIX = 'v1:';
const keyName = (userId: string) => `enc.key.${safeKey(userId)}`;
const keyCache = new Map<string, AESEncryptionKey>();

/** Per-user AES-256 key, generated once and kept only in the OS keystore. */
async function getKey(userId: string): Promise<AESEncryptionKey> {
  const cached = keyCache.get(userId);
  if (cached) return cached;
  // persistent: on web the key must outlive the tab, like the encrypted tasks it unlocks.
  const stored = await SecureStore.getItem(keyName(userId), { persistent: true });
  let key: AESEncryptionKey;
  if (stored) {
    key = await AESEncryptionKey.import(stored, 'base64');
  } else {
    key = await AESEncryptionKey.generate(AESKeySize.AES256);
    await SecureStore.setItem(keyName(userId), await key.encoded('base64'), { persistent: true });
  }
  keyCache.set(userId, key);
  return key;
}

export const isEncrypted = (payload: string) => payload.startsWith(PREFIX);

/** AES-256-GCM (random IV, auth tag) → "v1:<base64 iv|ciphertext|tag>". */
export async function encryptString(userId: string, plaintext: string): Promise<string> {
  const sealed = await aesEncryptAsync(new TextEncoder().encode(plaintext), await getKey(userId));
  return PREFIX + (await sealed.combined('base64'));
}

/** Throws if the payload was tampered with or encrypted with another user's key. */
export async function decryptString(userId: string, payload: string): Promise<string> {
  const sealed = AESSealedData.fromCombined(payload.slice(PREFIX.length));
  const bytes = await aesDecryptAsync(sealed, await getKey(userId), { output: 'bytes' });
  return new TextDecoder().decode(bytes);
}
