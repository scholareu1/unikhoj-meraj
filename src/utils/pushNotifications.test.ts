import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolvePushBannerVisibility,
  computeNextPushPreference,
  buildUniKhojNotificationPayload
} from './pushNotifications.ts';

describe('pushNotifications pure helpers', () => {
  it('shows opt-in banner only when permission is default and user has not dismissed or acted', () => {
    assert.equal(resolvePushBannerVisibility('default', null), true);
    assert.equal(resolvePushBannerVisibility('granted', null), false);
    assert.equal(resolvePushBannerVisibility('denied', null), false);
    assert.equal(
      resolvePushBannerVisibility('default', {
        status: 'dismissed',
        enabled: false,
        updatedAt: '2026-12-12T00:00:00.000Z'
      }),
      false
    );
    assert.equal(
      resolvePushBannerVisibility('default', {
        status: 'granted',
        enabled: true,
        updatedAt: '2026-12-12T00:00:00.000Z'
      }),
      false
    );
  });

  it('computes persisted preference transitions deterministically', () => {
    const granted = computeNextPushPreference('allow_granted', '2026-12-12T10:00:00.000Z');
    assert.deepEqual(granted, {
      status: 'granted',
      enabled: true,
      updatedAt: '2026-12-12T10:00:00.000Z'
    });

    const denied = computeNextPushPreference('allow_denied', '2026-12-12T10:00:00.000Z');
    assert.deepEqual(denied, {
      status: 'denied',
      enabled: false,
      updatedAt: '2026-12-12T10:00:00.000Z'
    });

    const dismissed = computeNextPushPreference('dismiss', '2026-12-12T10:00:00.000Z');
    assert.deepEqual(dismissed, {
      status: 'dismissed',
      enabled: false,
      updatedAt: '2026-12-12T10:00:00.000Z'
    });

    const off = computeNextPushPreference('toggle_off', '2026-12-12T10:00:00.000Z');
    assert.equal(off.enabled, false);
  });

  it('builds structured welcome, admission, deadline, and scholarship notification payloads', () => {
    const welcome = buildUniKhojNotificationPayload('welcome');
    assert.equal(welcome.title, 'UniKhoj Alerts Enabled');
    assert.match(welcome.body, /admission & scholarship updates/i);
    assert.equal(welcome.url, '/account');

    const admission = buildUniKhojNotificationPayload('admission', {
      body: 'Your VIT Vellore application moved to Documents Verified.'
    });
    assert.equal(admission.url, '/admission');
    assert.equal(admission.body, 'Your VIT Vellore application moved to Documents Verified.');

    const scholarship = buildUniKhojNotificationPayload('scholarship');
    assert.equal(scholarship.url, '/scholarships');
  });
});
