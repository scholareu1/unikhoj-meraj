import type { Scholarship, StudentLead, University, UserAccount, LeadStatus } from '../types/index.ts';
import { evaluateProfileVerification } from './profileVerification.ts';

export type ActivityEventType =
  | 'university_view'
  | 'course_click'
  | 'scholarship_view'
  | 'item_saved'
  | 'compare_add'
  | 'unimatch_submit'
  | 'document_viewed'
  | 'document_downloaded'
  | 'document_unlocked'
  | 'document_uploaded'
  | 'profile_updated'
  | 'streak_checkin'
  | 'admission_started'
  | 'inquiry_submit'
  | 'cta_click';

export interface StudentActivityLogEntry {
  id: string;
  sessionId: string;
  userId?: string;
  leadId?: string;
  studentPhone?: string;
  studentEmail?: string;
  eventType: ActivityEventType;
  targetId?: string;
  targetName: string;
  sourcePage: string;
  metadata?: Record<string, string | number | boolean | undefined>;
  timestamp: string;
}

export interface RankedInterestItem {
  name: string;
  count: number;
  lastTimestamp: string;
}

export interface DashboardInquirySourceSummary {
  totalEvents: number;
  totalLeads: number;
  uniqueSessions: number;
  topUniversities: RankedInterestItem[];
  topCourses: RankedInterestItem[];
  topFeatures: RankedInterestItem[];
  inquirySources: RankedInterestItem[];
}

export interface PerLeadLiveInterests {
  totalClicks: number;
  topUniversities: RankedInterestItem[];
  topCourses: RankedInterestItem[];
  topFeatures: RankedInterestItem[];
  documentsInteractedCount: number;
  recentEvents: StudentActivityLogEntry[];
}

export interface CrmFunnelStage {
  key: string;
  label: string;
  count: number;
  percent: number;
}

export interface OverallCrmAnalyticsSummary {
  topInterests: {
    universities: RankedInterestItem[];
    courses: RankedInterestItem[];
    features: RankedInterestItem[];
  };
  documentAnalytics: {
    totalDocumentsUnlocked: number;
    totalDocumentsDownloaded: number;
    totalDocumentsViewed: number;
    totalDocumentsUploaded: number;
    totalDocumentActions: number;
    topRequestedDocuments: RankedInterestItem[];
    dropOffBeforeDocUploadPercent: number;
  };
  funnelMetrics: {
    totalStudents: number;
    activeStudents: number;
    inactiveStudents: number;
    profileVerificationRate: number;
    stages: CrmFunnelStage[];
  };
}

export type InlineApplicationStatus = 'New' | 'Contacted' | 'Verified' | 'Applied' | 'Admitted';
export type LeadContactStatus = 'Pending' | 'WhatsApp Sent' | 'Called' | 'Connected';
export type LeadVerificationStatus = 'Unverified' | 'Verified';

export const INLINE_APPLICATION_STATUSES: readonly InlineApplicationStatus[] = [
  'New',
  'Contacted',
  'Verified',
  'Applied',
  'Admitted'
] as const;

export const LEAD_CONTACT_STATUSES: readonly LeadContactStatus[] = [
  'Pending',
  'WhatsApp Sent',
  'Called',
  'Connected'
] as const;

const ALLOWED_LEAD_STATUSES = new Set<string>([
  'New',
  'Contacted',
  'Verified',
  'Applied',
  'Admitted',
  'Qualified',
  'Counseling Scheduled',
  'Documents Received',
  'Offer Letter Issued',
  'Enrolled',
  'Archived',
  'Information collected',
  'Awaiting human review',
  'Student matching',
  'Meeting pending',
  'Meeting confirmed',
  'Completed'
]);

const ALLOWED_ACTIVITY_TYPES = new Set<ActivityEventType>([
  'university_view',
  'course_click',
  'scholarship_view',
  'item_saved',
  'compare_add',
  'unimatch_submit',
  'document_viewed',
  'document_downloaded',
  'document_unlocked',
  'document_uploaded',
  'profile_updated',
  'streak_checkin',
  'admission_started',
  'inquiry_submit',
  'cta_click'
]);

export function sanitizeActivityEventType(raw: unknown): ActivityEventType {
  const s = String(raw || '').trim() as ActivityEventType;
  return ALLOWED_ACTIVITY_TYPES.has(s) ? s : 'cta_click';
}

export function normalizeLeadStatusValue(raw: unknown): LeadStatus {
  const val = String(raw || '').trim();
  if (ALLOWED_LEAD_STATUSES.has(val)) return val as LeadStatus;
  return 'New';
}

export function normalizeContactStatusValue(raw: unknown): LeadContactStatus {
  const val = String(raw || '').trim();
  if ((LEAD_CONTACT_STATUSES as readonly string[]).includes(val)) {
    return val as LeadContactStatus;
  }
  return 'Pending';
}

export function normalizeVerificationStatusValue(raw: unknown): LeadVerificationStatus {
  return String(raw || '').trim().toLowerCase() === 'verified' ? 'Verified' : 'Unverified';
}

export function normalizePhoneDigits10(phone?: string | null): string {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function normalizeEmailLower(email?: string | null): string {
  return String(email || '').trim().toLowerCase();
}

export function isDocumentActivityType(eventType: ActivityEventType): boolean {
  return (
    eventType === 'document_viewed' ||
    eventType === 'document_downloaded' ||
    eventType === 'document_unlocked' ||
    eventType === 'document_uploaded'
  );
}

export function formatActivityEventBadge(eventType: ActivityEventType): string {
  switch (eventType) {
    case 'university_view':
      return 'University Viewed';
    case 'course_click':
      return 'Course Explored';
    case 'scholarship_view':
      return 'Scholarship Viewed';
    case 'item_saved':
      return 'Shortlisted';
    case 'compare_add':
      return 'Added to Compare';
    case 'unimatch_submit':
      return 'UniMatch Run';
    case 'document_viewed':
      return 'Document Viewed';
    case 'document_downloaded':
      return 'Document Downloaded';
    case 'document_unlocked':
      return 'Reward Unlocked';
    case 'document_uploaded':
      return 'Document Uploaded';
    case 'profile_updated':
      return 'Profile Updated';
    case 'streak_checkin':
      return 'Streak Check-In';
    case 'admission_started':
      return 'Admission Started';
    case 'inquiry_submit':
      return 'Inquiry / Application';
    case 'cta_click':
    default:
      return 'Portal Interaction';
  }
}

export function formatFeatureLabel(eventType: ActivityEventType, sourcePage?: string): string {
  switch (eventType) {
    case 'university_view':
      return 'University Profiles';
    case 'course_click':
      return 'Course Explorer';
    case 'scholarship_view':
      return 'Scholarships Directory';
    case 'item_saved':
      return 'Saved Shortlist';
    case 'compare_add':
      return 'University Compare';
    case 'unimatch_submit':
      return 'UniMatch Finder';
    case 'document_viewed':
    case 'document_downloaded':
    case 'document_unlocked':
    case 'document_uploaded':
      return 'Document Vault & Guides';
    case 'profile_updated':
      return 'Student Profile Setup';
    case 'streak_checkin':
      return 'Daily Streak Engagement';
    case 'admission_started':
    case 'inquiry_submit':
      return 'Admission Workflow';
    case 'cta_click':
    default: {
      const sp = String(sourcePage || '').trim();
      return sp ? sp : 'Apply / CTA Click';
    }
  }
}

function rankCounts(
  entries: Array<{ name: string; timestamp: string }>,
  limit = 6
): RankedInterestItem[] {
  const map = new Map<string, { display: string; count: number; lastTimestamp: string }>();
  for (const item of entries) {
    const clean = String(item.name || '').trim();
    if (
      !clean ||
      clean.toLowerCase() === 'general inquiry' ||
      clean.toLowerCase() === 'not specified' ||
      clean.toLowerCase() === 'registered account'
    ) {
      continue;
    }
    const key = clean.toLowerCase();
    const existing = map.get(key);
    const ts = item.timestamp || '';
    if (existing) {
      existing.count += 1;
      if (ts > existing.lastTimestamp) existing.lastTimestamp = ts;
    } else {
      map.set(key, { display: clean, count: 1, lastTimestamp: ts });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count || b.lastTimestamp.localeCompare(a.lastTimestamp))
    .slice(0, limit)
    .map((v) => ({ name: v.display, count: v.count, lastTimestamp: v.lastTimestamp }));
}

export function aggregateInquirySourcesAndInterests(
  events: StudentActivityLogEntry[] = [],
  leads: StudentLead[] = []
): DashboardInquirySourceSummary {
  const uniEntries: Array<{ name: string; timestamp: string }> = [];
  const courseEntries: Array<{ name: string; timestamp: string }> = [];
  const featureEntries: Array<{ name: string; timestamp: string }> = [];
  const sourceEntries: Array<{ name: string; timestamp: string }> = [];
  const sessionIds = new Set<string>();

  for (const ev of events) {
    if (!ev) continue;
    if (ev.sessionId) sessionIds.add(ev.sessionId);
    const ts = ev.timestamp || '';
    featureEntries.push({
      name: formatFeatureLabel(ev.eventType, ev.sourcePage),
      timestamp: ts
    });

    if (
      ev.eventType === 'university_view' ||
      ev.eventType === 'compare_add' ||
      (ev.eventType === 'item_saved' && ev.metadata?.itemType === 'university')
    ) {
      uniEntries.push({ name: ev.targetName, timestamp: ts });
    } else if (ev.eventType === 'course_click') {
      courseEntries.push({ name: ev.targetName, timestamp: ts });
    } else if (ev.eventType === 'cta_click' && ev.metadata?.universityName) {
      uniEntries.push({ name: String(ev.metadata.universityName), timestamp: ts });
    } else if (
      (ev.eventType === 'unimatch_submit' ||
        ev.eventType === 'admission_started' ||
        ev.eventType === 'inquiry_submit') &&
      ev.metadata?.universityName
    ) {
      uniEntries.push({ name: String(ev.metadata.universityName), timestamp: ts });
    }
    if (ev.metadata?.courseName && ev.eventType !== 'course_click') {
      courseEntries.push({ name: String(ev.metadata.courseName), timestamp: ts });
    }
  }

  for (const lead of leads) {
    if (!lead) continue;
    const ts = lead.timestamp || '';
    const sourceLabel = String(lead.inquiryCategory || lead.sourcePage || 'Website Inquiry').trim();
    if (sourceLabel) {
      sourceEntries.push({ name: sourceLabel, timestamp: ts });
    }
    if (
      lead.interestedUniversity &&
      !lead.interestedUniversity.toLowerCase().includes('open to all') &&
      !lead.interestedUniversity.toLowerCase().includes('indian partner')
    ) {
      uniEntries.push({ name: lead.interestedUniversity, timestamp: ts });
    }
    if (
      lead.course &&
      !lead.course.toLowerCase().includes('undergraduate degree') &&
      !lead.course.toLowerCase().includes('not specified')
    ) {
      courseEntries.push({ name: lead.course, timestamp: ts });
    }
  }

  return {
    totalEvents: events.length,
    totalLeads: leads.length,
    uniqueSessions: sessionIds.size,
    topUniversities: rankCounts(uniEntries, 6),
    topCourses: rankCounts(courseEntries, 6),
    topFeatures: rankCounts(featureEntries, 6),
    inquirySources: rankCounts(sourceEntries, 6)
  };
}

export function getPerLeadLiveInterests(
  lead: Pick<StudentLead, 'id' | 'phone' | 'email' | 'sessionId'> & {
    allLeadIds?: string[];
    userId?: string;
  },
  events: StudentActivityLogEntry[] = []
): PerLeadLiveInterests {
  const leadIds = new Set<string>([lead.id, ...(lead.allLeadIds || [])].filter(Boolean));
  const userId = String(lead.userId || '').trim();
  const phoneKey = normalizePhoneDigits10(lead.phone);
  const emailKey = normalizeEmailLower(lead.email);
  const sid = String(lead.sessionId || '').trim();

  const matched = events
    .filter((ev) => {
      if (!ev) return false;
      if (userId && ev.userId && ev.userId === userId) return true;
      if (ev.leadId && leadIds.has(ev.leadId)) return true;
      if (sid && ev.sessionId && ev.sessionId === sid) return true;
      if (phoneKey && normalizePhoneDigits10(ev.studentPhone) === phoneKey) return true;
      if (emailKey && normalizeEmailLower(ev.studentEmail) === emailKey) return true;
      return false;
    })
    .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));

  const uniEntries: Array<{ name: string; timestamp: string }> = [];
  const courseEntries: Array<{ name: string; timestamp: string }> = [];
  const featureEntries: Array<{ name: string; timestamp: string }> = [];
  let documentsInteractedCount = 0;

  for (const ev of matched) {
    const ts = ev.timestamp || '';
    if (isDocumentActivityType(ev.eventType)) {
      documentsInteractedCount += 1;
    }
    featureEntries.push({
      name: formatFeatureLabel(ev.eventType, ev.sourcePage),
      timestamp: ts
    });
    if (
      ev.eventType === 'university_view' ||
      ev.eventType === 'compare_add' ||
      (ev.eventType === 'item_saved' && ev.metadata?.itemType === 'university')
    ) {
      uniEntries.push({ name: ev.targetName, timestamp: ts });
    } else if (ev.eventType === 'course_click') {
      courseEntries.push({ name: ev.targetName, timestamp: ts });
    } else if (ev.eventType === 'scholarship_view') {
      featureEntries.push({ name: ev.targetName, timestamp: ts });
    }
    if (ev.metadata?.universityName) {
      uniEntries.push({ name: String(ev.metadata.universityName), timestamp: ts });
    }
    if (ev.metadata?.courseName) {
      courseEntries.push({ name: String(ev.metadata.courseName), timestamp: ts });
    }
  }

  return {
    totalClicks: matched.length,
    topUniversities: rankCounts(uniEntries, 5),
    topCourses: rankCounts(courseEntries, 5),
    topFeatures: rankCounts(featureEntries, 5),
    documentsInteractedCount,
    recentEvents: matched
  };
}

export function computeOverallCrmAnalytics(input: {
  events?: StudentActivityLogEntry[];
  leads?: StudentLead[];
  registeredStudents?: UserAccount[];
  admissions?: Array<{
    studentEmail?: string;
    studentPhone?: string;
    documents?: Array<{ name?: string; status?: string; fileName?: string }>;
  }>;
  nowMs?: number;
}): OverallCrmAnalyticsSummary {
  const events = input.events || [];
  const leads = input.leads || [];
  const students = input.registeredStudents || [];
  const admissions = input.admissions || [];
  const nowMs = typeof input.nowMs === 'number' ? input.nowMs : Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  const baseSummary = aggregateInquirySourcesAndInterests(events, leads);

  // Document Analytics across activity events + student inquiries/admissions
  let totalDocumentsUnlocked = 0;
  let totalDocumentsDownloaded = 0;
  let totalDocumentsViewed = 0;
  let totalDocumentsUploaded = 0;
  const docRequests: Array<{ name: string; timestamp: string }> = [];
  const studentsWithDocUpload = new Set<string>();

  for (const ev of events) {
    if (!ev) continue;
    const ts = ev.timestamp || '';
    const identityKey =
      normalizeEmailLower(ev.studentEmail) ||
      normalizePhoneDigits10(ev.studentPhone) ||
      ev.userId ||
      ev.leadId ||
      ev.sessionId;

    if (ev.eventType === 'document_unlocked') {
      totalDocumentsUnlocked += 1;
      docRequests.push({ name: ev.targetName, timestamp: ts });
    } else if (ev.eventType === 'document_downloaded') {
      totalDocumentsDownloaded += 1;
      docRequests.push({ name: ev.targetName, timestamp: ts });
    } else if (ev.eventType === 'document_viewed') {
      totalDocumentsViewed += 1;
      docRequests.push({ name: ev.targetName, timestamp: ts });
    } else if (ev.eventType === 'document_uploaded') {
      totalDocumentsUploaded += 1;
      docRequests.push({ name: String(ev.metadata?.docType || ev.targetName), timestamp: ts });
      if (identityKey) studentsWithDocUpload.add(identityKey);
    }
  }

  for (const adm of admissions) {
    const idKey = normalizeEmailLower(adm.studentEmail) || normalizePhoneDigits10(adm.studentPhone);
    for (const d of adm.documents || []) {
      if (d.status === 'Uploaded' || d.status === 'Verified') {
        totalDocumentsUploaded += 1;
        if (d.name) docRequests.push({ name: d.name, timestamp: '' });
        if (idKey) studentsWithDocUpload.add(idKey);
      }
    }
  }

  for (const st of students) {
    const stKey = normalizeEmailLower(st.email) || normalizePhoneDigits10(st.phone) || st.id;
    const unlockedCount = Array.isArray(st.unlocked_rewards) ? st.unlocked_rewards.length : 0;
    if (unlockedCount > 0 && events.every((e) => e.userId !== st.id && normalizeEmailLower(e.studentEmail) !== normalizeEmailLower(st.email))) {
      totalDocumentsUnlocked += unlockedCount;
    }
    for (const inq of st.inquiries || []) {
      for (const d of inq.documents || []) {
        if (d.status === 'Uploaded' || d.status === 'Verified') {
          if (stKey) studentsWithDocUpload.add(stKey);
          if (d.name) docRequests.push({ name: d.name, timestamp: inq.updatedAt || '' });
        }
      }
    }
  }

  // Deduplicated student identity tracking for Funnel & Engagement
  interface StudentFunnelState {
    key: string;
    emailKey?: string;
    phoneKey?: string;
    signedUp: boolean;
    profileCompleted: boolean;
    savedOrMatched: boolean;
    docAction: boolean;
    applied: boolean;
    activeRecently: boolean;
  }

  const funnelMap = new Map<string, StudentFunnelState>();
  const emailToEntry = new Map<string, StudentFunnelState>();
  const phoneToEntry = new Map<string, StudentFunnelState>();
  const ensureIdentity = (email?: string, phone?: string, fallback?: string): StudentFunnelState => {
    const eKey = normalizeEmailLower(email);
    const pKey = normalizePhoneDigits10(phone);
    let existing =
      (eKey && emailToEntry.get(eKey)) ||
      (pKey && phoneToEntry.get(pKey)) ||
      undefined;

    if (!existing) {
      const resolvedKey = eKey ? `email:${eKey}` : pKey ? `phone:${pKey}` : `id:${fallback || Math.random()}`;
      existing = {
        key: resolvedKey,
        emailKey: eKey || undefined,
        phoneKey: pKey || undefined,
        signedUp: true,
        profileCompleted: false,
        savedOrMatched: false,
        docAction: false,
        applied: false,
        activeRecently: false
      };
      funnelMap.set(resolvedKey, existing);
    }
    if (eKey) {
      existing.emailKey = eKey;
      emailToEntry.set(eKey, existing);
    }
    if (pKey) {
      existing.phoneKey = pKey;
      phoneToEntry.set(pKey, existing);
    }
    return existing;
  };

  for (const st of students) {
    const entry = ensureIdentity(st.email, st.phone, st.id);
    const verification = evaluateProfileVerification(st);
    if (verification.isVerified) entry.profileCompleted = true;
    if (
      (st.savedUniversityIds?.length || 0) > 0 ||
      (st.savedScholarshipIds?.length || 0) > 0 ||
      Boolean(st.savedMatchProfile)
    ) {
      entry.savedOrMatched = true;
    }
    if ((st.inquiries?.length || 0) > 0) {
      entry.applied = true;
    }
    const lastTs = (st as any).lastActiveAt || (st as any).updatedAt || st.last_visit_date || '';
    if (lastTs) {
      const ms = new Date(lastTs).getTime();
      if (!Number.isNaN(ms) && nowMs - ms <= sevenDaysMs) entry.activeRecently = true;
    }
    if (studentsWithDocUpload.has(normalizeEmailLower(st.email)) || studentsWithDocUpload.has(normalizePhoneDigits10(st.phone)) || studentsWithDocUpload.has(st.id)) {
      entry.docAction = true;
    }
  }

  for (const lead of leads) {
    const entry = ensureIdentity(lead.email, lead.phone, lead.id);
    if (lead.verificationStatus === 'Verified' || lead.leadStatus === 'Verified') {
      entry.profileCompleted = true;
    }
    if (
      String(lead.inquiryCategory || '').toLowerCase().includes('unimatch') ||
      (lead.preferredUniversities?.length || 0) > 0
    ) {
      entry.savedOrMatched = true;
    }
    if (
      ['Applied', 'Admitted', 'Enrolled', 'Documents Received', 'Offer Letter Issued'].includes(
        lead.leadStatus
      ) ||
      String(lead.inquiryCategory || '').toLowerCase().includes('admission')
    ) {
      entry.applied = true;
    }
    if (lead.leadStatus === 'Documents Received') {
      entry.docAction = true;
    }
    if (lead.timestamp) {
      const ms = new Date(lead.timestamp).getTime();
      if (!Number.isNaN(ms) && nowMs - ms <= sevenDaysMs) entry.activeRecently = true;
    }
  }

  for (const ev of events) {
    const eKey = normalizeEmailLower(ev.studentEmail);
    const pKey = normalizePhoneDigits10(ev.studentPhone);
    if (!eKey && !pKey) continue;
    const entry = ensureIdentity(ev.studentEmail, ev.studentPhone, ev.userId || ev.leadId);
    if (
      ev.eventType === 'item_saved' ||
      ev.eventType === 'compare_add' ||
      ev.eventType === 'unimatch_submit'
    ) {
      entry.savedOrMatched = true;
    }
    if (isDocumentActivityType(ev.eventType)) {
      entry.docAction = true;
    }
    if (ev.eventType === 'inquiry_submit' || ev.eventType === 'admission_started') {
      entry.applied = true;
    }
    if (ev.timestamp) {
      const ms = new Date(ev.timestamp).getTime();
      if (!Number.isNaN(ms) && nowMs - ms <= sevenDaysMs) entry.activeRecently = true;
    }
  }

  const funnelValues = Array.from(funnelMap.values());
  const totalStudents = funnelValues.length;
  const activeStudents = funnelValues.filter((s) => s.activeRecently).length;
  const inactiveStudents = Math.max(0, totalStudents - activeStudents);
  const completedProfilesCount = funnelValues.filter((s) => s.profileCompleted).length;
  const savedOrMatchedCount = funnelValues.filter((s) => s.savedOrMatched).length;
  const docActionCount = funnelValues.filter((s) => s.docAction).length;
  const appliedCount = funnelValues.filter((s) => s.applied).length;

  const pct = (n: number) => (totalStudents > 0 ? Math.round((n / totalStudents) * 100) : 0);
  const uploadedStudentCount = funnelValues.filter((s) => {
    const bare = s.key.replace(/^(email:|phone:|id:)/, '');
    return studentsWithDocUpload.has(bare);
  }).length;
  const dropOffBeforeDocUploadPercent =
    totalStudents > 0
      ? Math.max(0, Math.round(((totalStudents - uploadedStudentCount) / totalStudents) * 100))
      : 0;

  return {
    topInterests: {
      universities: baseSummary.topUniversities,
      courses: baseSummary.topCourses,
      features: baseSummary.topFeatures
    },
    documentAnalytics: {
      totalDocumentsUnlocked,
      totalDocumentsDownloaded,
      totalDocumentsViewed,
      totalDocumentsUploaded,
      totalDocumentActions:
        totalDocumentsUnlocked +
        totalDocumentsDownloaded +
        totalDocumentsViewed +
        totalDocumentsUploaded,
      topRequestedDocuments: rankCounts(docRequests, 5),
      dropOffBeforeDocUploadPercent
    },
    funnelMetrics: {
      totalStudents,
      activeStudents,
      inactiveStudents,
      profileVerificationRate: pct(completedProfilesCount),
      stages: [
        { key: 'signed_up', label: 'Signed Up', count: totalStudents, percent: totalStudents > 0 ? 100 : 0 },
        { key: 'profile_completed', label: 'Profile Completed', count: completedProfilesCount, percent: pct(completedProfilesCount) },
        { key: 'saved_or_matched', label: 'Saved / Matched', count: savedOrMatchedCount, percent: pct(savedOrMatchedCount) },
        { key: 'document_action', label: 'Document Action', count: docActionCount, percent: pct(docActionCount) },
        { key: 'applied', label: 'Applied', count: appliedCount, percent: pct(appliedCount) }
      ]
    }
  };
}

export function formatVerificationStamp(isoOrDate?: string | null): string {
  if (!isoOrDate) return 'Not verified';
  const raw = String(isoOrDate).trim();
  if (!raw) return 'Not verified';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function computeVerificationSummary(input: {
  universities: University[];
  scholarships: Scholarship[];
  leads: StudentLead[];
  students: UserAccount[];
}) {
  const verifiedInstitutes = input.universities.filter((u) => Boolean(u.verifiedStatus || u.verifiedAt)).length;
  const verifiedOfficialLinks = input.universities.filter((u) => Boolean(u.officialLinkVerified || u.officialLinkVerifiedAt)).length;
  const verifiedScholarships = input.scholarships.filter((s) => Boolean(s.verifiedAt || s.verifiedDate)).length;
  const verifiedLeads = input.leads.filter(
    (l) => l.verificationStatus === 'Verified' || l.leadStatus === 'Verified'
  ).length;
  const verifiedStudents = input.students.filter((s) => evaluateProfileVerification(s).isVerified).length;

  return {
    totalInstitutes: input.universities.length,
    verifiedInstitutes,
    verifiedOfficialLinks,
    totalScholarships: input.scholarships.length,
    verifiedScholarships,
    totalLeads: input.leads.length,
    verifiedLeads,
    totalStudents: input.students.length,
    verifiedStudents
  };
}
