import type { UniMatchProfile, UserAccount } from '../types/index.ts';
import {
  getEligibleProgramsForQualification,
  isClass10SeeQualification,
  UNIMATCH_DEFAULT_BUDGET_INR,
  UNIMATCH_DEFAULT_DIPLOMA_BUDGET_INR,
  clampUniMatchBudgetINR
} from './matching.ts';

export const PENDING_UNIMATCH_STORAGE_KEY = 'pendingUniMatchData';
export const USER_UNIMATCH_DEFAULTS_KEY_PREFIX = 'unikhoj_unimatch_defaults_v1:';

export interface PendingUniMatchPayload {
  profile: UniMatchProfile;
  savedAt: string;
  resumeGeneration: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function getBaseUniMatchDefaults(
  user?: Pick<UserAccount, 'name' | 'email' | 'phone'> | null
): UniMatchProfile {
  return {
    studentName: user?.name || '',
    studentEmail: user?.email || '',
    studentPhone: user?.phone || '',
    nationality: 'Nepali',
    currentQualification: 'NEB +2 Science (Physics, Chemistry, Maths)',
    percentage: 78,
    preferredDegree: 'B.Tech / B.E.',
    preferredStream: 'Engineering & Tech',
    annualTuitionBudgetINR: UNIMATCH_DEFAULT_BUDGET_INR,
    preferredStates: ['Any State in India'],
    requiresHostel: true,
    scholarshipPriority: 'High'
  };
}

export function sanitizeUniMatchProfile(
  raw: Partial<UniMatchProfile> | null | undefined,
  fallbackUser?: Pick<UserAccount, 'name' | 'email' | 'phone'> | null
): UniMatchProfile {
  const baseDefaults = getBaseUniMatchDefaults(fallbackUser);
  if (!raw || typeof raw !== 'object') {
    return baseDefaults;
  }

  const savedQual =
    typeof raw.currentQualification === 'string' && raw.currentQualification.trim()
      ? raw.currentQualification
      : baseDefaults.currentQualification;

  const validPrograms = getEligibleProgramsForQualification(savedQual);
  const matchedProgram =
    validPrograms.find((p) => p.degree === raw.preferredDegree) ||
    validPrograms[0] || {
      degree: baseDefaults.preferredDegree,
      stream: baseDefaults.preferredStream
    };

  const defaultBudget = isClass10SeeQualification(savedQual)
    ? UNIMATCH_DEFAULT_DIPLOMA_BUDGET_INR
    : UNIMATCH_DEFAULT_BUDGET_INR;

  const validStates =
    Array.isArray(raw.preferredStates) && raw.preferredStates.length > 0
      ? raw.preferredStates.filter(
          (s): s is string => typeof s === 'string' && s.trim().length > 0
        )
      : ['Any State in India'];

  const rawPct = Number(raw.percentage);
  const validPct =
    Number.isFinite(rawPct) && rawPct >= 0 && rawPct <= 100
      ? Math.round(rawPct * 100) / 100
      : baseDefaults.percentage;

  const priority =
    raw.scholarshipPriority === 'High' ||
    raw.scholarshipPriority === 'Medium' ||
    raw.scholarshipPriority === 'Low'
      ? raw.scholarshipPriority
      : 'High';

  return {
    ...baseDefaults,
    ...raw,
    studentName:
      typeof raw.studentName === 'string' && raw.studentName.trim()
        ? raw.studentName
        : baseDefaults.studentName,
    studentEmail:
      typeof raw.studentEmail === 'string' && raw.studentEmail.trim()
        ? raw.studentEmail
        : baseDefaults.studentEmail,
    studentPhone:
      typeof raw.studentPhone === 'string' && raw.studentPhone.trim()
        ? raw.studentPhone
        : baseDefaults.studentPhone,
    nationality:
      raw.nationality === 'Nepali' ||
      raw.nationality === 'Indian' ||
      raw.nationality === 'SAARC International'
        ? raw.nationality
        : 'Nepali',
    currentQualification: savedQual,
    percentage: validPct,
    preferredDegree: matchedProgram.degree,
    preferredStream: matchedProgram.stream as UniMatchProfile['preferredStream'],
    annualTuitionBudgetINR: clampUniMatchBudgetINR(
      Number(raw.annualTuitionBudgetINR) || defaultBudget
    ),
    preferredStates: validStates.length > 0 ? validStates : ['Any State in India'],
    requiresHostel: typeof raw.requiresHostel === 'boolean' ? raw.requiresHostel : true,
    scholarshipPriority: priority
  };
}

export function getUserUniMatchStorageKeys(
  user: Pick<UserAccount, 'id' | 'email'> | null | undefined
): string[] {
  if (!user) return [];
  const keys: string[] = [];
  const cleanId = typeof user.id === 'string' ? user.id.trim() : '';
  const cleanEmail = typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
  if (cleanId) keys.push(`${USER_UNIMATCH_DEFAULTS_KEY_PREFIX}id:${cleanId}`);
  if (cleanEmail) keys.push(`${USER_UNIMATCH_DEFAULTS_KEY_PREFIX}email:${cleanEmail}`);
  return keys;
}

function getDefaultSessionStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function getDefaultLocalStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function savePendingUniMatchData(
  profile: UniMatchProfile,
  storages?: { session?: StorageLike | null; local?: StorageLike | null }
): PendingUniMatchPayload {
  const payload: PendingUniMatchPayload = {
    profile: sanitizeUniMatchProfile(profile),
    savedAt: new Date().toISOString(),
    resumeGeneration: true
  };
  const serialized = JSON.stringify(payload);
  const session = storages?.session !== undefined ? storages.session : getDefaultSessionStorage();
  const local = storages?.local !== undefined ? storages.local : getDefaultLocalStorage();

  try {
    session?.setItem(PENDING_UNIMATCH_STORAGE_KEY, serialized);
  } catch {
    // ignore storage quota errors
  }
  try {
    local?.setItem(PENDING_UNIMATCH_STORAGE_KEY, serialized);
  } catch {
    // ignore storage quota errors
  }

  return payload;
}

export function readPendingUniMatchData(storages?: {
  session?: StorageLike | null;
  local?: StorageLike | null;
}): PendingUniMatchPayload | null {
  const session = storages?.session !== undefined ? storages.session : getDefaultSessionStorage();
  const local = storages?.local !== undefined ? storages.local : getDefaultLocalStorage();

  const candidates = [session, local];
  for (const store of candidates) {
    if (!store) continue;
    try {
      const raw = store.getItem(PENDING_UNIMATCH_STORAGE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.profile && typeof parsed.profile === 'object') {
        return {
          profile: sanitizeUniMatchProfile(parsed.profile),
          savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
          resumeGeneration: parsed.resumeGeneration !== false
        };
      }
    } catch {
      // ignore corrupted entry
    }
  }
  return null;
}

export function clearPendingUniMatchData(storages?: {
  session?: StorageLike | null;
  local?: StorageLike | null;
}): void {
  const session = storages?.session !== undefined ? storages.session : getDefaultSessionStorage();
  const local = storages?.local !== undefined ? storages.local : getDefaultLocalStorage();
  try {
    session?.removeItem(PENDING_UNIMATCH_STORAGE_KEY);
  } catch {
    // ignore
  }
  try {
    local?.removeItem(PENDING_UNIMATCH_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function saveUserUniMatchDefaults(
  user: Pick<UserAccount, 'id' | 'email' | 'name' | 'phone'> | null | undefined,
  profile: UniMatchProfile,
  storage?: StorageLike | null
): UniMatchProfile {
  const clean = sanitizeUniMatchProfile(profile, user);
  const store = storage !== undefined ? storage : getDefaultLocalStorage();
  const keys = getUserUniMatchStorageKeys(user);
  if (!store || keys.length === 0) return clean;

  const serialized = JSON.stringify(clean);
  for (const key of keys) {
    try {
      store.setItem(key, serialized);
    } catch {
      // ignore storage errors
    }
  }
  return clean;
}

export function loadUserUniMatchDefaults(
  user: Pick<UserAccount, 'id' | 'email' | 'name' | 'phone'> | null | undefined,
  storage?: StorageLike | null
): UniMatchProfile | null {
  const store = storage !== undefined ? storage : getDefaultLocalStorage();
  const keys = getUserUniMatchStorageKeys(user);
  if (!store || keys.length === 0) return null;

  for (const key of keys) {
    try {
      const raw = store.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return sanitizeUniMatchProfile(parsed, user);
      }
    } catch {
      // ignore corrupted storage entry
    }
  }
  return null;
}

export function resolveInitialUniMatchState(
  user: UserAccount | null | undefined,
  pendingPayload?: PendingUniMatchPayload | null,
  storage?: StorageLike | null
): { profile: UniMatchProfile; hasSavedScore: boolean } {
  if (pendingPayload?.profile) {
    return {
      profile: sanitizeUniMatchProfile(pendingPayload.profile, user),
      hasSavedScore: true
    };
  }

  if (user?.savedMatchProfile && typeof user.savedMatchProfile === 'object') {
    return {
      profile: sanitizeUniMatchProfile(user.savedMatchProfile, user),
      hasSavedScore:
        typeof user.savedMatchProfile.percentage === 'number' &&
        Number.isFinite(user.savedMatchProfile.percentage) &&
        user.savedMatchProfile.percentage >= 0 &&
        user.savedMatchProfile.percentage <= 100
    };
  }

  const localDefaults = loadUserUniMatchDefaults(user, storage);
  if (localDefaults) {
    return {
      profile: localDefaults,
      hasSavedScore: true
    };
  }

  return {
    profile: getBaseUniMatchDefaults(user),
    hasSavedScore: false
  };
}
