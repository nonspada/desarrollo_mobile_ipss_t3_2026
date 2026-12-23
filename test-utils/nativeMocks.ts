/// <reference types="node" />
/**
 * Deterministic JS stand-ins for native modules, shared via
 * jest.mock('expo-crypto', () => require('../test-utils/nativeMocks').expoCrypto) etc.
 * The AES mock uses Node's real AES-256-GCM so tamper/wrong-key cases behave like the device.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

const toBuffer = (input: string | Uint8Array | ArrayBuffer) =>
  typeof input === 'string' ? Buffer.from(input, 'base64') : Buffer.from(input as Uint8Array);

class EncryptionKey {
  constructor(readonly raw: Buffer) {}
  static async generate() {
    return new EncryptionKey(randomBytes(32));
  }
  static async import(value: string, encoding: 'base64' | 'hex') {
    return new EncryptionKey(Buffer.from(value, encoding));
  }
  async encoded(encoding: 'base64' | 'hex') {
    return this.raw.toString(encoding);
  }
}

class SealedData {
  constructor(readonly bytes: Buffer) {}
  static fromCombined(combined: string | Uint8Array) {
    return new SealedData(toBuffer(combined));
  }
  async combined(encoding?: 'base64') {
    return encoding === 'base64' ? this.bytes.toString('base64') : new Uint8Array(this.bytes);
  }
}

export const expoCrypto = {
  AESKeySize: { AES128: 128, AES192: 192, AES256: 256 },
  AESEncryptionKey: EncryptionKey,
  AESSealedData: SealedData,
  aesEncryptAsync: async (plaintext: Uint8Array, key: EncryptionKey) => {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key.raw, iv);
    const body = Buffer.concat([cipher.update(toBuffer(plaintext)), cipher.final()]);
    return new SealedData(Buffer.concat([iv, body, cipher.getAuthTag()]));
  },
  aesDecryptAsync: async (sealed: SealedData, key: EncryptionKey) => {
    const { bytes } = sealed;
    const decipher = createDecipheriv('aes-256-gcm', key.raw, bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(bytes.length - 16));
    return new Uint8Array(Buffer.concat([decipher.update(bytes.subarray(12, bytes.length - 16)), decipher.final()]));
  },
  randomUUID: () => randomBytes(16).toString('hex'),
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_algorithm: string, data: string) => createHash('sha256').update(data).digest('hex'),
};

export function createSecureStoreMock() {
  const store = new Map<string, string>();
  return {
    __store: store,
    setItemAsync: jest.fn(async (key: string, value: string) => void store.set(key, value)),
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    deleteItemAsync: jest.fn(async (key: string) => void store.delete(key)),
  };
}

/**
 * @react-native-community/datetimepicker: the inline (iOS) picker renders as a plain View whose
 * onChange tests fire by hand; the Android dialog API is a jest.fn tests can resolve.
 */
export function dateTimePicker() {
  const { createElement } = require('react');
  return {
    __esModule: true,
    default: (props: Record<string, unknown>) => createElement('View', props),
    DateTimePickerAndroid: { open: jest.fn(), dismiss: jest.fn() },
  };
}
