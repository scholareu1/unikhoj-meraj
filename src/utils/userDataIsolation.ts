import type { AdmissionInquiry, UserAccount } from '../types/index.ts';

/**
 * Legacy unscoped storage keys that could leak saved items, profiles, or applications across accounts.
 * Always purged on logout, session expiry, and account switch.
 */
export const LEGACY_UNSCOPED_USER_STORAGE_KEYS = [
  'unikhoj_auth_user_v2',
  'unikhoj_student_auth_v1',
  'unikhoj_supabase_backup_user',
  'unikhoj_supabase_backup_applications',
  'unikhoj_supabase_backup_saved_unis',
  'unikhoj_supabase_backup_compare',
  'unikhoj_admission_inquiries',
  'unikhoj_unimatch_submissions',
  'unikhoj_scholarship_leads',
  'unikhoj_student_connect_requests',
  'unikhoj_online_admission_applications',
  'unikhoj_feature_logs',
  'unikhoj_all_inquiries_v3',
  'unikhoj_compare_v2',
  'unikhoj_student_session_token_v1',
  'savedUniversities',
  'savedScholarships',
  'applications',
  'documents'
] as const;

export const SCOPED_USER_STORAGE_PREFIXES = [
  'unikhoj_user_profile_',
  'unikhoj_user_apps_',
  'unikhoj_compare_user_v3_',
  'unikhoj_unimatch_defaults_',
  'saved_universities_',
  'saved_scholarships_',
  'applications_',
  'documents_'
] as const;

const GENERIC_SHARED_USER_IDS = new Set([
  'usr-demo-nepali',
  'usr-supabase-live',
  'usr-guest-nepali',
  'usr-nepali-student',
  'usr-guest-session'
]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value?: string | null): boolean {
  return Boolean(value && UUID_REGEX.test(value.trim()));
}

export function isGenericSharedUserId(userId?: string | null): boolean {
  if (!userId) return true;
  return GENERIC_SHARED_USER_IDS.has(userId.trim().toLowerCase());
}

export function createEmptyUserCollections(): Pick<
  UserAccount,
  'savedUniversityIds' | 'savedScholarshipIds' | 'compareListIds' | 'inquiries'
> {
  return {
    savedUniversityIds: [],
    savedScholarshipIds: [],
    compareListIds: [],
    inquiries: []
  };
}

/**
 * Returns a storage key strictly namespaced to the given user ID.
 * Returns null if no non-generic user ID is available so callers never fall back to a shared key.
 */
export function getScopedUserStorageKey(
  prefix: string,
  userId?: string | null
): string | null {
  const cleanId = (userId || '').trim();
  if (!cleanId || isGenericSharedUserId(cleanId)) {
    return null;
  }
  const safeId = cleanId.replace(/[^a-zA-Z0-9._-]/g, '_');
  const cleanPrefix = prefix.endsWith('_') ? prefix : `${prefix}_`;
  return `${cleanPrefix}${safeId}`;
}

export interface StorageLike {
  length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Removes all legacy unscoped user keys and all user-namespaced keys from the provided storage,
 * leaving shared public catalog caches and theme preferences untouched.
 */
export function clearUserKeysFromStorage(storage: StorageLike | null | undefined): string[] {
  if (!storage) return [];
  const removed: string[] = [];

  for (const key of LEGACY_UNSCOPED_USER_STORAGE_KEYS) {
    try {
      if (storage.getItem(key) !== null) {
        storage.removeItem(key);
        removed.push(key);
      }
    } catch {
      // ignore storage errors
    }
  }

  const keysToInspect: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const k = storage.key(i);
    if (k) keysToInspect.push(k);
  }

  for (const key of keysToInspect) {
    if (SCOPED_USER_STORAGE_PREFIXES.some((prefix) => key.startsWith(prefix))) {
      try {
        storage.removeItem(key);
        removed.push(key);
      } catch {
        // ignore storage errors
      }
    }
  }

  return removed;
}

/**
 * Clears all user-specific keys from browser localStorage and sessionStorage
 * on Sign Out, Session Expiry, or Account Switch.
 */
export function clearAllUserBrowserStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    clearUserKeysFromStorage(window.localStorage);
  } catch {
    // ignore storage access issues
  }
  try {
    clearUserKeysFromStorage(window.sessionStorage);
  } catch {
    // ignore storage access issues
  }
}

/**
 * Strictly reads a JSON array/object from a user-scoped key ONLY if it matches the requested userId.
 */
export function readScopedUserCache<T>(
  storage: StorageLike | null | undefined,
  prefix: string,
  userId?: string | null
): T | null {
  if (!storage) return null;
  const key = getScopedUserStorageKey(prefix, userId);
  if (!key) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Strictly writes a JSON value to a user-scoped key. No-op when userId is missing or generic.
 */
export function writeScopedUserCache<T>(
  storage: StorageLike | null | undefined,
  prefix: string,
  userId: string | null | undefined,
  value: T
): boolean {
  if (!storage) return false;
  const key = getScopedUserStorageKey(prefix, userId);
  if (!key) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Strictly checks whether a user-specific application/document record belongs to the given user.
 * When `record.userId` is set to a non-generic ID, ONLY an exact `user.id` match is allowed
 * (prevents two accounts with recycled/aliased emails from ever mixing).
 */
export function isRecordOwnedByUser(
  record: Partial<AdmissionInquiry> & { user_id?: string | null; email?: string | null },
  user: Pick<UserAccount, 'id' | 'email'> | null | undefined
): boolean {
  if (!record || !user) return false;
  const recordUserId = String(record.userId || record.user_id || '').trim();
  const activeUserId = String(user.id || '').trim();

  if (recordUserId && !isGenericSharedUserId(recordUserId)) {
    return Boolean(activeUserId && recordUserId === activeUserId);
  }

  const recordEmail = String(record.studentEmail || record.email || '').trim().toLowerCase();
  const activeEmail = String(user.email || '').trim().toLowerCase();
  return Boolean(recordEmail && activeEmail && recordEmail === activeEmail);
}
