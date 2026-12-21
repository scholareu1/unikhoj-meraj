import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTH_REQUIRED_TRACKING_MESSAGE,
  checkTrackingAuthGate,
  resolveNavTabAction,
  resolvePendingAuthResume,
  shouldPushHistoryForTabClick
} from './navigationReset.ts';
import { resolveAdmissionViewState } from './admissionChecklist.ts';

describe('navigationReset pure helpers', () => {
  it('always resets active tab to root on same-tab re-click and double-click (never ignored)', () => {
    const first = resolveNavTabAction('dashboard', 'dashboard');
    assert.equal(first.action, 'reset_to_root');
    assert.equal(first.targetTab, 'dashboard');
    assert.equal(first.shouldResetTargetToRoot, true);
    assert.equal(first.shouldCloseModals, true);
    assert.equal(first.shouldScrollToTop, true);
    assert.equal(first.shouldIncrementResetKey, true);

    const rapidSecond = resolveNavTabAction('admission', 'admission');
    assert.equal(rapidSecond.action, 'reset_to_root');
    assert.equal(rapidSecond.shouldResetTargetToRoot, true);

    const homeClick = resolveNavTabAction('home', 'home');
    assert.equal(homeClick.action, 'reset_to_root');
    assert.equal(homeClick.shouldScrollToTop, true);
  });

  it('switches to a different tab cleanly at its root screen', () => {
    const switched = resolveNavTabAction('home', 'universities');
    assert.equal(switched.action, 'switch_tab');
    assert.equal(switched.targetTab, 'universities');
    assert.equal(switched.shouldResetTargetToRoot, true);
    assert.equal(switched.shouldCloseModals, true);
    assert.equal(switched.shouldScrollToTop, true);
    assert.equal(switched.shouldIncrementResetKey, true);
  });

  it('avoids duplicate history entries on rapid double-clicks', () => {
    assert.equal(shouldPushHistoryForTabClick('/account', '/account'), false);
    assert.equal(shouldPushHistoryForTabClick('/account/', '/account'), false);
    assert.equal(shouldPushHistoryForTabClick('/account/profile', '/account'), true);
    assert.equal(shouldPushHistoryForTabClick('/admission', '/account'), true);
    assert.equal(shouldPushHistoryForTabClick('/', '/'), false);
  });
});

describe('tracking auth gate & post-login resume', () => {
  it('blocks unauthenticated/guest users from opening or submitting tracking forms', () => {
    for (const guestId of [undefined, null, '', '   ', 'usr-guest-session', 'anonymous']) {
      const gate = checkTrackingAuthGate(guestId, 'open_tracking_form');
      assert.equal(gate.allowed, false);
      assert.equal(gate.message, AUTH_REQUIRED_TRACKING_MESSAGE);
      assert.deepEqual(gate.pendingAction, {
        type: 'open_tracking_form',
        targetTab: 'admission',
        returnPath: '/admission',
        message: AUTH_REQUIRED_TRACKING_MESSAGE
      });
    }
  });

  it('allows authenticated users with a valid user ID into tracking actions', () => {
    const gate = checkTrackingAuthGate('550e8400-e29b-41d4-a716-446655440000', 'open_tracking_form');
    assert.equal(gate.allowed, true);
    assert.equal(gate.pendingAction, null);
    assert.equal(gate.message, '');
  });

  it('resumes straight to Tracking with the + form opened after login', () => {
    const gate = checkTrackingAuthGate(undefined, 'open_tracking_form');
    const resume = resolvePendingAuthResume(gate.pendingAction);
    assert.equal(resume.targetTab, 'admission');
    assert.equal(resume.openForm, true);
    assert.equal(resume.skipDashboardRedirect, true);

    const uploadGate = checkTrackingAuthGate(undefined, 'tracking_upload_document');
    const uploadResume = resolvePendingAuthResume(uploadGate.pendingAction);
    assert.equal(uploadResume.targetTab, 'admission');
    assert.equal(uploadResume.openForm, false);
    assert.equal(uploadResume.skipDashboardRedirect, true);

    assert.deepEqual(resolvePendingAuthResume(null), {
      targetTab: null,
      openForm: false,
      skipDashboardRedirect: false
    });
  });

  it('never resolves the tracking view to form when unauthenticated', () => {
    assert.equal(
      resolveAdmissionViewState({
        isFormOpen: true,
        submittedApplicationsCount: 0,
        isAuthenticated: false
      }),
      'apply_cta'
    );
    assert.equal(
      resolveAdmissionViewState({
        isFormOpen: true,
        submittedApplicationsCount: 2,
        isAuthenticated: false
      }),
      'apply_cta'
    );
    assert.equal(
      resolveAdmissionViewState({
        isFormOpen: true,
        submittedApplicationsCount: 0,
        isAuthenticated: true
      }),
      'form'
    );
    assert.equal(
      resolveAdmissionViewState({
        isFormOpen: false,
        submittedApplicationsCount: 1,
        isAuthenticated: true
      }),
      'tracker'
    );
  });
});
