import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRetryDelayMs,
  isChunkOrRateLimitError,
  isRetryableHttpStatus,
  parseRetryAfterMs,
  shouldAttemptSingleShotReload,
  shouldSkipThrottledFetch
} from './resilience.ts';

test('isChunkOrRateLimitError detects dynamic import and rate limit failures', () => {
  assert.equal(isChunkOrRateLimitError(new Error('Failed to fetch dynamically imported module: /src/App.tsx')), true);
  assert.equal(isChunkOrRateLimitError(new Error('Importing a module script failed.')), true);
  assert.equal(isChunkOrRateLimitError(new Error('Rate exceeded.')), true);
  assert.equal(isChunkOrRateLimitError('HTTP 429 Too Many Requests'), true);
  assert.equal(isChunkOrRateLimitError(new Error('SyntaxError: unexpected token')), false);
  assert.equal(isChunkOrRateLimitError(null), false);
});

test('computeRetryDelayMs applies bounded exponential backoff', () => {
  assert.equal(computeRetryDelayMs(0, 400, 2000), 400);
  assert.equal(computeRetryDelayMs(1, 400, 2000), 800);
  assert.equal(computeRetryDelayMs(2, 400, 2000), 1600);
  assert.equal(computeRetryDelayMs(5, 400, 2000), 2000);
  assert.equal(computeRetryDelayMs(-2, 400, 2000), 400);
});

test('shouldAttemptSingleShotReload prevents infinite reload loops', () => {
  const now = 100_000;
  assert.equal(shouldAttemptSingleShotReload(null, now, 30_000), true);
  assert.equal(shouldAttemptSingleShotReload('', now, 30_000), true);
  assert.equal(shouldAttemptSingleShotReload('invalid', now, 30_000), true);
  assert.equal(shouldAttemptSingleShotReload(String(now - 5_000), now, 30_000), false);
  assert.equal(shouldAttemptSingleShotReload(String(now - 31_000), now, 30_000), true);
});

test('shouldSkipThrottledFetch throttles duplicate rapid refreshes', () => {
  const now = 60_000;
  assert.equal(shouldSkipThrottledFetch(0, now, 15_000), false);
  assert.equal(shouldSkipThrottledFetch(now - 3_000, now, 15_000), true);
  assert.equal(shouldSkipThrottledFetch(now - 16_000, now, 15_000), false);
});

test('isRetryableHttpStatus and parseRetryAfterMs handle 429 and gateway codes safely', () => {
  assert.equal(isRetryableHttpStatus(429), true);
  assert.equal(isRetryableHttpStatus(503), true);
  assert.equal(isRetryableHttpStatus(404), false);
  assert.equal(isRetryableHttpStatus(400), false);
  assert.equal(parseRetryAfterMs('2', 1000, 10_000), 2000);
  assert.equal(parseRetryAfterMs('99', 1000, 5_000), 5000);
  assert.equal(parseRetryAfterMs(null, 1200, 5_000), 1200);
});
