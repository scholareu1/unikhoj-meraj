export type PendingAuthAction =
  | {
      type: 'open_tracking_form';
      targetTab: 'admission';
      returnPath: '/admission';
      message: string;
    }
  | {
      type: 'tracking_upload_document';
      targetTab: 'admission';
      returnPath: '/admission';
      message: string;
    }
  | null;

export const AUTH_REQUIRED_TRACKING_MESSAGE =
  'Please sign in or create an account to add and track your details.';

export const AUTH_REQUIRED_TRACKING_SUBTITLE =
  'Your applications, uploaded documents, and live progress are saved securely to your personal student account.';

export const AUTH_REQUIRED_TRACKING_TITLE = 'Sign In to Add & Track Applications';

export const GLOBAL_TAB_RESET_EVENT = 'unikhoj:tab-reset-to-root';

export interface NavTabActionResult<TTab extends string = string> {
  action: 'reset_to_root' | 'switch_tab';
  targetTab: TTab;
  shouldResetTargetToRoot: boolean;
  shouldCloseModals: boolean;
  shouldScrollToTop: boolean;
  shouldIncrementResetKey: boolean;
}

/**
 * Pure centralized handler decision for clicking or double-clicking any primary navigation tab.
 * Never ignores same-tab clicks: re-clicking an active tab always resets it to its root view
 * and smoothly scrolls to top. Switching tabs also cleanly resets stale nested states.
 */
export function resolveNavTabAction<TTab extends string>(
  activeTab: TTab,
  clickedTab: TTab
): NavTabActionResult<TTab> {
  if (activeTab === clickedTab) {
    return {
      action: 'reset_to_root',
      targetTab: clickedTab,
      shouldResetTargetToRoot: true,
      shouldCloseModals: true,
      shouldScrollToTop: true,
      shouldIncrementResetKey: true
    };
  }

  return {
    action: 'switch_tab',
    targetTab: clickedTab,
    shouldResetTargetToRoot: true,
    shouldCloseModals: true,
    shouldScrollToTop: true,
    shouldIncrementResetKey: true
  };
}

/**
 * Pure guard for tracking create/edit/upload/submit triggers.
 * Blocks unauthenticated users and prepares a pending action so login resumes cleanly.
 */
export function checkTrackingAuthGate(
  userId?: string | null,
  intent: 'open_tracking_form' | 'tracking_upload_document' = 'open_tracking_form'
): {
  allowed: boolean;
  pendingAction: PendingAuthAction;
  message: string;
} {
  const cleanId = typeof userId === 'string' ? userId.trim() : '';
  const isGenericGuest =
    !cleanId ||
    cleanId === 'usr-guest-session' ||
    cleanId === 'usr-guest' ||
    cleanId === 'anonymous';

  if (!isGenericGuest) {
    return {
      allowed: true,
      pendingAction: null,
      message: ''
    };
  }

  return {
    allowed: false,
    pendingAction: {
      type: intent,
      targetTab: 'admission',
      returnPath: '/admission',
      message: AUTH_REQUIRED_TRACKING_MESSAGE
    },
    message: AUTH_REQUIRED_TRACKING_MESSAGE
  };
}

/**
 * Pure resolver for what should happen immediately after authentication completes
 * while a tracking pendingAction is queued.
 */
export function resolvePendingAuthResume(pendingAction: PendingAuthAction): {
  targetTab: 'admission' | null;
  openForm: boolean;
  skipDashboardRedirect: boolean;
} {
  if (!pendingAction) {
    return {
      targetTab: null,
      openForm: false,
      skipDashboardRedirect: false
    };
  }

  if (pendingAction.type === 'open_tracking_form') {
    return {
      targetTab: 'admission',
      openForm: true,
      skipDashboardRedirect: true
    };
  }

  return {
    targetTab: 'admission',
    openForm: false,
    skipDashboardRedirect: true
  };
}

/**
 * Guards rapid double-click tab resets so URL history isn't polluted and state never flickers.
 */
export function shouldPushHistoryForTabClick(
  currentPathname: string,
  targetPathname: string
): boolean {
  const normCurrent = (currentPathname || '/').replace(/\/+$/, '') || '/';
  const normTarget = (targetPathname || '/').replace(/\/+$/, '') || '/';
  return normCurrent !== normTarget;
}
