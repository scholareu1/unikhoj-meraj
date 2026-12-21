import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

const SANITIZED_ENV_KEYS = [
  'RESEND_API_KEY',
  'RESEND_FROM',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'SMTP_FROM',
  'SENDGRID_API_KEY',
  'ADMIN_EMAIL',
  'LEAD_NOTIFICATION_EMAIL',
  'APP_URL',
  'BUSINESS_DOMAIN',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SECRET_KEY',
  'SUPABASE_ANON_KEY',
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
  'ADMIN_SECRET_KEY',
  'GEMINI_API_KEY'
] as const;

export function cleanEnvValue(raw?: string): string {
  if (raw === undefined || raw === null) return '';
  let val = String(raw).trim();
  // Strip accidental surrounding double or single quotes (including repeated quote layers)
  while (
    val.length >= 2 &&
    ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'")))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

export function cleanApiKeyValue(raw?: string): string {
  const val = cleanEnvValue(raw);
  // Strip accidental "Bearer " prefix if copied from an Authorization header
  return val.replace(/^Bearer\s+/i, '').trim();
}

export function isPlaceholderEnvValue(val?: string): boolean {
  const cleaned = cleanEnvValue(val);
  if (!cleaned) return true;
  if (/^<.*>$/.test(cleaned)) return true;
  if (/^(your_|YOUR_|replace_with|your-)/i.test(cleaned)) return true;
  return false;
}

export function sanitizeProcessEnvKeys(
  targetEnv: Record<string, string | undefined> = process.env,
  keys: readonly string[] = SANITIZED_ENV_KEYS
): void {
  for (const key of keys) {
    if (typeof targetEnv[key] === 'string') {
      targetEnv[key] = cleanEnvValue(targetEnv[key]);
    }
  }
}

let _loadedEnvFiles: string[] = [];

/**
 * Loads .env and .env.local cleanly:
 * - .env NEVER overwrites valid runtime process.env values (from AI Studio Secrets / OS).
 * - .env.local (when present) overrides process.env ONLY for non-empty, non-placeholder values.
 * Priority order:
 *   .env.local (valid non-placeholder) > Valid Runtime process.env (AI Studio Secrets) > .env
 */
export function loadEnvironmentFiles(envDir: string = process.cwd()): { loadedFiles: string[] } {
  const loadedFiles: string[] = [];
  const plan: Array<{ filename: string; overrideRuntime: boolean }> = [
    { filename: '.env', overrideRuntime: false },
    { filename: '.env.local', overrideRuntime: true }
  ];

  for (const { filename, overrideRuntime } of plan) {
    const filePath = path.resolve(envDir, filename);
    if (!fs.existsSync(filePath)) continue;
    const parsed = dotenv.parse(fs.readFileSync(filePath));
    for (const [key, rawValue] of Object.entries(parsed)) {
      const cleaned = cleanEnvValue(rawValue);
      if (!cleaned || isPlaceholderEnvValue(cleaned)) {
        continue;
      }
      const existing = cleanEnvValue(process.env[key]);
      if (overrideRuntime || !existing || isPlaceholderEnvValue(existing)) {
        process.env[key] = cleaned;
      }
    }
    loadedFiles.push(filename);
  }

  sanitizeProcessEnvKeys(process.env);
  _loadedEnvFiles = loadedFiles;
  return { loadedFiles };
}

export function getLoadedEnvFiles(): string[] {
  return [..._loadedEnvFiles];
}

export function resolveSupabaseServerConfig(
  env: Record<string, string | undefined> = process.env
): {
  url: string;
  key: string;
  serviceRoleKey: string;
  keyType: 'service_role_secret' | 'anon_publishable' | 'unconfigured';
  isOpaqueSecretKey: boolean;
  configured: boolean;
} {
  const rawUrl =
    cleanEnvValue(env.SUPABASE_URL) ||
    cleanEnvValue(env.VITE_SUPABASE_URL) ||
    cleanEnvValue(env.NEXT_PUBLIC_SUPABASE_URL);
  const url = !isPlaceholderEnvValue(rawUrl) ? rawUrl.replace(/\/+$/, '') : '';

  const rawServiceKey =
    cleanEnvValue(env.SUPABASE_SERVICE_ROLE_KEY) || cleanEnvValue(env.SUPABASE_SECRET_KEY);
  const serviceRoleKey = !isPlaceholderEnvValue(rawServiceKey) ? rawServiceKey : '';

  const rawAnonKey =
    cleanEnvValue(env.VITE_SUPABASE_ANON_KEY) ||
    cleanEnvValue(env.SUPABASE_ANON_KEY) ||
    cleanEnvValue(env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const fallbackAnonKey = !isPlaceholderEnvValue(rawAnonKey) ? rawAnonKey : '';

  const key = serviceRoleKey || fallbackAnonKey;
  const isOpaqueSecretKey = key.startsWith('sb_secret_') || key.startsWith('sb_publishable_');
  const keyType: 'service_role_secret' | 'anon_publishable' | 'unconfigured' = serviceRoleKey
    ? 'service_role_secret'
    : fallbackAnonKey
      ? 'anon_publishable'
      : 'unconfigured';

  return {
    url,
    key,
    serviceRoleKey,
    keyType,
    isOpaqueSecretKey,
    configured: Boolean(url && key)
  };
}

export function validateRequiredEnvVars(
  env: Record<string, string | undefined> = process.env
): { missing: string[]; warnings: string[] } {
  const missing: string[] = [];
  const warnings: string[] = [];

  const supabase = resolveSupabaseServerConfig(env);
  if (!supabase.url) missing.push('SUPABASE_URL');
  if (!supabase.key) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  else if (!supabase.serviceRoleKey) {
    warnings.push('SUPABASE_SERVICE_ROLE_KEY not set; server is falling back to anon key.');
  }

  const geminiKey = cleanEnvValue(env.GEMINI_API_KEY);
  if (isPlaceholderEnvValue(geminiKey)) missing.push('GEMINI_API_KEY');

  const adminEmail =
    cleanEnvValue(env.ADMIN_EMAIL) || cleanEnvValue(env.LEAD_NOTIFICATION_EMAIL);
  if (isPlaceholderEnvValue(adminEmail)) warnings.push('ADMIN_EMAIL');

  const hasResend = !isPlaceholderEnvValue(cleanEnvValue(env.RESEND_API_KEY));
  const hasSmtp = Boolean(
    cleanEnvValue(env.SMTP_HOST) &&
      cleanEnvValue(env.SMTP_USER) &&
      !isPlaceholderEnvValue(cleanEnvValue(env.SMTP_PASS))
  );
  if (!hasResend && !hasSmtp) {
    warnings.push('Email delivery (RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS)');
  }

  return { missing, warnings };
}

/**
 * Builds Supabase REST/Storage headers compatible with both legacy JWT keys (eyJ...)
 * and modern Supabase opaque keys (sb_secret_* / sb_publishable_*).
 * Sending an opaque sb_secret_* key inside `Authorization: Bearer` triggers PostgREST JWT parse errors.
 */
export function buildSupabaseRestHeaders(
  apiKey: string,
  extraHeaders: Record<string, string> = {}
): Record<string, string> {
  const cleanedKey = cleanEnvValue(apiKey);
  const isJwtKey = cleanedKey.split('.').length === 3 && cleanedKey.startsWith('eyJ');
  const headers: Record<string, string> = {
    apikey: cleanedKey,
    ...extraHeaders
  };
  if (isJwtKey) {
    headers.Authorization = `Bearer ${cleanedKey}`;
  }
  return headers;
}

export function getSafeEnvStartupDiagnostics(
  env: Record<string, string | undefined> = process.env
) {
  const resendApiKey = cleanEnvValue(env.RESEND_API_KEY);
  const resendConfigured = !isPlaceholderEnvValue(resendApiKey);

  const smtpHost = cleanEnvValue(env.SMTP_HOST);
  const smtpPort = Number(cleanEnvValue(env.SMTP_PORT)) || 587;
  const smtpUser = cleanEnvValue(env.SMTP_USER);
  const smtpPass = cleanEnvValue(env.SMTP_PASS);
  const isSendGridHost = smtpHost === 'smtp.sendgrid.net';
  const sendGridInvalid =
    isSendGridHost && (smtpUser.toLowerCase() !== 'apikey' || !smtpPass.startsWith('SG.'));
  const smtpConfigured = Boolean(
    smtpHost && smtpUser && !isPlaceholderEnvValue(smtpPass) && !sendGridInvalid
  );

  const supabase = resolveSupabaseServerConfig(env);
  const appUrl =
    cleanEnvValue(env.APP_URL) || cleanEnvValue(env.BUSINESS_DOMAIN) || 'https://unikhoj.com';
  const adminEmail =
    cleanEnvValue(env.ADMIN_EMAIL) || cleanEnvValue(env.LEAD_NOTIFICATION_EMAIL) || '(default)';
  const resendFrom = cleanEnvValue(env.RESEND_FROM) || '"UniKhoj" <no-reply@unikhoj.com>';
  const smtpFrom = cleanEnvValue(env.SMTP_FROM) || resendFrom;

  return {
    loadedEnvFiles: getLoadedEnvFiles(),
    appUrl: appUrl.replace(/\/+$/, ''),
    adminEmail,
    providers: {
      resend: {
        configured: resendConfigured,
        from: resendFrom
      },
      smtp: {
        configured: smtpConfigured,
        host: smtpHost || null,
        port: smtpHost ? smtpPort : null,
        secure: smtpPort === 465,
        from: smtpFrom
      },
      supabase: {
        configured: Boolean(supabase.url && supabase.key),
        url: supabase.url,
        keyMode: supabase.keyType
      }
    }
  };
}

// Execute immediately on module load so subsequent ES module imports read cleaned .env / .env.local values
loadEnvironmentFiles();
