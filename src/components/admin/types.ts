import { StudentLead, University, Scholarship, UniversityCourse, LeadStatus } from '../../types/index.ts';

export type AdminRole = 'owner';

export type AdminNavTab =
  | 'overview'
  | 'leads'
  | 'universities'
  | 'courses'
  | 'scholarships'
  | 'unimatch'
  | 'connections'
  | 'admissions'
  | 'content'
  | 'email'
  | 'analytics'
  | 'verification'
  | 'settings';

export interface AdminRoleConfig {
  id: AdminRole;
  title: string;
  badgeLabel: string;
  description: string;
  allowedTabs: AdminNavTab[];
  canEditLeads: boolean;
  canDeleteLeads: boolean;
  canExportData: boolean;
  canManageContent: boolean;
  canManageSystem: boolean;
}

export const ADMIN_ROLES: Record<AdminRole, AdminRoleConfig> = {
  owner: {
    id: 'owner',
    title: 'Owner',
    badgeLabel: 'Owner',
    description: 'Direct owner access to all live catalog modules, leads, admissions, and platform settings.',
    allowedTabs: [
      'overview', 'leads', 'universities', 'courses', 'scholarships',
      'unimatch', 'connections', 'admissions', 'content', 'email',
      'analytics', 'verification', 'settings'
    ],
    canEditLeads: true,
    canDeleteLeads: true,
    canExportData: true,
    canManageContent: true,
    canManageSystem: true
  }
};

export interface InternalNote {
  id: string;
  author: string;
  text: string;
  timestamp: string;
}

export interface AdminAdmissionCase {
  id: string;
  leadId?: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  permanentAddressNepal: string;
  selectedUniversityId: string;
  selectedUniversityName: string;
  selectedCourseId: string;
  selectedCourseName: string;
  intake: string;
  currentQualification: string;
  marksPercentage: number;
  status: 'Inquiry Submitted' | 'Documents Under Review' | 'Eligibility Verified' | 'Provisional Offer Received' | 'Admission & Transit Complete';
  counselorNotes?: string;
  assignedStaff: string;
  documents: {
    id: string;
    name: string;
    required: boolean;
    status: 'Not Uploaded' | 'Uploaded' | 'Verified' | 'Needs Reupload';
    fileName?: string;
    fileSize?: string;
    uploadedAt?: string;
  }[];
  missingDocumentsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CourseCatalogItem {
  id: string;
  name: string;
  degree: string;
  stream: string;
  duration: string;
  typicalAnnualFeeINR: number;
  eligibility: string;
  minPercentageNEB: number;
  scholarshipQuota: string;
  pathways: ('Class 10 / SEE' | 'Class 12 / NEB +2' | 'CTEVT 3-Yr Diploma' | 'Bachelor Degree')[];
  offeringUniversitiesCount: number;
  sampleUniversities: string[];
}
