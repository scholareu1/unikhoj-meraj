/**
 * UniKhoj - Type Definitions
 * Tagline: One Dream | One Journey | One Khoj
 */

export type DegreeLevel = 'Bachelor' | 'Master' | 'Diploma' | 'Doctorate';

export type UniversityType =
  | 'Central / Government'
  | 'State Government'
  | 'INI / Government'
  | 'Deemed University'
  | 'Private University'
  | 'Institute of National Importance';

export type CourseStream = 
  | 'Engineering & Tech' 
  | 'Management' 
  | 'Medicine & Health' 
  | 'Applied Sciences' 
  | 'Law & Humanities'
  | 'Computer Applications & IT'
  | 'Pharmacy'
  | 'Polytechnic & Diploma'
  | 'Hospitality & Hotel Mgmt'
  | 'Design & Media';

export type PublishStatus = 'published' | 'draft' | 'archived';

export interface UniversityCourse {
  id: string;
  name: string;
  degree: string;
  stream: CourseStream | string;
  duration: string;
  annualTuitionINR: number;
  annualTuitionUSD?: number;
  eligibility: string;
  minPercentageNEB: number;
  scholarshipUpTo: string;
  seatsQuota?: string;
  publishStatus?: PublishStatus;
  updatedAt?: string;
  updatedBy?: string;
}

export interface University {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  city: string;
  state: string;
  country?: string;
  countryCode?: string;
  countryName?: string;
  established: number;
  type: UniversityType;
  nirfRanking?: number | string;
  rankingType?: 'NIRF' | 'QS' | 'THE' | 'ARWU' | string;
  rankingValue?: number | string;
  currency?: 'INR' | 'USD' | string;
  yearlyFeeMin?: number;
  yearlyFeeMax?: number;
  yearlyFeeDisplay?: string;
  tuitionFeeText?: string;
  intakeMonths?: string;
  naacGrade: 'A++' | 'A+' | 'A' | 'B++' | 'Unaccredited';
  logoUrl: string;
  logo_url?: string | null;
  bannerUrl: string;
  campusSize: string;
  officialWebsite: string;
  verifiedStatus: boolean;
  verifiedDate: string;
  verifiedAt?: string;
  officialLinkVerified?: boolean;
  officialLinkVerifiedAt?: string;
  overview: string;
  courses: UniversityCourse[];
  hostelFeesAnnualINR: {
    nonAc: number;
    ac: number;
  };
  messDetails: string;
  facilities: string[];
  placementStats: {
    averagePackageLPA: number;
    highestPackageLPA: number; // Domestic
    highestDomesticPackageLPA?: number;
    highestInternationalPackageLPA?: number;
    highestInternationalPackageText?: string;
    highestDomesticPackageText?: string;
    topRecruiters: string[];
    placementRatePercent: number;
  };
  scholarshipsAvailable: string[];
  admissionDeadlines: {
    session: string;
    deadlineDate?: string;
    isOngoing: boolean;
  };
  nepalSupport: {
    internationalDesk: boolean;
    nepaliStudentCount: number;
    nepaliAssociation: string;
    equivalenceSupport: boolean;
    borderPickupAvailable: boolean;
  };
  isSampleData: boolean;
  dataSource: string;
  publishStatus?: PublishStatus;
  isFeatured?: boolean;
  featuredPriority?: number;
  featuredAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export type ScholarshipCoverage = 
  | 'Full Tuition + Living + Stipend' 
  | '100% Tuition Waiver' 
  | '50% Tuition Waiver' 
  | '25-50% Tuition Waiver' 
  | 'Fixed Grant / Allowance';

export type ScholarshipType = 
  | 'Embassy of India Scheme' 
  | 'Indian Government (ICCR)' 
  | 'University SAARC Merit' 
  | 'Global Government / Embassy Grant'
  | 'International University Merit'
  | 'Need-Based / Financial Aid';

export interface Scholarship {
  id: string;
  title: string;
  name?: string;
  provider: string;
  country?: string;
  countryFlag?: string;
  logoUrl?: string;
  type: ScholarshipType;
  coverage: ScholarshipCoverage;
  fundingAmount: string;
  eligibleNationalities: string[];
  eligibleCourses: string[];
  eligibilityCriteria: string[];
  requiredDocuments: string[];
  applicationOpeningDate: string;
  applicationClosingDate: string;
  deadline?: string;
  officialLink: string;
  status: 'Open' | 'Upcoming' | 'Closing Soon' | 'Closed';
  verifiedDate: string;
  verifiedAt?: string;
  officialLinkVerified?: boolean;
  officialLinkVerifiedAt?: string;
  description: string;
  isSampleData: boolean;
  officialSource: string;
  pdfGuideUrl?: string;
  pdfGuideFileName?: string;
  publishStatus?: PublishStatus;
  updatedAt?: string;
  updatedBy?: string;
}

export interface UniMatchRuleConfig {
  courseWeight: number;
  academicWeight: number;
  budgetWeight: number;
  accreditationWeight: number;
  locationWeight: number;
  featuredBoostWeight?: number;
  hostelWeight?: number;
  minPassingPercentage: number;
  nprConversionRate: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface WebsiteFaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

export type AiAssistantModelId = 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';

export interface WebsiteContentConfig {
  aiWelcomeMessage: string;
  aiApprovedGuidanceNotes: string[];
  aiAssistantEnabled?: boolean;
  aiRagEnabled?: boolean;
  aiFeeCalculatorEnabled?: boolean;
  aiModel?: AiAssistantModelId;
  announcementBannerText: string;
  announcementBannerActive: boolean;
  heroTagline: string;
  supportOfficeHours: string;
  faqs: WebsiteFaqItem[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface UniMatchProfile {
  studentName?: string;
  studentEmail?: string;
  studentPhone?: string;
  nationality?: string;
  currentQualification: string; // e.g. "NEB +2 Science", "NEB +2 Management", "Diploma", "Bachelor Degree"
  stream?: string;
  percentage: number;
  entranceExamStatus?: string; // e.g. "Direct Admission (+2 Merit Quota)", "JEE Main", "NEET UG", "CUET UG"
  entranceExamScore?: string;
  preferredDegree: string; // e.g. "B.Tech", "BBA", "BSc Nursing", "BCA", "MBA", "MCA", "Diploma in Engineering"
  preferredStream: string;
  preferredStates: string[];
  annualTuitionBudgetINR: number;
  annualLivingBudgetINR?: number;
  requiresHostel?: boolean;
  hostelRequired?: 'AC' | 'Non-AC' | 'Any' | 'Not Required' | string;
  scholarshipPriority?: 'High' | 'Medium' | 'Low' | string;
  hostelPreference?: 'Any' | 'Non-AC' | 'AC' | 'Day Scholar';
  englishTestStatus?: 'None / Not Appeared' | 'IELTS 6.0+' | 'Not Required by University';
  scholarshipNeed?: 'High Priority' | 'Moderate / Nice to have' | 'Not Needed / Self-Financed';
  careerInterests?: string[];
  careerGoal?: string;
}

export interface UniMatchResult {
  university: University;
  matchScore: number;
  reasons: string[];
  budgetFit: 'Well within budget' | 'Within budget' | 'Slightly above budget' | 'Above budget';
  eligibleCourses: UniversityCourse[];
  matchedCourse?: UniversityCourse;
  passesHardFilter?: boolean;
  hardFilterRejectionReason?: 'program_unavailable' | 'below_percentage_cutoff' | 'exceeds_budget' | null;
  grossAnnualTuitionINR?: number;
  scholarshipWaiverINR?: number;
  scholarshipWaiverPercent?: number;
  effectiveAnnualFeeINR?: number;
  estimatedHostelAnnualINR?: number;
  budgetTier?: 'Tier A' | 'Tier B' | 'Tier C';
  accreditationScore?: number;
  factorsBreakdown?: {
    courseScore?: number;
    academicsScore: number;
    budgetScore: number;
    locationScore: number;
    scholarshipScore: number;
    accreditationScore?: number;
    featuredBoostScore?: number;
    hostelCostINR?: number;
    totalAnnualEstimatedINR?: number;
    matchSummaryReason?: string;
  };
  estimatedLivingCostINR?: number;
  verifiedDeadlines?: string;
  isDeadlineOngoing?: boolean;
}

export interface SeniorMentor {
  id: string;
  name: string;
  fromCityNepal: string;
  currentUniversity: string;
  universityId: string;
  course: string;
  yearOfStudy: string;
  avatarUrl: string;
  verifiedBadge: boolean;
  languages: string[];
  helpfulAnswersCount: number;
  about: string;
  contactConsentGiven: boolean;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface QuestionAnswer {
  id: string;
  question: string;
  category: 'Admission & Visas' | 'Campus Life & Hostels' | 'Fees & Scholarships' | 'NEB Equivalence' | 'Food & Culture';
  askedBy: string;
  askedDate: string;
  answers: {
    id: string;
    mentorName: string;
    mentorUni: string;
    mentorFrom: string;
    answerText: string;
    answeredDate: string;
    isVerifiedStudent: boolean;
    upvotes: number;
  }[];
}

export interface DocumentUploadItem {
  id: string;
  name: string;
  description: string;
  required: boolean;
  status: 'Not Uploaded' | 'Uploaded' | 'Verified' | 'Needs Reupload';
  fileName?: string;
  fileSize?: string;
  uploadedAt?: string;
  previewUrl?: string;
  mimeType?: string;
}

export type ApplicationStage =
  | 'Inquiry Submitted'
  | 'Documents Under Review'
  | 'Under Counselor Review'
  | 'Eligibility Verified'
  | 'Documents Verified'
  | 'Provisional Offer Received'
  | 'Offer Letter Issued'
  | 'Admission & Transit Complete'
  | 'Enrollment Confirmed'
  | 'Enrolled';

export interface AdmissionInquiry {
  id: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  permanentAddressNepal: string;
  selectedUniversityId: string;
  selectedUniversityName: string;
  selectedCourseId: string;
  selectedCourseName: string;
  countryCode?: string;
  countryName?: string;
  currentQualification: string;
  marksPercentage: number;
  status: ApplicationStage;
  counselorNotes?: string;
  documents: DocumentUploadItem[];
  missingDocumentsCount: number;
  createdAt: string;
  updatedAt: string;
  consentGiven: boolean;
}

export interface UserAccount {
  id: string;
  userIdCode?: string; // e.g. UID-NP-9428
  name: string;
  email: string;
  phone: string;
  role: 'student' | 'admin' | 'counselor' | 'mentor' | 'owner';
  cityInNepal?: string;
  address?: string;
  currentEducation?: string;
  qualification?: string;
  courseInterest?: string;
  preferredStream?: string;
  marksPercentage?: number;
  avatar?: string;
  savedUniversityIds: string[];
  savedScholarshipIds: string[];
  compareListIds: string[];
  savedMatchProfile?: UniMatchProfile;
  inquiries: AdmissionInquiry[];
  isVerified: boolean;
  verifiedAt?: string;
  isProfileComplete?: boolean;
  last_visit_date?: string;
  current_streak?: number;
  unlocked_rewards?: string[];
}

export type UserProfile = UserAccount;

export type LeadStatus = 
  | 'New' 
  | 'Contacted' 
  | 'Verified'
  | 'Applied' 
  | 'Admitted'
  | 'Information collected'
  | 'Awaiting human review'
  | 'Student matching'
  | 'Meeting pending'
  | 'Meeting confirmed'
  | 'Completed'
  | 'Qualified'
  | 'Counseling Scheduled' 
  | 'Documents Received' 
  | 'Offer Letter Issued' 
  | 'Enrolled' 
  | 'Archived';

export type LeadInquiryCategory = 
  | 'Free Expert Career Advice'
  | 'University Admission' 
  | 'Scholarship Assistance' 
  | 'COMPEX Quota' 
  | 'UniMatch Profile Guidance' 
  | 'University Comparison' 
  | '50+ Scholarships Pack' 
  | 'Ambassador Connection' 
  | 'General Contact' 
  | 'Hostel & Living Guidance';

export interface StudentLead {
  id: string; // e.g. LEAD-2026-8491
  timestamp: string; // ISO date
  studentName: string;
  email: string;
  phone: string;
  inquiryCategory: LeadInquiryCategory | string;
  interestedUniversity?: string;
  interestedUniversityId?: string;
  countryCode?: string;
  countryName?: string;
  course?: string;
  budget?: string | number;
  academicDetails?: {
    currentQualification?: string;
    marksPercentage?: number;
    stream?: string;
    entranceExam?: string;
  };
  cityNepal?: string;
  message?: string;
  sourcePage: string;
  consentStatus: boolean;
  assignedStaff: string; // e.g. "Birgunj Head Office", "Kathmandu Desk", "Delhi Liaison"
  leadStatus: LeadStatus;
  contactStatus?: 'Pending' | 'WhatsApp Sent' | 'Called' | 'Connected';
  verificationStatus?: 'Unverified' | 'Verified';
  verifiedAt?: string;
  sessionId?: string;
  preferredUniversities?: string[];
  requiresHostel?: boolean;
  followUpNotes?: string;
  followUpDate?: string;
  emailNotification: {
    status: 'Sent' | 'Queued' | 'Failed';
    recipient: string; // "contact@unikhoj.com"
    subject: string;
    sentAt?: string;
    attempts: number;
    lastAttemptAt?: string;
    errorMessage?: string;
  };
  ipAddress?: string;
}

export interface StorySlide {
  title: string;
  text: string;
  highlight?: string;
  ctaText: string;
  ctaLink?: string;
  imageUrl?: string;
  actionTab?: string;
  actionAuth?: boolean;
  durationSeconds?: number;
}

export interface StoryItem {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  badge?: string;
  iconBg: string;
  imageUrl?: string;
  isUniKhojLogo?: boolean;
  author: string;
  durationSeconds?: number;
  isActive?: boolean;
  order?: number;
  headline?: string;
  description?: string;
  ctaText?: string;
  ctaLink?: string;
  createdAt?: string;
  updatedAt?: string;
  slides: StorySlide[];
}
