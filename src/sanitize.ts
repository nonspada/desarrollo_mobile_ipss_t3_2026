const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Trims, strips control characters and caps length of free text before persisting or sending it. */
export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(CONTROL_CHARS, '').trim().slice(0, maxLength);
}

export const TITLE_MAX = 120;
export const DESCRIPTION_MAX = 1000;

export function normalizeEmail(value: string): string | null {
  const email = sanitizeText(value, 254).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

/**
 * Maps a user id to a filesystem/SecureStore-safe token. Supabase ids (uuid) pass through
 * unchanged; Auth0 ids like "auth0|abc" become "auth0_abc".
 */
export const safeKey = (id: string) => id.replace(/[^A-Za-z0-9._-]/g, '_');
