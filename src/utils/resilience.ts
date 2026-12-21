/**
 * Pure resilience helpers for transient HTTP 429 ("Rate exceeded"),
 * Vite/ES dynamic chunk failures, single-shot reload guards, and
 * fetch throttling to prevent white screens and request storms.
 */

export const CHUNK_RELOAD_STORAGE_KEY = 'unikhoj_chunk_reload_ts_v1';
export const DEFAULT_CHUNK_RELOAD_COOLDOWN_MS = 30_000;

export function isChunkOrRateLimitError(error: unknown): boolean {
  const raw =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : error && typeof error === 'object' && 'message' in error
          ? String((error as { message?: unknown }).message ?? '')
          : '';
  const msg = raw.toLowerCase();
  if (!msg) return false;
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('loading chunk') ||
    msg.includes('loading css chunk') ||
    msg.includes('chunkloaderror') ||
    msg.includes('rate exceeded') ||
    msg.includes('too many requests') ||
    msg.includes('status 429') ||
    msg.includes('http 429')
  );
}

export function computeRetryDelayMs(
  attempt: number,
  baseMs = 450,
  maxMs = 3200
): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  const delay = baseMs * Math.pow(2, safeAttempt);
  return Math.min(maxMs, Math.max(100, Math.round(delay)));
}

export function shouldAttemptSingleShotReload(
  lastReloadTimestampRaw: string | number | null | undefined,
  nowMs: number = Date.now(),
  cooldownMs: number = DEFAULT_CHUNK_RELOAD_COOLDOWN_MS
): boolean {
  if (lastReloadTimestampRaw === null || lastReloadTimestampRaw === undefined || lastReloadTimestampRaw === '') {
    return true;
  }
  const parsed = Number(lastReloadTimestampRaw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return true;
  }
  return nowMs - parsed >= cooldownMs;
}

export function shouldSkipThrottledFetch(
  lastFetchedAtMs: number,
  nowMs: number = Date.now(),
  minIntervalMs: number = 15_000
): boolean {
  if (!Number.isFinite(lastFetchedAtMs) || lastFetchedAtMs <= 0) return false;
  return nowMs - lastFetchedAtMs < minIntervalMs;
}

export function isRetryableHttpStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

export function parseRetryAfterMs(headerValue: string | null | undefined, fallbackMs = 1500, maxMs = 10_000): number {
  if (!headerValue) return fallbackMs;
  const trimmed = headerValue.trim();
  const asSeconds = Number(trimmed);
  if (Number.isFinite(asSeconds) && asSeconds >= 0) {
    return Math.min(maxMs, Math.max(300, Math.round(asSeconds * 1000)));
  }
  const asDate = Date.parse(trimmed);
  if (Number.isFinite(asDate)) {
    const diff = asDate - Date.now();
    if (diff > 0) return Math.min(maxMs, Math.max(300, diff));
  }
  return fallbackMs;
}
