// Supabase Edge Function: admin-auth
// Secure server-side admin authentication reading credentials strictly from Deno.env
// Required Supabase Secrets:
//   ADMIN_USERNAME
//   ADMIN_PASSWORD
//   ADMIN_SESSION_SECRET (32+ random characters)
//   ALLOWED_ORIGINS (optional comma-separated origins, e.g. https://www.uniquekhoj.com)

const enc = new TextEncoder();

interface RateRecord {
  count: number;
  lockUntil: number;
}

const attemptsByIp = new Map<string, RateRecord>();
const MAX_FAILED_ATTEMPTS = 5;
const COOLDOWN_MS = 60 * 1000;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function getCorsHeaders(req: Request): HeadersInit {
  const origin = req.headers.get('origin') || '';
  const allowedRaw = Deno.env.get('ALLOWED_ORIGINS') || 'https://www.uniquekhoj.com,https://uniquekhoj.com';
  const allowed = allowedRaw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const allowOrigin = allowed.includes(origin) ? origin : allowed[0] || '';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Cache-Control': 'no-store'
  };
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function sha256Bytes(input: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(input));
  return new Uint8Array(digest);
}

async function timingSafeEqualStrings(a: string, b: string): Promise<boolean> {
  const [da, db] = await Promise.all([sha256Bytes(a), sha256Bytes(b)]);
  let diff = da.length ^ db.length;
  for (let i = 0; i < Math.min(da.length, db.length); i++) {
    diff |= da[i] ^ db[i];
  }
  return diff === 0;
}

async function signPayload(payloadB64: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payloadB64));
  return toBase64Url(new Uint8Array(sig));
}

async function issueSignedToken(username: string, secret: string): Promise<{ token: string; expiresAt: string }> {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = {
    sub: username,
    role: 'owner',
    iat: Date.now(),
    exp
  };
  const payloadB64 = toBase64Url(enc.encode(JSON.stringify(payload)));
  const sig = await signPayload(payloadB64, secret);
  return {
    token: `${payloadB64}.${sig}`,
    expiresAt: new Date(exp).toISOString()
  };
}

async function verifySignedToken(token: string, secret: string): Promise<{ valid: boolean; user?: { username: string; role: string } }> {
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [payloadB64, sigB64] = parts;
  const expectedSig = await signPayload(payloadB64, secret);
  if (!(await timingSafeEqualStrings(sigB64, expectedSig))) return { valid: false };
  try {
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadB64)));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return { valid: false };
    }
    return { valid: true, user: { username: String(parsed.sub || 'admin'), role: String(parsed.role || 'owner') } };
  } catch {
    return { valid: false };
  }
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ success: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  const configuredUsername = (Deno.env.get('ADMIN_USERNAME') || '').trim();
  const configuredPassword = Deno.env.get('ADMIN_PASSWORD') || '';
  const sessionSecret = (Deno.env.get('ADMIN_SESSION_SECRET') || Deno.env.get('ADMIN_SECRET_KEY') || '').trim();

  if (!configuredUsername || !configuredPassword || !sessionSecret) {
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Admin authentication secrets are not configured in Edge Function environment.'
      }),
      { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || 'login');

  if (action === 'verify') {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : String(body?.token || '').trim();
    if (!token) {
      return new Response(JSON.stringify({ success: false, authenticated: false }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
    const result = await verifySignedToken(token, sessionSecret);
    return new Response(
      JSON.stringify({ success: result.valid, authenticated: result.valid, user: result.user || null }),
      { status: result.valid ? 200 : 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  if (action === 'logout') {
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  // Login flow with 60-second cooldown after 5 consecutive failed attempts
  const ip = (req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || 'unknown').split(',')[0].trim();
  const now = Date.now();
  const existingRate = attemptsByIp.get(ip);
  if (existingRate && existingRate.lockUntil > now) {
    const retryAfterSeconds = Math.ceil((existingRate.lockUntil - now) / 1000);
    return new Response(
      JSON.stringify({
        success: false,
        error: `Too many failed attempts. Try again in ${retryAfterSeconds}s.`,
        retryAfterSeconds
      }),
      {
        status: 429,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          'Retry-After': String(retryAfterSeconds)
        }
      }
    );
  }

  const submittedUsername = String(body?.username || '').trim();
  const submittedPassword = String(body?.password || '');

  const [userMatch, passMatch] = await Promise.all([
    timingSafeEqualStrings(submittedUsername, configuredUsername),
    timingSafeEqualStrings(submittedPassword, configuredPassword)
  ]);

  if (!userMatch || !passMatch) {
    const nextCount = existingRate && existingRate.lockUntil <= now && existingRate.count < MAX_FAILED_ATTEMPTS
      ? existingRate.count + 1
      : 1;
    const isLocked = nextCount >= MAX_FAILED_ATTEMPTS;
    attemptsByIp.set(ip, {
      count: isLocked ? MAX_FAILED_ATTEMPTS : nextCount,
      lockUntil: isLocked ? now + COOLDOWN_MS : 0
    });
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Invalid Admin ID or Password',
        attemptsRemaining: Math.max(0, MAX_FAILED_ATTEMPTS - nextCount),
        retryAfterSeconds: isLocked ? 60 : 0
      }),
      { status: isLocked ? 429 : 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  attemptsByIp.delete(ip);
  const session = await issueSignedToken(configuredUsername, sessionSecret);

  return new Response(
    JSON.stringify({
      success: true,
      token: session.token,
      expiresAt: session.expiresAt,
      user: { username: configuredUsername, role: 'owner', name: 'UniKhoj Owner' }
    }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
});
