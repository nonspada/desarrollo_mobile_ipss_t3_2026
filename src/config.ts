import { Platform } from 'react-native';

/**
 * Public runtime config. EXPO_PUBLIC_* values are inlined into the bundle, so only
 * non-secret values belong here (the Supabase anon key is public by design; RLS
 * enforces per-user access server-side).
 */
export const config = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  // Auth0 (Universal Login + PKCE). Domain without https://, e.g. my-tenant.us.auth0.com.
  auth0Domain: process.env.EXPO_PUBLIC_AUTH0_DOMAIN ?? '',
  // The browser exchanges the code from JavaScript, which needs CORS/Allowed Web Origins: Auth0 offers
  // those on a Single Page Application, not on the Native app the phone uses. Web falls back to the
  // native client when no SPA client is configured.
  auth0ClientId:
    (Platform.OS === 'web' && process.env.EXPO_PUBLIC_AUTH0_WEB_CLIENT_ID) ||
    process.env.EXPO_PUBLIC_AUTH0_CLIENT_ID ||
    '',
  // API identifier: makes Auth0 issue a JWT access token that Supabase Third-Party Auth can verify.
  auth0Audience: process.env.EXPO_PUBLIC_AUTH0_AUDIENCE ?? '',
  importUrl: process.env.EXPO_PUBLIC_IMPORT_URL ?? 'https://jsonplaceholder.typicode.com/todos?_limit=10',
};
