jest.mock('../src/config', () => ({
  config: {
    supabaseUrl: 'https://demo.supabase.co',
    supabaseAnonKey: 'anon',
    importUrl: '',
    auth0Domain: 'tenant.us.auth0.com',
    auth0ClientId: 'client-123',
    auth0Audience: 'https://api.mytodos',
  },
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

// Default: not Expo Go (dev build/production), so makeRedirectUri decides.
const mockConstants: { expoConfig: { hostUri?: string }; expoGoConfig: object | null } = { expoConfig: {}, expoGoConfig: null };
jest.mock('expo-constants', () => ({
  __esModule: true,
  get default() {
    return mockConstants; // read lazily: jest.mock factories are hoisted above this const
  },
}));

const mockPrompt = jest.fn();
jest.mock('expo-auth-session', () => ({
  ResponseType: { Code: 'code' },
  TokenTypeHint: { RefreshToken: 'refresh_token' },
  makeRedirectUri: jest.fn(() => 'mytodos://auth'),
  AuthRequest: jest.fn().mockImplementation((options: unknown) => ({
    options,
    codeVerifier: 'verifier-xyz',
    promptAsync: mockPrompt,
  })),
  exchangeCodeAsync: jest.fn(),
  refreshAsync: jest.fn(),
  revokeAsync: jest.fn(),
}));

jest.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: jest.fn(),
  openAuthSessionAsync: jest.fn().mockResolvedValue({ type: 'success' }),
}));

import * as AuthSession from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import * as auth from '../src/auth';
import * as auth0 from '../src/auth0';
import { safeKey } from '../src/sanitize';

const secureStore = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const exchange = AuthSession.exchangeCodeAsync as jest.Mock;
const refreshMock = AuthSession.refreshAsync as jest.Mock;
const revoke = AuthSession.revokeAsync as jest.Mock;
const openBrowser = WebBrowser.openAuthSessionAsync as jest.Mock;

const b64url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const idToken = (claims: object) => `${b64url({ alg: 'RS256' })}.${b64url(claims)}.sig`;
const tokenResponse = (overrides: object = {}) => ({
  accessToken: 'auth0-access-1',
  refreshToken: 'auth0-refresh-1',
  idToken: idToken({ sub: 'auth0|abc123', email: 'ana@example.com' }),
  expiresIn: 3600,
  ...overrides,
});
const storedSession = () => JSON.parse(secureStore.get('session.v2') ?? 'null');

beforeEach(() => {
  secureStore.clear();
  jest.clearAllMocks();
  openBrowser.mockResolvedValue({ type: 'success' });
});

describe('auth.loginWithAuth0', () => {
  it('runs Authorization Code + PKCE with the audience and stores tokens only in SecureStore', async () => {
    mockPrompt.mockResolvedValue({ type: 'success', params: { code: 'code-1', state: 's' } });
    exchange.mockResolvedValue(tokenResponse());

    const user = await auth.loginWithAuth0();

    expect(user).toEqual({ id: 'auth0|abc123', email: 'ana@example.com' });
    const requestOptions = (AuthSession.AuthRequest as unknown as jest.Mock).mock.calls[0][0];
    expect(requestOptions).toMatchObject({
      clientId: 'client-123',
      usePKCE: true,
      responseType: 'code',
      extraParams: { audience: 'https://api.mytodos' },
    });
    expect(requestOptions.scopes).toContain('offline_access');
    expect(mockPrompt).toHaveBeenCalledWith(
      expect.objectContaining({ authorizationEndpoint: 'https://tenant.us.auth0.com/authorize' }),
      { createTask: false } // keeps the Android Custom Tab in the app's task so it closes on redirect
    );
    expect(exchange).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'code-1', extraParams: { code_verifier: 'verifier-xyz' } }),
      expect.objectContaining({ tokenEndpoint: 'https://tenant.us.auth0.com/oauth/token' })
    );
    expect(storedSession()).toMatchObject({
      provider: 'auth0',
      accessToken: 'auth0-access-1',
      refreshToken: 'auth0-refresh-1',
    });
  });

  it.each([
    [{ type: 'cancel' }, 'AUTH_CANCELLED'],
    [{ type: 'dismiss' }, 'AUTH_CANCELLED'],
    [{ type: 'error', params: { error: 'access_denied' } }, 'ACCESS_DENIED'],
    [{ type: 'error', params: { error: 'server_error' } }, 'AUTH0_ERROR'],
  ])('maps prompt result %p to %s without storing a session', async (result, code) => {
    mockPrompt.mockResolvedValue(result);

    await expect(auth.loginWithAuth0()).rejects.toThrow(code);
    expect(exchange).not.toHaveBeenCalled();
    expect(secureStore.size).toBe(0);
  });

  it('reports NETWORK when the code exchange fails', async () => {
    mockPrompt.mockResolvedValue({ type: 'success', params: { code: 'code-1' } });
    exchange.mockRejectedValue(new TypeError('Network request failed'));

    await expect(auth.loginWithAuth0()).rejects.toThrow('NETWORK');
    expect(secureStore.size).toBe(0);
  });
});

describe('Auth0 session lifecycle', () => {
  const seed = (expiresInMs: number, refreshToken = 'auth0-refresh-1') =>
    secureStore.set(
      'session.v2',
      JSON.stringify({
        provider: 'auth0',
        accessToken: 'old-access',
        refreshToken,
        expiresAt: Date.now() + expiresInMs,
        user: { id: 'auth0|abc123', email: 'ana@example.com' },
      })
    );

  it('returns the stored token while it is still valid', async () => {
    seed(10 * 60_000);
    await expect(auth.getAccessToken()).resolves.toBe('old-access');
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('refreshes an expiring token and keeps the rotated refresh token', async () => {
    seed(1_000);
    refreshMock.mockResolvedValue(tokenResponse({ accessToken: 'new-access', refreshToken: 'auth0-refresh-2' }));

    await expect(auth.getAccessToken()).resolves.toBe('new-access');
    expect(storedSession()).toMatchObject({ provider: 'auth0', refreshToken: 'auth0-refresh-2' });
  });

  it('shares one refresh between concurrent callers (rotation would reject the second)', async () => {
    seed(1_000);
    let release: (value: unknown) => void = () => undefined;
    refreshMock.mockReturnValue(new Promise((resolve) => (release = resolve)));

    const first = auth.getAccessToken();
    const second = auth.getAccessToken();
    await new Promise((r) => setTimeout(r, 0));
    release(tokenResponse({ accessToken: 'new-access', refreshToken: 'auth0-refresh-2' }));

    await expect(Promise.all([first, second])).resolves.toEqual(['new-access', 'new-access']);
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(secureStore.has('session.v2')).toBe(true);
  });

  it('wipes the session when Auth0 rejects the refresh token', async () => {
    seed(1_000);
    refreshMock.mockRejectedValue(Object.assign(new Error('expired'), { code: 'invalid_grant' }));

    await expect(auth.getAccessToken()).resolves.toBeNull();
    expect(secureStore.has('session.v2')).toBe(false);
  });

  it('keeps the session when the refresh fails offline (sync retries later)', async () => {
    seed(1_000);
    refreshMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(auth.getAccessToken()).resolves.toBeNull();
    expect(secureStore.has('session.v2')).toBe(true);
  });

  it('logout clears the local session, revokes the refresh token and ends the Auth0 SSO session', async () => {
    seed(10 * 60_000);
    revoke.mockRejectedValue(new Error('offline'));

    await auth.logout();

    expect(secureStore.has('session.v2')).toBe(false);
    expect(revoke).toHaveBeenCalledWith(
      expect.objectContaining({ token: 'auth0-refresh-1', tokenTypeHint: 'refresh_token' }),
      expect.anything()
    );
    expect(openBrowser.mock.calls[0][0]).toMatch(
      /^https:\/\/tenant\.us\.auth0\.com\/v2\/logout\?client_id=client-123&returnTo=mytodos%3A%2F%2Fauth$/
    );
    // Without this, Android resurfaces the stale login tab ("Found. Redirecting…") instead of logging out.
    expect(openBrowser.mock.calls[0][2]).toEqual({ createTask: false });
  });
});

describe('Auth0 logout on web', () => {
  it('redirects the page to /v2/logout instead of opening a popup the browser would block', async () => {
    const { Platform } = jest.requireActual<typeof import('react-native')>('react-native');
    jest.replaceProperty(Platform, 'OS', 'web');
    const assign = jest.fn();
    const original = Object.getOwnPropertyDescriptor(globalThis, 'location');
    Object.defineProperty(globalThis, 'location', { value: { assign }, configurable: true });
    try {
      await auth0.logout('auth0-refresh-1');
      expect(assign).toHaveBeenCalledWith(expect.stringMatching(/^https:\/\/tenant\.us\.auth0\.com\/v2\/logout\?client_id=client-123&returnTo=/));
      expect(openBrowser).not.toHaveBeenCalled();
    } finally {
      if (original) Object.defineProperty(globalThis, 'location', original);
      else delete (globalThis as { location?: unknown }).location;
      jest.restoreAllMocks();
    }
  });
});

describe('safeKey', () => {
  it('keeps Supabase uuids and makes Auth0 ids SecureStore-safe', () => {
    expect(safeKey('1b4e28ba-2fa1-11d2-883f-0016d3cca427')).toBe('1b4e28ba-2fa1-11d2-883f-0016d3cca427');
    expect(safeKey('auth0|abc123')).toBe('auth0_abc123');
  });
});

describe('getRedirectUri', () => {
  afterEach(() => {
    mockConstants.expoConfig = {};
    mockConstants.expoGoConfig = null;
  });

  it('builds the exp:// deep link in Expo Go even if makeRedirectUri returns the custom scheme', () => {
    mockConstants.expoConfig = { hostUri: '192.168.1.20:8081' };
    mockConstants.expoGoConfig = { developer: { tool: 'expo-cli' } };
    expect(auth0.getRedirectUri()).toBe('exp://192.168.1.20:8081/--/auth');
  });

  it('uses the app scheme outside Expo Go', () => {
    mockConstants.expoConfig = { hostUri: '192.168.1.20:8081' };
    expect(auth0.getRedirectUri()).toBe('mytodos://auth');
  });
});
