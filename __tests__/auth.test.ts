jest.mock('../src/config', () => ({
  config: { supabaseUrl: 'https://demo.supabase.co', supabaseAnonKey: 'anon', importUrl: '' },
}));

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    __store: store,
    setItemAsync: jest.fn(async (key: string, value: string) => void store.set(key, value)),
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    deleteItemAsync: jest.fn(async (key: string) => void store.delete(key)),
  };
});

import * as SecureStore from 'expo-secure-store';
import * as auth from '../src/auth';

const secureStore = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

const reply = (status: number, body: unknown) =>
  Promise.resolve({ ok: status < 400, status, text: async () => JSON.stringify(body) });
const sessionBody = (token = 'access-1', expiresIn = 3600) => ({
  access_token: token,
  refresh_token: 'refresh-1',
  expires_in: expiresIn,
  user: { id: 'user-1', email: 'ana@example.com' },
});

beforeEach(() => {
  secureStore.clear();
  fetchMock.mockReset();
});

describe('auth.login', () => {
  it('stores the session only in SecureStore and never the password', async () => {
    fetchMock.mockReturnValue(reply(200, sessionBody()));

    const user = await auth.login(' Ana@Example.com ', 'secreta123');

    expect(user).toEqual({ id: 'user-1', email: 'ana@example.com' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://demo.supabase.co/auth/v1/token?grant_type=password');
    expect(JSON.parse(init.body)).toEqual({ email: 'ana@example.com', password: 'secreta123' });
    const stored = [...secureStore.values()].join();
    expect(stored).toContain('access-1');
    expect(stored).not.toContain('secreta123');
  });

  it('maps a 400 to a generic INVALID_CREDENTIALS error (no user enumeration)', async () => {
    fetchMock.mockReturnValue(reply(400, { error_code: 'invalid_credentials' }));
    await expect(auth.login('ana@example.com', 'wrongpass')).rejects.toThrow('INVALID_CREDENTIALS');
  });

  it('validates input before hitting the network', async () => {
    await expect(auth.login('not-an-email', 'secreta123')).rejects.toThrow('INVALID_EMAIL');
    await expect(auth.login('ana@example.com', 'short')).rejects.toThrow('WEAK_PASSWORD');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('auth.register', () => {
  it('reports EMAIL_TAKEN for an existing account', async () => {
    fetchMock.mockReturnValue(reply(422, { error_code: 'user_already_exists' }));
    await expect(auth.register('ana@example.com', 'secreta123')).rejects.toThrow('EMAIL_TAKEN');
  });

  it('asks for email confirmation when Supabase returns no session', async () => {
    fetchMock.mockReturnValue(reply(200, { id: 'user-1', email: 'ana@example.com' }));
    await expect(auth.register('ana@example.com', 'secreta123')).rejects.toThrow('CONFIRM_EMAIL');
  });
});

describe('session handling', () => {
  it('returns the cached token while it is fresh', async () => {
    fetchMock.mockReturnValue(reply(200, sessionBody()));
    await auth.login('ana@example.com', 'secreta123');

    expect(await auth.getAccessToken()).toBe('access-1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('refreshes an expiring token', async () => {
    fetchMock.mockReturnValueOnce(reply(200, sessionBody('access-1', 10)));
    await auth.login('ana@example.com', 'secreta123');
    fetchMock.mockReturnValueOnce(reply(200, sessionBody('access-2')));

    expect(await auth.getAccessToken()).toBe('access-2');
    expect(fetchMock.mock.calls[1][0]).toContain('grant_type=refresh_token');
  });

  it('logs out when the refresh token is rejected (expired session)', async () => {
    fetchMock.mockReturnValueOnce(reply(200, sessionBody('access-1', 10)));
    await auth.login('ana@example.com', 'secreta123');
    fetchMock.mockReturnValueOnce(reply(401, {}));

    expect(await auth.restoreSession()).toBeNull();
    expect(secureStore.size).toBe(0);
  });

  it('keeps the user signed in when offline with an expired token', async () => {
    fetchMock.mockReturnValueOnce(reply(200, sessionBody('access-1', 10)));
    await auth.login('ana@example.com', 'secreta123');
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));

    expect(await auth.restoreSession()).toEqual({ id: 'user-1', email: 'ana@example.com' });
  });

  it('logout clears the local session even if the server is unreachable', async () => {
    fetchMock.mockReturnValueOnce(reply(200, sessionBody()));
    await auth.login('ana@example.com', 'secreta123');
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));

    await auth.logout();

    expect(secureStore.size).toBe(0);
    expect(await auth.restoreSession()).toBeNull();
  });
});
