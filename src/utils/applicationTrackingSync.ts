import type {
  AdmissionInquiry,
  ApplicationStage,
  DocumentUploadItem,
  University,
  UserAccount
} from '../types/index.ts';

export const LEGACY_MOCK_INQUIRY_IDS = new Set([
  'INQ-516658',
  'INQ-2026-001',
  'INQ-2026-002',
  'INQ-2026-003',
  'INQ-NP-101',
  'INQ-NP-102',
  'INQ-NP-103',
  'ADM-2026-081',
  'ADM-2026-079'
]);

const LEGACY_MOCK_NAMES = new Set(['rohan thapa', 'aarav subedi']);

/**
 * Returns the 6 standard document checklist items for any university application:
 * 1. SEE / Class 10 Marksheet & Character Certificate (REQUIRED)
 * 2. Class 12 (NEB) Transcript / Grade-sheet (REQUIRED)
 * 3. Nepali Citizenship Certificate or Passport (REQUIRED)
 * 4. Passport Size Color Photograph (OPTIONAL)
 * 5. Character Certificate (CC) (OPTIONAL)
 * 6. Migration / Transfer Certificate (OPTIONAL)
 */
export function createStandardApplicationDocuments(): DocumentUploadItem[] {
  return [
    {
      id: 'doc-see',
      name: 'SEE / Class 10 Marksheet & Character Certificate',
      description: 'Certified copy of SEE marksheet',
      required: true,
      status: 'Not Uploaded'
    },
    {
      id: 'doc-12-trans',
      name: 'Class 12 (NEB) Transcript / Grade-sheet',
      description: 'Showing subject-wise marks or internet result copy',
      required: true,
      status: 'Not Uploaded'
    },
    {
      id: 'doc-cit',
      name: 'Nepali Citizenship Certificate or Passport',
      description: 'Front & back scan of Nagarikta or Passport info page',
      required: true,
      status: 'Not Uploaded'
    },
    {
      id: 'doc-photo',
      name: 'Passport Size Color Photograph',
      description: 'Recent photograph with white background',
      required: false,
      status: 'Not Uploaded'
    },
    {
      id: 'doc-cc',
      name: 'Character Certificate (CC)',
      description: 'Class 12 / College Character Certificate',
      required: false,
      status: 'Not Uploaded'
    },
    {
      id: 'doc-migr',
      name: 'Migration / Transfer Certificate',
      description: 'Required before final university registration',
      required: false,
      status: 'Not Uploaded'
    }
  ];
}

/**
 * Validates that all required documents in the checklist have been uploaded.
 * Optional documents (Passport Size Color Photograph, Character Certificate (CC), Migration / Transfer Certificate)
 * do not block submission when empty.
 */
export function validateRequiredApplicationDocuments(
  documents: DocumentUploadItem[]
): {
  valid: boolean;
  missingRequiredIds: string[];
  missingRequiredNames: string[];
} {
  const missingRequired = (documents || []).filter(
    (doc) => doc.required && doc.status !== 'Uploaded' && doc.status !== 'Verified'
  );
  return {
    valid: missingRequired.length === 0,
    missingRequiredIds: missingRequired.map((d) => d.id),
    missingRequiredNames: missingRequired.map((d) => d.name)
  };
}

/**
 * Identifies hardcoded/seed dummy applications so they are never shown in Track or My Applications.
 */
export function isLegacyMockInquiry(
  inquiry: Partial<AdmissionInquiry> | null | undefined,
  currentUserEmail?: string,
  currentUserName?: string
): boolean {
  if (!inquiry) return true;
  const normId = String(inquiry.id || '').trim().toUpperCase();
  if (LEGACY_MOCK_INQUIRY_IDS.has(normId)) {
    return true;
  }
  if (inquiry.userId === 'usr-demo-nepali') {
    return true;
  }

  const inqName = String(inquiry.studentName || '').trim().toLowerCase();
  const userName = String(currentUserName || '').trim().toLowerCase();
  const inqEmail = String(inquiry.studentEmail || '').trim().toLowerCase();
  const userEmail = String(currentUserEmail || '').trim().toLowerCase();

  // Filter out pre-seeded "Rohan Thapa" and "Aarav Subedi" test rows unless the logged-in user actually has that email/name
  if (LEGACY_MOCK_NAMES.has(inqName)) {
    const emailMatchesUser = Boolean(userEmail && inqEmail && userEmail === inqEmail);
    const nameMatchesUser = Boolean(userName && inqName === userName);
    if (!emailMatchesUser && !nameMatchesUser) {
      return true;
    }
  }

  return false;
}

/**
 * Strictly checks whether an application belongs to the currently active user.
 */
export function doesInquiryBelongToUser(
  inquiry: AdmissionInquiry,
  currentUser: UserAccount | null
): boolean {
  if (!inquiry || !inquiry.id) return false;
  if (isLegacyMockInquiry(inquiry, currentUser?.email, currentUser?.name)) {
    return false;
  }

  if (currentUser) {
    const genericUserIds = new Set([
      'usr-demo-nepali',
      'usr-supabase-live',
      'usr-guest-nepali',
      'usr-nepali-student',
      'usr-guest-session'
    ]);

    const inqUserId = String(inquiry.userId || '').trim();
    const activeUserId = String(currentUser.id || '').trim();

    // When a record is bound to a non-generic user ID, ONLY that exact user ID may view it
    if (inqUserId && !genericUserIds.has(inqUserId)) {
      return Boolean(activeUserId && inqUserId === activeUserId);
    }

    const userEmail = (currentUser.email || '').trim().toLowerCase();
    const inqEmail = (inquiry.studentEmail || '').trim().toLowerCase();
    return Boolean(userEmail && inqEmail && userEmail === inqEmail);
  }

  // When not logged in, only show applications explicitly submitted in the current guest session
  return inquiry.userId === 'usr-guest-session';
}

/**
 * Computes the deduplicated list of real applications belonging to the current user.
 * Returns [] (0 applications) when the user has not applied to any university yet.
 */
export function getUserTrackedApplications(
  currentUser: UserAccount | null,
  allInquiries: AdmissionInquiry[]
): AdmissionInquiry[] {
  const mapById = new Map<string, AdmissionInquiry>();

  const candidates: AdmissionInquiry[] = [
    ...(currentUser?.inquiries || []),
    ...(allInquiries || [])
  ];

  for (const item of candidates) {
    if (!item || !item.id) continue;
    if (!doesInquiryBelongToUser(item, currentUser)) continue;
    const key = item.id.trim().toUpperCase();
    if (!mapById.has(key)) {
      mapById.set(key, item);
    }
  }

  return Array.from(mapById.values());
}

export interface BuildApplicationSubmissionParams {
  id: string;
  currentUser: UserAccount | null;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  permanentAddressNepal?: string;
  targetUniversityName: string;
  targetUniversityId?: string;
  countryCode?: string;
  countryName?: string;
  targetCourseName: string;
  targetCourseId?: string;
  currentQualification?: string;
  marksPercentage?: number | string;
  status?: ApplicationStage;
  counselorNotes?: string;
  documents?: DocumentUploadItem[];
  universities?: University[];
}

/**
 * Builds a complete, standardized AdmissionInquiry record from any application submission flow
 * (University Directory Apply modal, Compare quick apply, or + Submit Application form),
 * ensuring it is linked to the logged-in user's ID and email for immediate real-time tracking.
 */
export function buildTrackedApplicationFromSubmission(
  params: BuildApplicationSubmissionParams
): AdmissionInquiry {
  const matchedUni = (params.universities || []).find(
    (u) =>
      (params.targetUniversityId && u.id === params.targetUniversityId) ||
      u.name.toLowerCase() === params.targetUniversityName.trim().toLowerCase()
  );

  const matchedCourse = matchedUni?.courses.find(
    (c) =>
      (params.targetCourseId && c.id === params.targetCourseId) ||
      c.name.toLowerCase() === (params.targetCourseName || '').trim().toLowerCase()
  );

  const resolvedEmail = (
    params.currentUser?.email ||
    params.studentEmail ||
    'student@unikhoj.student'
  )
    .trim()
    .toLowerCase();

  const resolvedUserId = params.currentUser?.id || 'usr-guest-session';
  const resolvedName = (params.studentName || params.currentUser?.name || 'Nepali Student').trim();
  const resolvedPhone = (params.studentPhone || params.currentUser?.phone || '+977 9805007407').trim();
  const resolvedAddress = (
    params.permanentAddressNepal ||
    params.currentUser?.address ||
    params.currentUser?.cityInNepal ||
    'Kathmandu, Nepal'
  ).trim();

  const parsedPercentage =
    typeof params.marksPercentage === 'number' && !Number.isNaN(params.marksPercentage)
      ? params.marksPercentage
      : parseFloat(String(params.marksPercentage || '').replace(/[^0-9.]/g, '')) || 76.5;

  const docs =
    params.documents && params.documents.length > 0
      ? params.documents
      : createStandardApplicationDocuments();

  const missingDocumentsCount = docs.filter(
    (d) => d.required && d.status !== 'Uploaded' && d.status !== 'Verified'
  ).length;

  const cleanId = params.id.trim();
  const nowIso = new Date().toISOString();

  return {
    id: cleanId,
    userId: resolvedUserId,
    studentName: resolvedName,
    studentEmail: resolvedEmail,
    studentPhone: resolvedPhone,
    permanentAddressNepal: resolvedAddress,
    selectedUniversityId: params.targetUniversityId || matchedUni?.id || 'uni-selected',
    selectedUniversityName:
      params.targetUniversityName.trim() || matchedUni?.name || 'Selected University',
    selectedCourseId: params.targetCourseId || matchedCourse?.id || 'course-selected',
    selectedCourseName:
      (params.targetCourseName || '').trim() ||
      matchedCourse?.name ||
      params.currentUser?.courseInterest ||
      'Bachelor Program',
    countryCode: params.countryCode || matchedUni?.countryCode || 'IN',
    countryName: params.countryName || matchedUni?.countryName || matchedUni?.country || 'India',
    currentQualification:
      params.currentQualification ||
      params.currentUser?.qualification ||
      params.currentUser?.currentEducation ||
      'NEB +2 Science',
    marksPercentage: parsedPercentage,
    status: params.status || 'Inquiry Submitted',
    counselorNotes:
      params.counselorNotes ||
      `Tracking ID: ${cleanId}. Welcome to UniKhoj! Your admission application for ${
        params.targetUniversityName.trim() || 'your selected university'
      } has been securely logged and assigned to Senior Counselor Ankit at the Birgunj Head Office (+977 9805007407).`,
    documents: docs,
    missingDocumentsCount,
    createdAt: nowIso,
    updatedAt: nowIso,
    consentGiven: true
  };
}
