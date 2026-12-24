import Constants from 'expo-constants';
import * as AuthSession from 'expo-auth-session';
import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { config } from './config';
import { sanitizeText } from './sanitize';
import type { User } from './types';

// Closes the in-app browser popup when the redirect lands back in the app (web only; no-op on native).
WebBrowser.maybeCompleteAuthSession();

/**
 * Android opens Custom Tabs in their own task by default, so after Auth0 redirects back to the app
 * the tab ("Found. Redirecting to exp://…") stays alive in the background. The next login/logout
 * then resurfaces that stale tab instead of loading the new URL. In the app's own task, Android
 * clears the tab as soon as the redirect brings the app to the front. Ignored on iOS and web.
 */
const BROWSER_OPTIONS = { createTask: false } as const;

export interface Auth0Session {
  accessToken: string;
  refreshToken: string; // '' when offline_access was not granted: the session ends at expiry
  expiresAt: number; // epoch ms
  user: User;
}

const SCOPES = ['openid', 'profile', 'email', 'offline_access'];

export const isAuth0Configured = () => Boolean(config.auth0Domain && config.auth0ClientId);

const issuer = () => `https://${config.auth0Domain.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;

const discovery = (): AuthSession.DiscoveryDocument => ({
  authorizationEndpoint: `${issuer()}/authorize`,
  tokenEndpoint: `${issuer()}/oauth/token`,
  revocationEndpoint: `${issuer()}/oauth/revoke`,
});

/** mytodos://auth on dev/standalone builds, exp://<host>/--/auth inside Expo Go. */
/**
 * Expo Go (SDK 58) can report an executionEnvironment other than 'storeClient', so makeRedirectUri
 * returns "mytodos://auth", a scheme Expo Go cannot open: the browser stays on Auth0's redirect page.
 * Expo Go always ships expoGoConfig in its manifest, so build its exp:// deep link explicitly.
 * Builds use the "mytodos" scheme from app.json; web uses <origin>/auth.
 */
export function getRedirectUri(): string {
  const host = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  if (Platform.OS !== 'web' && Constants.expoGoConfig && host) return `exp://${host}/--/auth`;
  return AuthSession.makeRedirectUri({ scheme: 'mytodos', path: 'auth' });
}

/** Reads display claims from the ID token. It comes straight from the token endpoint over TLS
 * (code flow), so it is trusted for profile data; authorization relies on the access token,
 * which Supabase verifies against the tenant's JWKS. */
function decodeClaims(jwt: string | undefined): Record<string, unknown> {
  const part = jwt?.split('.')[1];
  if (!part) return {};
  try {
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function toSession(token: AuthSession.TokenResponse, previous?: Auth0Session): Auth0Session {
  const claims = decodeClaims(token.idToken ?? token.accessToken);
  const sub = typeof claims.sub === 'string' ? claims.sub : previous?.user.id;
  if (!sub) throw new Error('AUTH0_ERROR');
  const label = claims.email ?? claims.name ?? claims.nickname;
  return {
    accessToken: token.accessToken,
    // Auth0 rotates refresh tokens; keep the old one if the response omits it.
    refreshToken: token.refreshToken ?? previous?.refreshToken ?? '',
    expiresAt: Date.now() + (token.expiresIn ?? 3600) * 1000,
    user: { id: sub, email: sanitizeText(label, 254) || previous?.user.email || sub },
  };
}

/** Universal Login with Authorization Code + PKCE (state and code_verifier handled by AuthRequest). */
export async function authorize(): Promise<Auth0Session> {
  if (!isAuth0Configured()) throw new Error('AUTH0_NOT_CONFIGURED');
  const redirectUri = getRedirectUri();
  const request = new AuthSession.AuthRequest({
    clientId: config.auth0ClientId,
    redirectUri,
    scopes: SCOPES,
    usePKCE: true,
    responseType: AuthSession.ResponseType.Code,
    extraParams: config.auth0Audience ? { audience: config.auth0Audience } : {},
  });
  const result = await request.promptAsync(discovery(), BROWSER_OPTIONS);
  if (result.type === 'cancel' || result.type === 'dismiss') throw new Error('AUTH_CANCELLED');
  if (result.type !== 'success' || !result.params.code) {
    const reason = result.type === 'error' ? result.params?.error : undefined;
    throw new Error(reason === 'access_denied' ? 'ACCESS_DENIED' : 'AUTH0_ERROR');
  }
  try {
    const token = await AuthSession.exchangeCodeAsync(
      {
        clientId: config.auth0ClientId,
        code: result.params.code,
        redirectUri,
        extraParams: { code_verifier: request.codeVerifier ?? '' },
      },
      discovery()
    );
    return toSession(token);
  } catch (error) {
    throw new Error(error instanceof Error && error.message === 'AUTH0_ERROR' ? 'AUTH0_ERROR' : 'NETWORK');
  }
}

/** Throws INVALID_GRANT when Auth0 rejects the refresh token (revoked/expired): caller logs out. */
export async function refresh(session: Auth0Session): Promise<Auth0Session> {
  if (!session.refreshToken) throw new Error('INVALID_GRANT');
  try {
    const token = await AuthSession.refreshAsync(
      { clientId: config.auth0ClientId, refreshToken: session.refreshToken },
      discovery()
    );
    return toSession(token, session);
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    throw new Error(code === 'invalid_grant' ? 'INVALID_GRANT' : 'NETWORK');
  }
}

/** Revokes the refresh token and clears the Universal Login cookie (best effort, never throws). */
export async function logout(refreshToken: string): Promise<void> {
  if (!isAuth0Configured()) return;
  try {
    if (refreshToken) {
      await AuthSession.revokeAsync(
        { clientId: config.auth0ClientId, token: refreshToken, tokenTypeHint: AuthSession.TokenTypeHint.RefreshToken },
        discovery()
      );
    }
  } catch {
    // Offline: the local session is wiped anyway.
  }
  try {
    const returnTo = getRedirectUri();
    const url = `${issuer()}/v2/logout?client_id=${encodeURIComponent(config.auth0ClientId)}&returnTo=${encodeURIComponent(returnTo)}`;
    if (Platform.OS === 'web') {
      // A popup opened after the awaits above has lost the click's user activation and gets
      // blocked silently, leaving the Auth0 SSO cookie alive. A top-level redirect is never blocked;
      // Auth0 sends the browser back to returnTo (an Allowed Logout URL) with the login screen.
      globalThis.location.assign(url);
      return;
    }
    await WebBrowser.openAuthSessionAsync(url, returnTo, BROWSER_OPTIONS);
  } catch {
    // User closed the browser: the app session is already gone.
  }
}
