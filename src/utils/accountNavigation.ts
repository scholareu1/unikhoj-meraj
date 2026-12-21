export type AccountSubView =
  | 'overview'
  | 'applications'
  | 'bookmarks'
  | 'scholarships'
  | 'documents'
  | 'profile'
  | 'academic'
  | 'streak'
  | 'edit';

const SUB_VIEW_SEGMENTS: Record<Exclude<AccountSubView, 'overview'>, string> = {
  applications: 'applications',
  bookmarks: 'bookmarks',
  scholarships: 'scholarships',
  documents: 'documents',
  profile: 'profile',
  academic: 'academic',
  streak: 'streak',
  edit: 'edit'
};

/**
 * Pure helper: parses a URL pathname into an Account sub-view.
 * Supports /account/*, /dashboard/*, and /profile/* paths.
 */
export function parseAccountSubViewFromPath(pathname: string): AccountSubView {
  const clean = (pathname || '').replace(/\/+$/, '').toLowerCase();
  const match = clean.match(/^\/(?:account|dashboard|profile)\/([a-z-]+)$/);
  if (!match) return 'overview';
  const segment = match[1];
  for (const [view, seg] of Object.entries(SUB_VIEW_SEGMENTS)) {
    if (segment === seg) {
      return view as AccountSubView;
    }
  }
  return 'overview';
}

/**
 * Pure helper: builds the canonical URL path for an Account sub-view.
 */
export function buildAccountSubViewPath(view: AccountSubView): string {
  if (view === 'overview') return '/account';
  return `/account/${SUB_VIEW_SEGMENTS[view]}`;
}

/**
 * Pure helper: strictly resolves single-step back navigation inside Account.
 * Any dedicated sub-page or Edit Profile view always steps back exactly one level to 'overview'.
 */
export function resolveAccountBackTarget(currentView: AccountSubView): AccountSubView {
  if (currentView === 'overview') return 'overview';
  return 'overview';
}

/**
 * Pure helper: returns true when the pathname points to an inner Account sub-view
 * (rather than the top-level /account overview).
 */
export function isAccountSubViewPath(pathname: string): boolean {
  return parseAccountSubViewFromPath(pathname) !== 'overview';
}
