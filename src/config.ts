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
  auth0ClientId: process.env.EXPO_PUBLIC_AUTH0_CLIENT_ID ?? '',
  // API identifier: makes Auth0 issue a JWT access token that Supabase Third-Party Auth can verify.
  auth0Audience: process.env.EXPO_PUBLIC_AUTH0_AUDIENCE ?? '',
  importUrl: process.env.EXPO_PUBLIC_IMPORT_URL ?? 'https://jsonplaceholder.typicode.com/todos?_limit=10',
};
