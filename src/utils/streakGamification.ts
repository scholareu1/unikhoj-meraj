/**
 * Profile-Exclusive Gamification & Daily Streak Engine
 * Tracks consecutive daily visits (`last_visit_date`, `current_streak`, `unlocked_rewards`),
 * builds active 10-day check-in windows (Day 1, Day 2, Day 3...), and unlocks spaced
 * milestone rewards strictly in 10-day intervals (Day 10, Day 20, Day 30, Day 40...).
 */

export interface StudentStreakState {
  last_visit_date: string; // YYYY-MM-DD
  current_streak: number;
  unlocked_rewards: string[];
}

export interface StreakMilestoneBadge {
  level: number;
  title: string;
  shortLabel: string;
  minDays: number;
  nextMilestoneDays: number;
  description: string;
}

export type StreakRewardCatalogId =
  | 'scholarship-guide-pdf'
  | 'fee-waiver-checklist'
  | 'priority-counseling-pass'
  | 'saarc-document-concierge';

export interface StreakRewardItem {
  id: StreakRewardCatalogId;
  title: string;
  subtitle: string;
  requiredStreak: 10 | 20 | 30 | 40;
  actionLabel: string;
  fileName?: string;
}

export const STREAK_UNLOCK_TARGET_DAYS = 10;
export const MILESTONE_REWARD_DAYS = [10, 20, 30, 40] as const;

export const STREAK_MILESTONE_BADGES: StreakMilestoneBadge[] = [
  {
    level: 1,
    title: 'Campus Explorer',
    shortLabel: 'Active',
    minDays: 1,
    nextMilestoneDays: 10,
    description: 'Building daily admission momentum toward the Day 10 milestone.'
  },
  {
    level: 2,
    title: '10-Day Dedicated Scholar',
    shortLabel: 'Day 10',
    minDays: 10,
    nextMilestoneDays: 20,
    description: 'First 10-day milestone unlocked — Scholarship Guide available.'
  },
  {
    level: 3,
    title: '20-Day Merit Applicant',
    shortLabel: 'Day 20',
    minDays: 20,
    nextMilestoneDays: 30,
    description: '20-day milestone reached — Fee-Waiver & NOC Checklist unlocked.'
  },
  {
    level: 4,
    title: '30-Day Priority Candidate',
    shortLabel: 'Day 30',
    minDays: 30,
    nextMilestoneDays: 40,
    description: '30-day milestone reached — Priority Counseling Pass unlocked.'
  },
  {
    level: 5,
    title: '40-Day Premier Scholar',
    shortLabel: 'Day 40',
    minDays: 40,
    nextMilestoneDays: 50,
    description: '40-day milestone reached — Complete SAARC Document Concierge unlocked.'
  },
  {
    level: 6,
    title: '50-Day Campus Ambassador',
    shortLabel: 'Day 50+',
    minDays: 50,
    nextMilestoneDays: 60,
    description: '50+ day continuous streak across the UniKhoj portal.'
  },
  {
    level: 7,
    title: '100-Day Century Scholar',
    shortLabel: 'Day 100+',
    minDays: 100,
    nextMilestoneDays: 110,
    description: 'Century streak milestone achieved on UniKhoj.'
  }
];

export interface ProgressiveStreakPerk {
  id: string;
  requiredDay: 10 | 20 | 30 | 40;
  category: 'milestone';
  title: string;
  subtitle: string;
  actionLabel: string;
  catalogRewardId: StreakRewardCatalogId;
}

export const PROGRESSIVE_STREAK_PERKS: ProgressiveStreakPerk[] = [
  {
    id: 'milestone-day-10-scholarship-guide',
    requiredDay: 10,
    category: 'milestone',
    title: '2027–2028 Scholarship Guide',
    subtitle: 'COMPEX, ICCR & SAARC merit waiver handbook',
    actionLabel: 'Download',
    catalogRewardId: 'scholarship-guide-pdf'
  },
  {
    id: 'milestone-day-20-noc-checklist',
    requiredDay: 20,
    category: 'milestone',
    title: 'Fee-Waiver & NOC Checklist',
    subtitle: 'NEB +2 transcript, TU equivalence & MoEST steps',
    actionLabel: 'Download',
    catalogRewardId: 'fee-waiver-checklist'
  },
  {
    id: 'milestone-day-30-priority-pass',
    requiredDay: 30,
    category: 'milestone',
    title: 'Priority Admission Pass',
    subtitle: 'Fast-track 1-on-1 counseling & offer letter desk',
    actionLabel: 'Claim Pass',
    catalogRewardId: 'priority-counseling-pass'
  },
  {
    id: 'milestone-day-40-doc-concierge',
    requiredDay: 40,
    category: 'milestone',
    title: 'SAARC Document Concierge',
    subtitle: 'End-to-end MoEST NOC, equivalence & trial support',
    actionLabel: 'Claim',
    catalogRewardId: 'saarc-document-concierge'
  }
];

export const STREAK_REWARDS_CATALOG: StreakRewardItem[] = [
  {
    id: 'scholarship-guide-pdf',
    title: '2027–2028 Scholarship Guide',
    subtitle: 'COMPEX, ICCR & up to 50% SAARC merit waiver handbook',
    requiredStreak: 10,
    actionLabel: 'Download',
    fileName: 'UniKhoj_2027_2028_Scholarship_Guide.txt'
  },
  {
    id: 'fee-waiver-checklist',
    title: 'Fee-Waiver & NOC Checklist',
    subtitle: 'NEB +2 transcript, TU equivalence & MoEST NOC checklist',
    requiredStreak: 20,
    actionLabel: 'Download',
    fileName: 'UniKhoj_SAARC_Fee_Waiver_Checklist.txt'
  },
  {
    id: 'priority-counseling-pass',
    title: 'Priority Admission Pass',
    subtitle: 'Fast-track 1-on-1 admission desk pass (Birgunj & Kathmandu)',
    requiredStreak: 30,
    actionLabel: 'Claim Pass'
  },
  {
    id: 'saarc-document-concierge',
    title: 'SAARC Document Concierge',
    subtitle: 'Complete Class 12th / TU equivalence & MoEST NOC filing help',
    requiredStreak: 40,
    actionLabel: 'Claim'
  }
];

export const CONTINUOUS_MILESTONE_TARGETS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;

export interface NextMilestoneInfo {
  previousTarget: number;
  nextTarget: number;
  daysRemaining: number;
  progressPercent: number;
  label: string;
}

/**
 * Computes the next continuous 10-day streak milestone without any upper cap.
 * Progresses strictly in 10-day intervals: 10 -> 20 -> 30 -> 40 -> 50 -> ...
 */
export function getNextContinuousMilestone(currentStreak: number): NextMilestoneInfo {
  const safeStreak = Math.max(1, Math.floor(Number(currentStreak) || 1));

  const previousTarget = Math.floor(safeStreak / 10) * 10;
  const nextTarget = previousTarget + 10;

  const span = Math.max(1, nextTarget - previousTarget);
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round(((safeStreak - previousTarget) / span) * 100))
  );

  return {
    previousTarget,
    nextTarget,
    daysRemaining: Math.max(0, nextTarget - safeStreak),
    progressPercent,
    label: `Day ${nextTarget}`
  };
}

export interface DailyStreakWindowDay {
  day: number;
  completed: boolean;
  isCurrent: boolean;
  isMilestoneDay: boolean;
}

export interface DailyStreakWindow {
  startDay: number;
  endDay: number;
  days: DailyStreakWindowDay[];
}

/**
 * Builds the active 10-day check-in window starting cleanly at Day 1..Day 10
 * (then Day 11..Day 20, Day 21..Day 30, etc.) for crisp compact daily UI rendering.
 */
export function getDailyStreakWindow(
  currentStreak: number,
  windowSize = 10
): DailyStreakWindow {
  const safeStreak = Math.max(1, Math.floor(Number(currentStreak) || 1));
  const safeSize = Math.max(5, Math.floor(windowSize));
  const cycleIndex = Math.floor((safeStreak - 1) / safeSize);
  const startDay = cycleIndex * safeSize + 1;
  const endDay = startDay + safeSize - 1;

  const days: DailyStreakWindowDay[] = [];
  for (let day = startDay; day <= endDay; day++) {
    days.push({
      day,
      completed: safeStreak >= day,
      isCurrent: safeStreak === day,
      isMilestoneDay: day % 10 === 0
    });
  }

  return { startDay, endDay, days };
}

export interface EvaluatedProgressivePerk extends ProgressiveStreakPerk {
  unlocked: boolean;
  claimed: boolean;
}

/**
 * Evaluates spaced 10-day milestone rewards strictly at Day 10, Day 20, Day 30, Day 40.
 * Zero rewards unlock during Days 1–9.
 */
export function getProgressiveRewardPerks(
  currentStreak: number,
  unlockedCatalogIds: string[] = [],
  claimedPerkIds: string[] = []
): EvaluatedProgressivePerk[] {
  const safeStreak = Math.max(1, Math.floor(Number(currentStreak) || 1));

  return PROGRESSIVE_STREAK_PERKS.map((perk) => {
    const unlockedByDay = safeStreak >= perk.requiredDay;
    const unlockedByCatalog = unlockedCatalogIds.includes(perk.catalogRewardId);
    const unlocked = unlockedByDay || unlockedByCatalog;
    const claimed = claimedPerkIds.includes(perk.id);
    return {
      ...perk,
      unlocked,
      claimed
    };
  });
}

function collectUnlockedRewardIdsForStreak(
  streak: number,
  existingRewards: string[]
): {
  nextRewards: string[];
  newlyUnlockedDays: number[];
} {
  const prevSet = new Set(existingRewards);
  const nextSet = new Set(existingRewards);
  const newlyUnlockedDays: number[] = [];

  for (const item of STREAK_REWARDS_CATALOG) {
    if (streak >= item.requiredStreak) {
      if (!prevSet.has(item.id)) {
        newlyUnlockedDays.push(item.requiredStreak);
      }
      nextSet.add(item.id);
    }
  }

  return {
    nextRewards: Array.from(nextSet),
    newlyUnlockedDays
  };
}

/**
 * Formats a Date object or ISO string into `YYYY-MM-DD` UTC calendar format.
 */
export function toCalendarDateString(dateInput: Date | string = new Date()): string {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    return dateInput.trim();
  }
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) {
    return new Date().toISOString().split('T')[0];
  }
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Computes exact calendar day difference (`targetDate - previousDate`) in days.
 */
export function getCalendarDayDifference(previousDateStr: string, targetDateStr: string): number {
  const prevClean = toCalendarDateString(previousDateStr);
  const targetClean = toCalendarDateString(targetDateStr);
  const [py, pm, pd] = prevClean.split('-').map(Number);
  const [ty, tm, td] = targetClean.split('-').map(Number);
  const prevUtc = Date.UTC(py, (pm || 1) - 1, pd || 1);
  const targetUtc = Date.UTC(ty, (tm || 1) - 1, td || 1);
  return Math.round((targetUtc - prevUtc) / (1000 * 60 * 60 * 24));
}

/**
 * Returns the student's current Milestone Badge based on their active continuous streak count.
 */
export function getStreakMilestoneBadge(currentStreak: number): StreakMilestoneBadge {
  const safeStreak = Math.max(1, Math.floor(Number(currentStreak) || 1));
  for (let i = STREAK_MILESTONE_BADGES.length - 1; i >= 0; i--) {
    if (safeStreak >= STREAK_MILESTONE_BADGES[i].minDays) {
      return STREAK_MILESTONE_BADGES[i];
    }
  }
  return STREAK_MILESTONE_BADGES[0];
}

/**
 * Evaluates a student's daily visit and returns the updated `StudentStreakState`
 * (`last_visit_date`, `current_streak`, `unlocked_rewards`) plus whether a mutation occurred.
 */
export function evaluateDailyVisitStreak(
  existing: Partial<StudentStreakState> | null | undefined,
  todayInput: Date | string = new Date()
): {
  state: StudentStreakState;
  didChange: boolean;
  newlyUnlocked5DayRewards: boolean;
  newlyUnlockedMilestoneDay: number | null;
} {
  const todayStr = toCalendarDateString(todayInput);
  const prevDateStr = existing?.last_visit_date ? toCalendarDateString(existing.last_visit_date) : '';
  const prevStreak = Math.max(0, Math.floor(Number(existing?.current_streak) || 0));
  const prevRewards = Array.isArray(existing?.unlocked_rewards)
    ? Array.from(new Set(existing.unlocked_rewards.filter(Boolean)))
    : [];

  let nextStreak = prevStreak;
  let nextVisitDate = todayStr;

  if (!prevDateStr || prevStreak <= 0) {
    nextStreak = Math.max(1, prevStreak || 1);
    nextVisitDate = todayStr;
  } else {
    const diffDays = getCalendarDayDifference(prevDateStr, todayStr);
    if (diffDays === 0) {
      nextStreak = Math.max(1, prevStreak);
      nextVisitDate = prevDateStr;
    } else if (diffDays === 1) {
      nextStreak = prevStreak + 1;
      nextVisitDate = todayStr;
    } else if (diffDays > 1) {
      nextStreak = 1;
      nextVisitDate = todayStr;
    } else {
      nextStreak = Math.max(1, prevStreak);
      nextVisitDate = prevDateStr;
    }
  }

  const { nextRewards, newlyUnlockedDays } = collectUnlockedRewardIdsForStreak(
    nextStreak,
    prevRewards
  );
  const newlyUnlockedMilestoneDay =
    newlyUnlockedDays.length > 0 ? Math.max(...newlyUnlockedDays) : null;

  const didChange =
    prevDateStr !== nextVisitDate ||
    prevStreak !== nextStreak ||
    nextRewards.length !== prevRewards.length;

  return {
    state: {
      last_visit_date: nextVisitDate,
      current_streak: nextStreak,
      unlocked_rewards: nextRewards
    },
    didChange,
    newlyUnlocked5DayRewards: newlyUnlockedMilestoneDay !== null,
    newlyUnlockedMilestoneDay
  };
}

/**
 * Advances the student's streak by +1 day (e.g., when checking in daily)
 * and unlocks spaced milestone rewards strictly at Day 10, Day 20, Day 30, and Day 40.
 */
export function advanceStreakMilestone(
  existing: Partial<StudentStreakState> | null | undefined,
  todayInput: Date | string = new Date()
): {
  state: StudentStreakState;
  newlyUnlocked5DayRewards: boolean;
  newlyUnlockedMilestoneDay: number | null;
} {
  const todayStr = toCalendarDateString(todayInput);
  const prevStreak = Math.max(1, Math.floor(Number(existing?.current_streak) || 1));
  const nextStreak = prevStreak + 1;

  const prevRewards = Array.isArray(existing?.unlocked_rewards)
    ? Array.from(new Set(existing.unlocked_rewards.filter(Boolean)))
    : [];

  const { nextRewards, newlyUnlockedDays } = collectUnlockedRewardIdsForStreak(
    nextStreak,
    prevRewards
  );
  const newlyUnlockedMilestoneDay =
    newlyUnlockedDays.length > 0 ? Math.max(...newlyUnlockedDays) : null;

  return {
    state: {
      last_visit_date: todayStr,
      current_streak: nextStreak,
      unlocked_rewards: nextRewards
    },
    newlyUnlocked5DayRewards: newlyUnlockedMilestoneDay !== null,
    newlyUnlockedMilestoneDay
  };
}

/**
 * Generates downloadable content for unlocked 10-Day / 20-Day Streak Rewards.
 */
export function buildUnlockedRewardDocumentContent(
  rewardId: StreakRewardCatalogId,
  studentName: string,
  userIdCode?: string
): { fileName: string; content: string } {
  const cleanName = (studentName || 'Verified Student').trim();
  const code = userIdCode || 'UID-NP-VERIFIED';

  if (rewardId === 'scholarship-guide-pdf') {
    return {
      fileName: 'UniKhoj_2027_2028_Scholarship_Guide.txt',
      content: [
        '====================================================================',
        'UNIKHOJ DAY-10 MILESTONE REWARD: 2027-2028 SCHOLARSHIP GUIDE',
        `Issued To: ${cleanName} (${code})`,
        'Milestone: 10-Day Dedicated Scholar',
        '====================================================================',
        '',
        '1. EMBASSY OF INDIA COMPEX SCHOLARSHIP SCHEME',
        '   - Coverage: 100% Tuition + Hostel Fee Waiver + Monthly Stipend',
        '   - Eligibility: NEB +2 Science (PCM) with min 60% in Physics, Chemistry, Math',
        '   - Portal: www.indembkathmandu.gov.in',
        '',
        '2. ICCR GOLDEN JUBILEE & ATAL BIHARI VAJPAYEE SCHOLARSHIP',
        '   - Coverage: Full Tuition Waiver + INR 18,000-25,000/mo Stipend',
        '   - Courses: B.Tech, BCA, BBA, B.Sc, B.Pharm, BA, M.Tech, MBA',
        '   - Portal: a2ascholarships.iccr.gov.in',
        '',
        '3. DIRECT SAARC MERIT TUITION WAIVERS (20% TO 50% WAIVER)',
        '   - 85%+ in NEB +2: Up to 50% Annual Tuition Fee Waiver',
        '   - 75% - 84% in NEB +2: 35% Annual Tuition Fee Waiver',
        '   - 65% - 74% in NEB +2: 25% SAARC Regional Concession',
        '',
        'Birgunj Head Office Support Desk: +977 9805007407 | unikhoj.com',
        '===================================================================='
      ].join('\n')
    };
  }

  return {
    fileName: 'UniKhoj_SAARC_Fee_Waiver_Checklist.txt',
    content: [
      '====================================================================',
      'UNIKHOJ DAY-20 MILESTONE REWARD: SAARC FEE-WAIVER & NOC CHECKLIST',
      `Issued To: ${cleanName} (${code})`,
      'Milestone: 20-Day Merit Applicant',
      '====================================================================',
      '',
      '[ ] 1. SEE (Class 10) Marksheet, Character & Provisional Certificate',
      '[ ] 2. NEB Class 12 Transcript, Character & Migration Certificate',
      '[ ] 3. Original Nepali Citizenship Certificate (Nagarikta) or Passport',
      '[ ] 4. MoEST No Objection Certificate (NOC) via noc.moest.gov.np',
      '[ ] 5. TU Curriculum Development Centre (CDC) Equivalence Check',
      '[ ] 6. Nepal Council Verification (NEC / NMC / NPC / NNC)',
      '[ ] 7. Institutional Bank Wire Form (Nepal SBI / Everest / Nabil Bank)',
      '',
      'Birgunj Head Office Verification Desk: +977 9805007407 | unikhoj.com',
      '===================================================================='
    ].join('\n')
  };
}
