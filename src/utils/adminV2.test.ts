import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAdminSectionFromPath,
  sanitizeAdminRedirectUrl,
  formatExactDateTime,
  formatRelativeTime,
  matchesDateFilter,
  paginateItems,
  isNotificationCurrentlyActive,
  isStoryCurrentlyActive,
  buildSafeWhatsAppHref
} from './adminV2';

test('parseAdminSectionFromPath maps all /admin/* sub-routes cleanly', () => {
  assert.equal(parseAdminSectionFromPath('/admin'), 'overview');
  assert.equal(parseAdminSectionFromPath('/admin/overview'), 'overview');
  assert.equal(parseAdminSectionFromPath('/admin/content'), 'content');
  assert.equal(parseAdminSectionFromPath('/admin/verification?doc_id=abc'), 'verification');
  assert.equal(parseAdminSectionFromPath('/admin/leads'), 'leads');
  assert.equal(parseAdminSectionFromPath('/admin/studio'), 'studio');
  assert.equal(parseAdminSectionFromPath('/admin/settings'), 'settings');
  assert.equal(parseAdminSectionFromPath('/admin/unknown'), 'overview');
});

test('sanitizeAdminRedirectUrl allows safe http/https/relative URLs and blocks dangerous schemes', () => {
  assert.equal(sanitizeAdminRedirectUrl('/scholarships'), '/scholarships');
  assert.equal(sanitizeAdminRedirectUrl('https://www.uniquekhoj.com/admin'), 'https://www.uniquekhoj.com/admin');
  assert.equal(sanitizeAdminRedirectUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeAdminRedirectUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeAdminRedirectUrl('//evil.example/path'), '');
});

test('formatExactDateTime and formatRelativeTime return readable stamps', () => {
  const iso = '2026-12-20T12:00:00.000Z';
  const now = new Date('2026-12-20T12:05:00.000Z').getTime();
  assert.match(formatExactDateTime(iso), /2026/);
  assert.match(formatExactDateTime(iso), /•/);
  assert.equal(formatRelativeTime(iso, now), '5m ago');
  assert.equal(formatRelativeTime('invalid', now), '');
});

test('matchesDateFilter handles all, today, 7d, and custom ranges accurately', () => {
  const now = new Date('2026-12-20T12:00:00').getTime();
  const todayIso = new Date('2026-12-20T09:15:00').toISOString();
  const fiveDaysAgoIso = new Date('2026-12-15T10:00:00').toISOString();
  const twentyDaysAgoIso = new Date('2026-11-30T10:00:00').toISOString();

  assert.equal(matchesDateFilter(twentyDaysAgoIso, 'all', undefined, undefined, now), true);
  assert.equal(matchesDateFilter(todayIso, 'today', undefined, undefined, now), true);
  assert.equal(matchesDateFilter(fiveDaysAgoIso, 'today', undefined, undefined, now), false);
  assert.equal(matchesDateFilter(fiveDaysAgoIso, '7d', undefined, undefined, now), true);
  assert.equal(matchesDateFilter(twentyDaysAgoIso, '7d', undefined, undefined, now), false);
  assert.equal(matchesDateFilter(fiveDaysAgoIso, 'custom', '2026-12-10', '2026-12-18', now), true);
  assert.equal(matchesDateFilter(todayIso, 'custom', '2026-12-10', '2026-12-18', now), false);
});

test('paginateItems slices 20 rows per page and clamps out-of-range pages', () => {
  const items = Array.from({ length: 45 }, (_, i) => i + 1);
  const p1 = paginateItems(items, 1, 20);
  assert.equal(p1.pageItems.length, 20);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.safePage, 1);

  const p3 = paginateItems(items, 99, 20);
  assert.equal(p3.safePage, 3);
  assert.deepEqual(p3.pageItems, [41, 42, 43, 44, 45]);
});

test('isNotificationCurrentlyActive and isStoryCurrentlyActive enforce active windows & audience', () => {
  const now = new Date('2026-12-20T12:00:00Z').getTime();
  assert.equal(
    isNotificationCurrentlyActive(
      {
        is_active: true,
        starts_at: '2026-12-19T00:00:00Z',
        expires_at: '2026-12-25T00:00:00Z',
        target_audience: 'all'
      },
      false,
      now
    ),
    true
  );
  assert.equal(
    isNotificationCurrentlyActive(
      {
        is_active: true,
        starts_at: '2026-12-19T00:00:00Z',
        expires_at: '2026-12-25T00:00:00Z',
        target_audience: 'logged_in'
      },
      false,
      now
    ),
    false
  );
  assert.equal(
    isNotificationCurrentlyActive(
      {
        is_active: true,
        starts_at: '2026-12-19T00:00:00Z',
        expires_at: '2026-12-20T10:00:00Z',
        target_audience: 'all'
      },
      true,
      now
    ),
    false
  );
  assert.equal(
    isStoryCurrentlyActive({ is_active: true, expires_at: '2026-12-21T00:00:00Z' }, now),
    true
  );
  assert.equal(
    isStoryCurrentlyActive({ is_active: false, expires_at: '2026-12-21T00:00:00Z' }, now),
    false
  );
});

test('buildSafeWhatsAppHref strips non-digits and encodes prefilled text', () => {
  assert.equal(
    buildSafeWhatsAppHref('+977 980-5007407', 'Hello UniKhoj'),
    'https://wa.me/9779805007407?text=Hello%20UniKhoj'
  );
  assert.equal(buildSafeWhatsAppHref(''), '');
});
