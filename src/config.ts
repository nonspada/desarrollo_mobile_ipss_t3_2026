/**
 * Public runtime config. EXPO_PUBLIC_* values are inlined into the bundle, so only
 * non-secret values belong here (the Supabase anon key is public by design; RLS
 * enforces per-user access server-side).
 */
export const config = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  importUrl: process.env.EXPO_PUBLIC_IMPORT_URL ?? 'https://jsonplaceholder.typicode.com/todos?_limit=10',
};
