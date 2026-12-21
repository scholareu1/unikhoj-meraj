import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Browser-safe Supabase credentials strictly from environment variables (no hardcoded fallbacks)
const envObj =
  (typeof import.meta !== 'undefined' && (import.meta as any).env) ||
  (typeof process !== 'undefined' ? process.env : {}) ||
  {};

export const SUPABASE_URL: string = String(
  envObj.VITE_SUPABASE_URL ||
    envObj.NEXT_PUBLIC_SUPABASE_URL ||
    envObj.SUPABASE_URL ||
    ''
).trim();

export const SUPABASE_KEY: string = String(
  envObj.VITE_SUPABASE_ANON_KEY ||
    envObj.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    envObj.SUPABASE_ANON_KEY ||
    ''
).trim();

export const CUSTOM_SMTP_SENDER = 'noreply@meraj.com.np';
export const CUSTOM_SMTP_HOST = 'smtp.sendgrid.net';
export const CUSTOM_SMTP_PORT = 587;

// Validate that browser-safe Supabase credentials are configured
export const isSupabaseConfigured = (): boolean => {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_KEY &&
      SUPABASE_URL.startsWith('https://') &&
      !SUPABASE_KEY.startsWith('sb_secret_') &&
      !SUPABASE_URL.includes('unconfigured.invalid')
  );
};

if (!isSupabaseConfigured()) {
  console.warn(
    '[Supabase] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Configure environment variables to enable cloud sync.'
  );
}

// Singleton Supabase client instance (uses an inert sentinel only if unconfigured so the SPA does not crash on load)
const _supabaseSingleton: SupabaseClient = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : createClient('https://unconfigured.invalid', 'unconfigured-anon-key', {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });

export const supabase: SupabaseClient = _supabaseSingleton;

export const getSupabase = (): SupabaseClient => _supabaseSingleton;
