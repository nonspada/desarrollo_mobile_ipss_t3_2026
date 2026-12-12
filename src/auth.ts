import * as SecureStore from 'expo-secure-store';
import { ApiError, requestJson } from './api';
import { config } from './config';
import { normalizeEmail } from './sanitize';
import type { User } from './types';

/** Session lives only in the OS keystore (Keychain / Android Keystore), never in AsyncStorage. */
const SESSION_KEY = 'session.v2';
const REFRESH_MARGIN_MS = 60_000;

interface Session {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // epoch ms
  user: User;
}

interface SupabaseAuthResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: { id: string; email?: string };
}

const authUrl = (path: string) => `${config.supabaseUrl}/auth/v1/${path}`;
const apiKeyHeader = () => ({ apikey: config.supabaseAnonKey });

function toSession(data: SupabaseAuthResponse): Session {
  if (!data.access_token || !data.refresh_token || !data.user) throw new Error('CONFIRM_EMAIL');
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    user: { id: data.user.id, email: data.user.email ?? '' },
  };
}

async function saveSession(session: Session): Promise<User> {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
  return session.user;
}

async function readSession(): Promise<Session | null> {
  const raw = await SecureStore.getItemAsync(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Session;
  } catch {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    return null;
  }
}

function credentials(email: string, password: string) {
  const normalized = normalizeEmail(email);
  if (!normalized) throw new Error('INVALID_EMAIL');
  if (password.length < 8) throw new Error('WEAK_PASSWORD');
  return { email: normalized, password };
}

function mapAuthError(error: unknown): Error {
  if (error instanceof ApiError) {
    const code = (error.body as { error_code?: string; code?: string } | null)?.error_code;
    if (code === 'user_already_exists' || code === 'email_exists') return new Error('EMAIL_TAKEN');
    if (code === 'email_not_confirmed') return new Error('CONFIRM_EMAIL');
    if (error.status === 400 || error.status === 401) return new Error('INVALID_CREDENTIALS');
    if (error.status === 429) return new Error('RATE_LIMITED');
  }
  return error instanceof Error ? error : new Error('NETWORK');
}

export async function register(email: string, password: string): Promise<User> {
  try {
    const data = await requestJson<SupabaseAuthResponse>(authUrl('signup'), {
      method: 'POST',
      headers: apiKeyHeader(),
      body: credentials(email, password),
    });
    return saveSession(toSession(data));
  } catch (error) {
    throw mapAuthError(error);
  }
}

export async function login(email: string, password: string): Promise<User> {
  try {
    const data = await requestJson<SupabaseAuthResponse>(authUrl('token?grant_type=password'), {
      method: 'POST',
      headers: apiKeyHeader(),
      body: credentials(email, password),
    });
    return saveSession(toSession(data));
  } catch (error) {
    throw mapAuthError(error);
  }
}

/**
 * Returns a non-expired access token, refreshing it when it is about to expire.
 * If the refresh token is rejected the session is wiped (forced logout).
 */
export async function getAccessToken(): Promise<string | null> {
  const session = await readSession();
  if (!session) return null;
  if (session.expiresAt - Date.now() > REFRESH_MARGIN_MS) return session.accessToken;
  try {
    const data = await requestJson<SupabaseAuthResponse>(authUrl('token?grant_type=refresh_token'), {
      method: 'POST',
      headers: apiKeyHeader(),
      body: { refresh_token: session.refreshToken },
    });
    const refreshed = toSession(data);
    await saveSession(refreshed);
    return refreshed.accessToken;
  } catch (error) {
    if (error instanceof ApiError) await SecureStore.deleteItemAsync(SESSION_KEY);
    return null;
  }
}

/** Revokes the refresh token server-side (best effort) and always clears the local session. */
export async function logout(): Promise<void> {
  const session = await readSession();
  try {
    if (session) {
      await requestJson(authUrl('logout'), {
        method: 'POST',
        headers: { ...apiKeyHeader(), Authorization: `Bearer ${session.accessToken}` },
      });
    }
  } catch {
    // Offline or already-expired token: local cleanup below is what matters.
  } finally {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  }
}

/** Restores the session on app start; an expired, unrefreshable session counts as logged out. */
export async function restoreSession(): Promise<User | null> {
  const session = await readSession();
  if (!session) return null;
  const token = await getAccessToken();
  if (token) return session.user;
  // Offline with an expired token: keep the user in (local data is still theirs), sync will retry.
  return (await readSession())?.user ?? null;
}
