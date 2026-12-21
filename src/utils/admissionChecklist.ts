import type { DocumentUploadItem, ApplicationStage } from '../types/index.ts';
import { validateNepalPhone } from './phoneValidation.ts';

export type AdmissionDocIconKey =
  | 'class10'
  | 'class12'
  | 'citizenship'
  | 'photo'
  | 'character'
  | 'migration'
  | 'passport';

export interface CompactAdmissionDocItem extends DocumentUploadItem {
  shortLabel: string;
  hint: string;
  iconKey: AdmissionDocIconKey;
}

export type AdmissionFieldErrorKey =
  | 'studentName'
  | 'studentPhone'
  | 'studentEmail'
  | 'permanentAddress'
  | 'marksPercentage';

export interface AdmissionValidationInput {
  studentName: string;
  studentPhone: string;
  studentEmail: string;
  permanentAddress: string;
  marksPercentage: string;
  documents: CompactAdmissionDocItem[];
}

export interface AdmissionValidationResult {
  valid: boolean;
  fieldErrors: Partial<Record<AdmissionFieldErrorKey, string>>;
  docErrors: Record<string, string>;
  firstErrorTargetId: string | null;
}

export type AdmissionViewState = 'apply_cta' | 'form' | 'tracker';

export const MANDATORY_ADMISSION_DOC_IDS = ['doc-see', 'doc-12-trans', 'doc-cit'] as const;

export const TRACKER_FOUR_STEPS = [
  'Applied',
  'Verified',
  'University Review',
  'Offer Letter'
] as const;

/**
 * Returns the compact document checklist with:
 * - 3 strictly mandatory documents: Class 10th Marksheet, Class 12th Marksheet / Certificate, Citizenship Certificate
 * - 4 optional documents: Recent Photo, Character Certificate, Migration Certificate, Passport
 */
export function createCompactAdmissionDocuments(): CompactAdmissionDocItem[] {
  return [
    {
      id: 'doc-see',
      name: 'Class 10th Marksheet',
      shortLabel: 'Class 10th Marksheet',
      description: 'SEE / Class 10 marksheet or grade-sheet scan',
      hint: 'SEE / 10th marksheet',
      iconKey: 'class10',
      required: true,
      status: 'Not Uploaded'
    },
    {
      id: 'doc-12-trans',
      name: 'Class 12th Marksheet / Certificate',
      shortLabel: 'Class 12th Marksheet / Certificate',
      description: 'NEB +2 transcript, marksheet, or certificate',
      hint: 'NEB +2 marksheet / certificate',
      iconKey: 'class12',
      required: true,
      status: 'Not Uploaded'
    },
    {
      id: 'doc-cit',
      name: 'Citizenship Certificate',
      shortLabel: 'Citizenship Certificate',
      description: 'Front & back copy of Nepali Citizenship (Nagarikta)',
      hint: 'Required for Nepali Citizens',
      iconKey: 'citizenship',
      required: true,
      status: 'Not Uploaded'
    },
    {
      id: 'doc-photo',
      name: 'Recent Photo',
      shortLabel: 'Recent Photo',
      description: 'Passport-size photo with plain background',
      hint: 'Plain background',
      iconKey: 'photo',
      required: false,
      status: 'Not Uploaded'
    },
    {
      id: 'doc-cc',
      name: 'Character Certificate',
      shortLabel: 'Character Certificate',
      description: 'Class 12th / College Character Certificate',
      hint: 'Class 12th / College',
      iconKey: 'character',
      required: false,
      status: 'Not Uploaded'
    },
    {
      id: 'doc-migr',
      name: 'Migration Certificate',
      shortLabel: 'Migration Certificate',
      description: 'Board or college migration copy',
      hint: 'Provisional or original',
      iconKey: 'migration',
      required: false,
      status: 'Not Uploaded'
    },
    {
      id: 'doc-passport',
      name: 'Passport',
      shortLabel: 'Passport',
      description: 'Passport bio-data page (Optional)',
      hint: 'Bio-data page',
      iconKey: 'passport',
      required: false,
      status: 'Not Uploaded'
    }
  ];
}

/**
 * Computes checklist completion summary strictly counting the 3 mandatory documents.
 */
export function getCompactChecklistSummary(documents: CompactAdmissionDocItem[]): {
  uploadedCount: number;
  totalCount: number;
  requiredUploadedCount: number;
  requiredTotalCount: number;
  missingRequiredLabels: string[];
  isReadyToSubmit: boolean;
} {
  const list = documents || [];
  const uploadedCount = list.filter((d) => d.status === 'Uploaded' || d.status === 'Verified').length;
  const requiredDocs = list.filter((d) => d.required);
  const missingRequired = requiredDocs.filter(
    (d) => d.status !== 'Uploaded' && d.status !== 'Verified'
  );

  return {
    uploadedCount,
    totalCount: list.length,
    requiredUploadedCount: requiredDocs.length - missingRequired.length,
    requiredTotalCount: requiredDocs.length,
    missingRequiredLabels: missingRequired.map((d) => d.shortLabel || d.name),
    isReadyToSubmit: missingRequired.length === 0
  };
}

/**
 * Validates all required form fields and all 3 mandatory documents before submission.
 * Returns structured fieldErrors, docErrors, and the DOM id of the first missing field for smooth scroll.
 */
export function validateAdmissionSubmission(
  input: AdmissionValidationInput
): AdmissionValidationResult {
  const fieldErrors: Partial<Record<AdmissionFieldErrorKey, string>> = {};
  const docErrors: Record<string, string> = {};
  let firstErrorTargetId: string | null = null;

  const setFirst = (id: string) => {
    if (!firstErrorTargetId) firstErrorTargetId = id;
  };

  if (!input.studentName.trim()) {
    fieldErrors.studentName = 'Required — enter your full name';
    setFirst('admission-field-studentName');
  }
  const phoneCheck = validateNepalPhone(input.studentPhone);
  if (!phoneCheck.valid) {
    fieldErrors.studentPhone = phoneCheck.error!;
    setFirst('admission-field-studentPhone');
  }
  if (!input.studentEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.studentEmail.trim())) {
    fieldErrors.studentEmail = 'Required — enter a valid email address';
    setFirst('admission-field-studentEmail');
  }
  if (!input.permanentAddress.trim()) {
    fieldErrors.permanentAddress = 'Required — enter your city in Nepal';
    setFirst('admission-field-permanentAddress');
  }

  const parsedMarks = parseFloat(input.marksPercentage);
  if (!input.marksPercentage.trim() || Number.isNaN(parsedMarks) || parsedMarks < 30 || parsedMarks > 100) {
    fieldErrors.marksPercentage = 'Required — enter valid percentage (30–100)';
    setFirst('admission-field-marksPercentage');
  }

  const requiredDocs = (input.documents || []).filter((d) => d.required);
  for (const doc of requiredDocs) {
    if (doc.status !== 'Uploaded' && doc.status !== 'Verified') {
      docErrors[doc.id] = `Required — please upload ${doc.shortLabel}`;
      setFirst(`admission-doc-${doc.id}`);
    }
  }

  const valid =
    Object.keys(fieldErrors).length === 0 && Object.keys(docErrors).length === 0;

  return {
    valid,
    fieldErrors,
    docErrors,
    firstErrorTargetId
  };
}

/**
 * Resolves the strict mutually-exclusive view state so the big + Apply CTA, Form, and Tracker never stack.
 */
export function resolveAdmissionViewState(params: {
  isFormOpen: boolean;
  submittedApplicationsCount: number;
  isAuthenticated?: boolean;
}): AdmissionViewState {
  if (params.isAuthenticated === false) return 'apply_cta';
  if (params.isFormOpen) return 'form';
  if (params.submittedApplicationsCount > 0) return 'tracker';
  return 'apply_cta';
}

/**
 * Maps an ApplicationStage to a clean 4-step stepper index (0..3) and compact display status pill.
 * Steps: 0 = Applied, 1 = Verified, 2 = University Review, 3 = Offer Letter
 */
export function mapStageToCompactTracker(stage: ApplicationStage | string): {
  stepIndex: number;
  statusLabel: string;
  pillTone: 'blue' | 'amber' | 'emerald';
} {
  const normalized = String(stage || '').toLowerCase();
  if (normalized.includes('enrolled') || normalized.includes('offer')) {
    return {
      stepIndex: 3,
      statusLabel: normalized.includes('enrolled') ? 'Enrolled' : 'Offer Issued',
      pillTone: 'emerald'
    };
  }
  if (
    normalized.includes('university') ||
    normalized.includes('review') ||
    normalized.includes('verification')
  ) {
    return {
      stepIndex: 2,
      statusLabel: 'Under Review',
      pillTone: 'amber'
    };
  }
  if (normalized.includes('verified')) {
    return {
      stepIndex: 1,
      statusLabel: 'Verified',
      pillTone: 'amber'
    };
  }
  return {
    stepIndex: 0,
    statusLabel: 'Submitted',
    pillTone: 'blue'
  };
}

export function resolveInitialApplyExpanded(hasPreselectedUniversity: boolean): boolean {
  return Boolean(hasPreselectedUniversity);
}
