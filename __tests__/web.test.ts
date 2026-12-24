// Expo Web fallbacks: run with Platform.OS forced to 'web' (no browser needed).
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'blob:http://localhost/photo' }] })),
}));
jest.mock('expo-file-system', () => ({
  Directory: jest.fn(() => {
    throw new Error('expo-file-system is native-only');
  }),
  File: jest.fn(),
  Paths: {},
}));

import * as NativeSecureStore from 'expo-secure-store';
import { Alert, Linking, Platform } from 'react-native';
import { showPermissionAlert } from '../src/permissions';
import { capturePhoto } from '../src/photos';
import * as store from '../src/secureStore';
import { webAlert } from '../src/webAlert';

class MemoryStorage {
  private data = new Map<string, string>();
  getItem = (k: string) => this.data.get(k) ?? null;
  setItem = (k: string, v: string) => void this.data.set(k, v);
  removeItem = (k: string) => void this.data.delete(k);
}

beforeEach(() => {
  jest.replaceProperty(Platform, 'OS', 'web');
  (globalThis as { sessionStorage?: unknown }).sessionStorage = new MemoryStorage();
  (globalThis as { localStorage?: unknown }).localStorage = new MemoryStorage();
});

afterEach(() => {
  jest.restoreAllMocks();
  delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

describe('secureStore on web', () => {

  it('uses sessionStorage and never touches the native keystore', async () => {
    await store.setItem('session', 'token');
    expect(await store.getItem('session')).toBe('token');
    await store.deleteItem('session');
    expect(await store.getItem('session')).toBeNull();
    expect(NativeSecureStore.setItemAsync).not.toHaveBeenCalled();
    expect(NativeSecureStore.getItemAsync).not.toHaveBeenCalled();
  });

  it('keeps persistent items (the AES key) in localStorage so they outlive the tab', async () => {
    await store.setItem('enc.key.u', 'k1', { persistent: true });
    (globalThis as { sessionStorage?: unknown }).sessionStorage = new MemoryStorage(); // tab closed
    expect(await store.getItem('enc.key.u', { persistent: true })).toBe('k1');
    expect(await store.getItem('enc.key.u')).toBeNull();
  });

  it('returns null instead of crashing when sessionStorage is unavailable', async () => {
    delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
    await expect(store.setItem('k', 'v')).resolves.toBeUndefined();
    expect(await store.getItem('k')).toBeNull();
  });
});

describe('webAlert', () => {

  it('runs the destructive action only when the browser confirm is accepted', () => {
    const onDelete = jest.fn();
    const onCancel = jest.fn();
    const buttons = [
      { text: 'Cancelar', style: 'cancel' as const, onPress: onCancel },
      { text: 'Eliminar', style: 'destructive' as const, onPress: onDelete },
    ];
    globalThis.confirm = jest.fn(() => false);
    webAlert('Eliminar evento', '¿Seguro?', buttons);
    expect(globalThis.confirm).toHaveBeenCalledWith('Eliminar evento\n\n¿Seguro?');
    expect(onDelete).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalled();

    globalThis.confirm = jest.fn(() => true);
    webAlert('Eliminar evento', '¿Seguro?', buttons);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('uses window.alert for plain notices', () => {
    globalThis.alert = jest.fn();
    webAlert('Sesión expirada', 'Vuelve a iniciar sesión.');
    expect(globalThis.alert).toHaveBeenCalledWith('Sesión expirada\n\nVuelve a iniciar sesión.');
  });
});

describe('Auth0 client on web', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });
  // isolateModules gets a fresh react-native, so the platform is set inside the isolated registry.
  const loadClientId = (os: 'web' | 'android' = 'web') => {
    let id = '';
    jest.isolateModules(() => {
      require('react-native').Platform.OS = os;
      id = require('../src/config').config.auth0ClientId;
    });
    return id;
  };

  it('uses the Single Page Application client in the browser', () => {
    process.env.EXPO_PUBLIC_AUTH0_CLIENT_ID = 'native-client';
    process.env.EXPO_PUBLIC_AUTH0_WEB_CLIENT_ID = 'spa-client';
    expect(loadClientId()).toBe('spa-client');
  });

  it('falls back to the native client when no web client is set', () => {
    process.env.EXPO_PUBLIC_AUTH0_CLIENT_ID = 'native-client';
    delete process.env.EXPO_PUBLIC_AUTH0_WEB_CLIENT_ID;
    expect(loadClientId()).toBe('native-client');
  });

  it('keeps the native client on the phone even if a web client exists', () => {
    process.env.EXPO_PUBLIC_AUTH0_CLIENT_ID = 'native-client';
    process.env.EXPO_PUBLIC_AUTH0_WEB_CLIENT_ID = 'spa-client';
    expect(loadClientId('android')).toBe('native-client');
  });
});

describe('native-only features on web', () => {
  it('omits "Abrir ajustes" from permission alerts', () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const openSettings = jest.spyOn(Linking, 'openSettings');
    showPermissionAlert('camera');
    const [, message, buttons] = alertSpy.mock.calls[0];
    expect(message).toContain('permisos del sitio');
    expect(buttons?.map((b) => b.text)).toEqual(['Entendido']);
    expect(openSettings).not.toHaveBeenCalled();
  });

  it('keeps the browser photo URI without using the file system', async () => {
    await expect(capturePhoto('auth0|abc', 'camera')).resolves.toEqual({ status: 'ok', uri: 'blob:http://localhost/photo' });
  });
});
