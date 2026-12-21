import type {
  University,
  UniversityCourse,
  Scholarship,
  SeniorMentor,
  PublishStatus
} from '../types/index.ts';
import { normalizePublishStatus } from './platformEnhancements.ts';

export interface StandaloneCourseRecord {
  id: string;
  name: string;
  degree: string;
  stream: string;
  duration: string;
  annualTuitionINR: number;
  minPercentageNEB: number;
  eligibility: string;
  scholarshipUpTo: string;
  universityId: string;
  universityName: string;
  universityShortName?: string;
  publishStatus?: PublishStatus;
  updatedAt?: string;
  updatedBy?: string;
}

export interface AdminOverviewStats {
  totalStudents: number;
  totalLeads: number;
  pendingAdmissions: number;
  totalUniversities: number;
  publishedUniversities: number;
  featuredUniversities: number;
  draftUniversities: number;
  totalCourses: number;
  totalScholarships: number;
  activeScholarships: number;
  totalMentors: number;
  activeMentors: number;
}

/**
 * Validates user-supplied URLs to block javascript: / data: / vbscript: injection.
 */
export function sanitizeSafeUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Strict Zero-Default filter for public Student Mentors.
 * Only explicitly added, active mentors are visible on public Connect with Students pages.
 */
export function filterActivePublicMentors(mentors: SeniorMentor[] | null | undefined): SeniorMentor[] {
  if (!Array.isArray(mentors) || mentors.length === 0) return [];
  return mentors.filter((m) => Boolean(m && m.id && m.name?.trim() && m.isActive !== false));
}

/**
 * Returns true if a mentor ID matches legacy seeded placeholder mentors (mentor-1..mentor-12).
 */
export function isLegacySeededMentorId(id?: string): boolean {
  if (!id || typeof id !== 'string') return false;
  return /^mentor-(?:[1-9]|1[0-2])$/.test(id.trim());
}

/**
 * Computes real live database overview statistics with zero hardcoded mock numbers.
 */
export function computeAdminOverviewStats(input: {
  registeredStudentsCount: number;
  leadsCount: number;
  pendingAdmissionsCount: number;
  universities: University[];
  scholarships: Scholarship[];
  mentors: SeniorMentor[];
  standaloneCourses?: StandaloneCourseRecord[];
}): AdminOverviewStats {
  const unis = Array.isArray(input.universities) ? input.universities : [];
  const schs = Array.isArray(input.scholarships) ? input.scholarships : [];
  const mtrs = Array.isArray(input.mentors) ? input.mentors : [];
  const extraCourses = Array.isArray(input.standaloneCourses) ? input.standaloneCourses : [];

  const publishedUniversities = unis.filter((u) => normalizePublishStatus(u.publishStatus) === 'published').length;
  const featuredUniversities = unis.filter((u) => Boolean(u.isFeatured)).length;
  const draftUniversities = unis.filter((u) => normalizePublishStatus(u.publishStatus) === 'draft').length;

  const seenCourseKeys = new Set<string>();
  unis.forEach((u) => {
    (Array.isArray(u.courses) ? u.courses : []).forEach((c) => {
      if (c && c.id) {
        seenCourseKeys.add(`${u.id}::${c.id}`);
      }
    });
  });
  extraCourses.forEach((c) => {
    if (c && c.id) {
      seenCourseKeys.add(`${c.universityId || 'global'}::${c.id}`);
    }
  });

  const activeScholarships = schs.filter(
    (s) =>
      normalizePublishStatus(s.publishStatus) === 'published' &&
      (s.status === 'Open' || s.status === 'Closing Soon' || s.status === 'Upcoming')
  ).length;

  const activeMentors = filterActivePublicMentors(mtrs).length;

  return {
    totalStudents: Math.max(0, Number(input.registeredStudentsCount) || 0),
    totalLeads: Math.max(0, Number(input.leadsCount) || 0),
    pendingAdmissions: Math.max(0, Number(input.pendingAdmissionsCount) || 0),
    totalUniversities: unis.length,
    publishedUniversities,
    featuredUniversities,
    draftUniversities,
    totalCourses: seenCourseKeys.size,
    totalScholarships: schs.length,
    activeScholarships,
    totalMentors: mtrs.length,
    activeMentors
  };
}

/**
 * Optimistically toggles publishStatus ('published' <-> 'draft') or isFeatured on a university list.
 */
export function applyUniversityQuickToggle(
  universities: University[],
  id: string,
  patch: Partial<Pick<University, 'publishStatus' | 'isFeatured' | 'featuredPriority' | 'featuredAt'>>,
  actor = 'Owner'
): University[] {
  const nowIso = new Date().toISOString();
  const today = nowIso.split('T')[0];

  return universities.map((uni) => {
    if (uni.id !== id) return uni;
    const nextFeatured =
      typeof patch.isFeatured === 'boolean' ? patch.isFeatured : Boolean(uni.isFeatured);
    const nextStatus =
      patch.publishStatus !== undefined
        ? normalizePublishStatus(patch.publishStatus)
        : normalizePublishStatus(uni.publishStatus);

    return {
      ...uni,
      publishStatus: nextStatus,
      isFeatured: nextFeatured,
      featuredPriority: nextFeatured ? (patch.featuredPriority ?? 0) : undefined,
      featuredAt: nextFeatured ? (patch.featuredAt ?? nowIso) : undefined,
      updatedAt: today,
      updatedBy: actor
    };
  });
}

/**
 * Applies a Course add/update/delete mutation directly onto the universities array so frontend
 * listings, filters, and university detail modals sync instantaneously.
 */
export function applyCourseMutationToUniversities(
  universities: University[],
  action: 'upsert' | 'delete',
  course: Partial<UniversityCourse> & { id: string; universityId: string; previousUniversityId?: string }
): University[] {
  const today = new Date().toISOString().split('T')[0];

  if (action === 'delete') {
    return universities.map((u) => {
      if (u.id !== course.universityId) return u;
      return {
        ...u,
        courses: (u.courses || []).filter((c) => c.id !== course.id),
        updatedAt: today
      };
    });
  }

  const cleanCourse: UniversityCourse = {
    id: course.id,
    name: course.name || 'Course',
    degree: course.degree || 'Bachelor',
    stream: course.stream || 'Engineering & Tech',
    duration: course.duration || '4 Years',
    annualTuitionINR: Number(course.annualTuitionINR) || 0,
    eligibility: course.eligibility || 'Class 12 / NEB Pass',
    minPercentageNEB: Number(course.minPercentageNEB) || 50,
    scholarshipUpTo: course.scholarshipUpTo || 'SAARC Merit Waiver',
    publishStatus: course.publishStatus || 'published',
    updatedAt: today,
    updatedBy: course.updatedBy || 'Owner'
  };

  return universities.map((u) => {
    if (
      course.previousUniversityId &&
      course.previousUniversityId !== course.universityId &&
      u.id === course.previousUniversityId
    ) {
      return {
        ...u,
        courses: (u.courses || []).filter((c) => c.id !== course.id),
        updatedAt: today
      };
    }

    if (u.id !== course.universityId) return u;

    const existingList = Array.isArray(u.courses) ? u.courses : [];
    const exists = existingList.some((c) => c.id === cleanCourse.id);
    const nextCourses = exists
      ? existingList.map((c) => (c.id === cleanCourse.id ? cleanCourse : c))
      : [cleanCourse, ...existingList];

    return {
      ...u,
      courses: nextCourses,
      updatedAt: today
    };
  });
}
