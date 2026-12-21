import {
  StudentLead,
  UserAccount,
  AdmissionInquiry
} from '../types/index.ts';
import { AdminAdmissionCase } from '../components/admin/types.ts';
import { sanitizeStudentWhatsAppPhone } from '../config/business.ts';
import { evaluateProfileVerification } from './profileVerification.ts';
import {
  isDocumentActivityType,
  type StudentActivityLogEntry
} from './liveCrmAnalytics.ts';

export interface StudentActivityEvent {
  id: string;
  timestamp: string;
  type:
    | 'university_application'
    | 'scholarship_inquiry'
    | 'unimatch_ai'
    | 'career_counseling'
    | 'cws_mentor_session'
    | 'admission_case'
    | 'account_registration'
    | 'counselor_note';
  badgeLabel: string;
  title: string;
  subtitle: string;
  universityName?: string;
  courseName?: string;
  scholarshipTitle?: string;
}

export interface StudentMasterAnalytics {
  interestScore: number; // Conversion Probability (%)
  interestTier: 'Very High Intent' | 'High Intent' | 'Moderate Intent' | 'Exploring';
  eligibilityMatchPercent: number;
  universitiesComparedCount: number;
  scholarshipsViewedOrSavedCount: number;
  formsSubmittedCount: number;
  cwsMentorInteractionsCount: number;
}

export interface StudentMasterProfile extends StudentLead {
  userId?: string;
  allLeadIds: string[];
  additionalInquiriesCount: number;
  totalActivitiesCount: number;
  inquiryCategories: string[];
  sanitizedPhone: string;
  displayPhone: string;
  analytics: StudentMasterAnalytics;
  activityTimeline: StudentActivityEvent[];
  fullActivityLog: StudentActivityLogEntry[];
  targetUniversitiesList: string[];
  targetCoursesList: string[];
  profileCompletionPct: number;
  isProfileVerified: boolean;
  missingProfileFields: string[];
  documentsInteractedCount: number;
  savedUniversitiesCount: number;
  savedScholarshipsCount: number;
  lastActiveAt: string;
  daysInactive: number;
  engagementScore: number;
  missingActions: string[];
}

export const formatNepaliDisplayPhone = (rawPhone?: string | null): string => {
  if (!rawPhone) return 'Not added';
  const trimmed = String(rawPhone).trim();
  if (!trimmed || trimmed.toLowerCase() === 'pending contact') return 'Not added';
  const digits = sanitizeStudentWhatsAppPhone(trimmed);
  if (!digits) return 'Not added';
  if (digits.startsWith('977') && digits.length === 13) {
    return `+977 ${digits.slice(3)}`;
  }
  if (trimmed.startsWith('+')) return trimmed;
  if (digits.length === 10) return `+977 ${digits}`;
  return `+${digits}`;
};

const normalizeEmailKey = (email?: string | null): string =>
  (email || '').trim().toLowerCase();

const normalizePhoneKey = (phone?: string | null): string => {
  const digits = sanitizeStudentWhatsAppPhone(phone);
  if (!digits || digits === '977') return '';
  return digits.length >= 10 ? digits.slice(-10) : digits;
};

const parsePercentageValue = (marksOrGpa?: number | string | null): number => {
  if (marksOrGpa === undefined || marksOrGpa === null) return 78;
  const numMatch = String(marksOrGpa).match(/(\d+(\.\d+)?)/);
  if (!numMatch) return 78;
  const val = parseFloat(numMatch[1]);
  if (val <= 4.0) {
    return Math.round((val / 4.0) * 100);
  }
  return Math.min(99, Math.max(45, Math.round(val)));
};

const parseBudgetINR = (budgetVal?: string | number | null): number => {
  if (typeof budgetVal === 'number' && budgetVal > 0) return budgetVal;
  if (!budgetVal) return 220000;
  const digits = String(budgetVal).replace(/[^\d]/g, '');
  const parsed = parseInt(digits, 10);
  if (isNaN(parsed) || parsed <= 0) return 220000;
  return parsed < 1000 ? parsed * 100000 : parsed;
};

export interface BuildMasterProfilesInput {
  leads: StudentLead[];
  inquiries?: AdmissionInquiry[];
  registeredStudents?: UserAccount[];
  admissions?: AdminAdmissionCase[];
  appointments?: any[];
  activityEvents?: StudentActivityLogEntry[];
  nowMs?: number;
}

/**
 * Strictly deduplicates all student leads, inquiries, registered accounts, admission cases,
 * and backend activity events by Student ID / Phone / Email so 1 Student = 1 Unified Master Profile Row.
 */
export const buildDeduplicatedStudentMasterProfiles = (
  input: BuildMasterProfilesInput
): StudentMasterProfile[] => {
  const {
    leads = [],
    inquiries = [],
    registeredStudents = [],
    admissions = [],
    appointments = [],
    activityEvents: rawActivityEvents = [],
    nowMs = Date.now()
  } = input;

  const phoneToGroupKey = new Map<string, string>();
  const emailToGroupKey = new Map<string, string>();
  const userIdToGroupKey = new Map<string, string>();
  const groups = new Map<
    string,
    {
      leads: StudentLead[];
      inquiries: AdmissionInquiry[];
      registered?: UserAccount;
      admissions: AdminAdmissionCase[];
      appointments: any[];
    }
  >();

  const resolveGroupKey = (
    phone?: string | null,
    email?: string | null,
    fallbackId?: string,
    userId?: string | null
  ): string => {
    const pKey = normalizePhoneKey(phone);
    const eKey = normalizeEmailKey(email);
    const uKey = String(userId || '').trim();

    if (uKey && userIdToGroupKey.has(uKey)) {
      const existing = userIdToGroupKey.get(uKey)!;
      if (pKey) phoneToGroupKey.set(pKey, existing);
      if (eKey) emailToGroupKey.set(eKey, existing);
      return existing;
    }
    if (pKey && phoneToGroupKey.has(pKey)) {
      const existing = phoneToGroupKey.get(pKey)!;
      if (eKey) emailToGroupKey.set(eKey, existing);
      if (uKey) userIdToGroupKey.set(uKey, existing);
      return existing;
    }
    if (eKey && emailToGroupKey.has(eKey)) {
      const existing = emailToGroupKey.get(eKey)!;
      if (pKey) phoneToGroupKey.set(pKey, existing);
      if (uKey) userIdToGroupKey.set(uKey, existing);
      return existing;
    }

    const newKey = eKey
      ? `email:${eKey}`
      : pKey
      ? `phone:${pKey}`
      : uKey
      ? `uid:${uKey}`
      : `id:${fallbackId || Math.random()}`;
    if (uKey) userIdToGroupKey.set(uKey, newKey);
    if (pKey) phoneToGroupKey.set(pKey, newKey);
    if (eKey) emailToGroupKey.set(eKey, newKey);
    if (!groups.has(newKey)) {
      groups.set(newKey, {
        leads: [],
        inquiries: [],
        admissions: [],
        appointments: []
      });
    }
    return newKey;
  };

  // Sort leads newest first so primary record has the latest course/university/timestamp
  const sortedLeads = [...leads].sort(
    (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
  );

  for (const lead of sortedLeads) {
    const key = resolveGroupKey(lead.phone, lead.email, lead.id);
    groups.get(key)!.leads.push(lead);
  }

  // Include ALL registered student accounts cleanly (whether or not they also submitted a lead)
  for (const reg of registeredStudents) {
    const key = resolveGroupKey(reg.phone, reg.email, reg.id, reg.id);
    if (groups.has(key)) {
      groups.get(key)!.registered = reg;
    }
  }

  for (const inq of inquiries) {
    const key = resolveGroupKey(inq.studentPhone, inq.studentEmail, inq.id, inq.userId);
    if (groups.has(key)) {
      groups.get(key)!.inquiries.push(inq);
    }
  }

  for (const adm of admissions) {
    const key = resolveGroupKey(adm.studentPhone, adm.studentEmail, adm.id);
    if (groups.has(key)) {
      groups.get(key)!.admissions.push(adm);
    }
  }

  for (const apt of appointments) {
    const key = resolveGroupKey(apt.studentPhone, apt.studentEmail, apt.id);
    if (groups.has(key)) {
      groups.get(key)!.appointments.push(apt);
    }
  }

  const masterProfiles: StudentMasterProfile[] = [];

  for (const [, bundle] of groups.entries()) {
    if (bundle.leads.length === 0 && !bundle.registered) continue;

    const latestLead: StudentLead | undefined = bundle.leads[0];
    const reg = bundle.registered;
    const allLeadIds = bundle.leads.map((l) => l.id);

    const bestPhoneRaw =
      bundle.leads.find((l) => normalizePhoneKey(l.phone).length >= 10)?.phone ||
      reg?.phone ||
      bundle.inquiries.find((i) => normalizePhoneKey(i.studentPhone).length >= 10)?.studentPhone ||
      latestLead?.phone ||
      '';

    const bestEmail =
      bundle.leads.find((l) => l.email && l.email.includes('@'))?.email ||
      reg?.email ||
      bundle.inquiries.find((i) => i.studentEmail && i.studentEmail.includes('@'))?.studentEmail ||
      latestLead?.email ||
      '';

    const bestName =
      latestLead?.studentName ||
      reg?.name ||
      bundle.inquiries[0]?.studentName ||
      'Nepali Student';

    const bestCity =
      bundle.leads.find((l) => l.cityNepal && l.cityNepal !== 'Nepal')?.cityNepal ||
      reg?.cityInNepal ||
      reg?.address ||
      latestLead?.cityNepal ||
      '';

    const bestQualification =
      bundle.leads.find((l) => l.academicDetails?.currentQualification)?.academicDetails?.currentQualification ||
      reg?.qualification ||
      reg?.currentEducation ||
      '';

    const bestMarksPercentage =
      bundle.leads.find((l) => l.academicDetails?.marksPercentage && l.academicDetails.marksPercentage > 0)?.academicDetails?.marksPercentage ||
      reg?.marksPercentage ||
      reg?.savedMatchProfile?.percentage ||
      0;

    const bestStream =
      bundle.leads.find((l) => l.academicDetails?.stream)?.academicDetails?.stream ||
      reg?.preferredStream ||
      reg?.savedMatchProfile?.stream ||
      '';

    const bestEntranceExam =
      bundle.leads.find((l) => l.academicDetails?.entranceExam)?.academicDetails?.entranceExam ||
      'Direct Admission (+2 Merit Quota)';

    const bestBudget =
      bundle.leads.find((l) => l.budget)?.budget ||
      (reg?.savedMatchProfile?.annualTuitionBudgetINR
        ? `₹${reg.savedMatchProfile.annualTuitionBudgetINR.toLocaleString()}/yr`
        : 'Standard SAARC');

    const bestUniversity =
      bundle.leads.find(
        (l) => l.interestedUniversity && l.interestedUniversity !== 'General Inquiry'
      )?.interestedUniversity ||
      bundle.inquiries[0]?.selectedUniversityName ||
      latestLead?.interestedUniversity ||
      'Exploring Universities';

    const bestCourse =
      bundle.leads.find((l) => l.course && l.course !== 'Not Specified')?.course ||
      reg?.courseInterest ||
      reg?.savedMatchProfile?.preferredDegree ||
      bundle.inquiries[0]?.selectedCourseName ||
      latestLead?.course ||
      '';

    // Match backend activity events belonging to this student
    const leadIdSet = new Set(allLeadIds);
    const sessionSet = new Set(
      bundle.leads.map((l) => l.sessionId).filter((s): s is string => Boolean(s))
    );
    const normEmail = normalizeEmailKey(bestEmail);
    const normPhone = normalizePhoneKey(bestPhoneRaw);

    const matchedBackendEvents = rawActivityEvents
      .filter((ev) => {
        if (!ev) return false;
        if (reg?.id && ev.userId && ev.userId === reg.id) return true;
        if (ev.leadId && leadIdSet.has(ev.leadId)) return true;
        if (ev.sessionId && sessionSet.has(ev.sessionId)) return true;
        if (normEmail && normalizeEmailKey(ev.studentEmail) === normEmail) return true;
        if (normPhone && normalizePhoneKey(ev.studentPhone) === normPhone) return true;
        return false;
      })
      .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));

    // Build chronological milestone timeline
    const timelineEvents: StudentActivityEvent[] = [];
    const seenEventSignatures = new Set<string>();
    const pushUniqueEvent = (ev: StudentActivityEvent) => {
      const sig = `${ev.type}|${ev.title}|${ev.subtitle}`;
      if (seenEventSignatures.has(sig)) return;
      seenEventSignatures.add(sig);
      timelineEvents.push(ev);
    };

    for (const l of bundle.leads) {
      const cat = String(l.inquiryCategory || 'University Admission');
      const isSch = cat.toLowerCase().includes('scholarship') || cat.toLowerCase().includes('compex');
      const isMatch = cat.toLowerCase().includes('unimatch') || cat.toLowerCase().includes('comparison');
      const isCareer = cat.toLowerCase().includes('career') || cat.toLowerCase().includes('contact');
      const isCws = cat.toLowerCase().includes('ambassador') || cat.toLowerCase().includes('mentor');

      const eventType: StudentActivityEvent['type'] = isSch
        ? 'scholarship_inquiry'
        : isMatch
        ? 'unimatch_ai'
        : isCareer
        ? 'career_counseling'
        : isCws
        ? 'cws_mentor_session'
        : 'university_application';

      const badgeLabel = isSch
        ? 'Scholarship Requested'
        : isMatch
        ? 'UniMatch Test Result'
        : isCareer
        ? 'Expert Career Advice'
        : isCws
        ? 'CWS Mentor Session'
        : 'University Application';

      pushUniqueEvent({
        id: `lead-ev-${l.id}`,
        timestamp: l.timestamp || new Date(nowMs).toISOString(),
        type: eventType,
        badgeLabel,
        title: `${l.interestedUniversity || 'Indian University'} — ${l.course || 'Degree Program'}`,
        subtitle: `${cat} • Source: ${l.sourcePage || 'Public Portal'} • Qualification: ${
          l.academicDetails?.currentQualification || bestQualification || 'NEB +2'
        }${l.academicDetails?.marksPercentage ? ` (${l.academicDetails.marksPercentage}%)` : ''}${
          l.message ? ` • "${l.message}"` : ''
        }`,
        universityName: l.interestedUniversity,
        courseName: l.course
      });
    }

    for (const inq of bundle.inquiries) {
      pushUniqueEvent({
        id: `inq-ev-${inq.id}`,
        timestamp: inq.updatedAt || inq.createdAt,
        type: 'university_application',
        badgeLabel: `Online Application: ${inq.status}`,
        title: `${inq.selectedUniversityName} — ${inq.selectedCourseName}`,
        subtitle: `Qualification: ${inq.currentQualification} (${inq.marksPercentage}%) • Missing Docs: ${inq.missingDocumentsCount}`,
        universityName: inq.selectedUniversityName,
        courseName: inq.selectedCourseName
      });
    }

    for (const adm of bundle.admissions) {
      const missingDocs =
        typeof adm.missingDocumentsCount === 'number'
          ? adm.missingDocumentsCount
          : Array.isArray(adm.documents)
          ? adm.documents.filter((d) => d.required && d.status !== 'Uploaded' && d.status !== 'Verified').length
          : undefined;
      const parts = [
        adm.intake ? `Intake: ${adm.intake}` : null,
        typeof missingDocs === 'number' ? `Missing Docs: ${missingDocs}` : null,
        adm.assignedStaff ? `Assigned: ${adm.assignedStaff}` : null
      ].filter(Boolean);
      pushUniqueEvent({
        id: `adm-ev-${adm.id}`,
        timestamp: adm.updatedAt || adm.createdAt,
        type: 'admission_case',
        badgeLabel: `Admission Case: ${adm.status}`,
        title: `${adm.selectedUniversityName} — ${adm.selectedCourseName}`,
        subtitle: parts.length > 0 ? parts.join(' • ') : 'Admission file created',
        universityName: adm.selectedUniversityName,
        courseName: adm.selectedCourseName
      });
    }

    for (const apt of bundle.appointments) {
      pushUniqueEvent({
        id: `apt-ev-${apt.id}`,
        timestamp: apt.createdAt || new Date(nowMs).toISOString(),
        type: 'cws_mentor_session',
        badgeLabel: 'CWS Senior Mentor Call',
        title: `Mentor Session with ${apt.mentorName || 'Nepali Senior Mentor'} (${apt.universityName || 'India'})`,
        subtitle: `Question/Topic: "${apt.questionOrTopic || apt.topic || 'Campus & Hostel Life'}" • Status: ${apt.status || 'Requested'}`
      });
    }

    if (reg) {
      pushUniqueEvent({
        id: `reg-ev-${reg.id}`,
        timestamp: (reg as any).updatedAt || (reg as any).registeredAt || new Date(nowMs).toISOString(),
        type: 'account_registration',
        badgeLabel: 'Student Account Registered',
        title: `Student Account Synced (${reg.email})`,
        subtitle: `Shortlisted Universities: ${reg.savedUniversityIds?.length || 0} • Saved Scholarships: ${reg.savedScholarshipIds?.length || 0} • Daily Streak: ${reg.current_streak || 1}d`
      });
    }

    timelineEvents.sort(
      (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
    );

    // Evaluate profile completion & verification accurately
    const verificationEval = evaluateProfileVerification({
      name: bestName,
      email: bestEmail,
      phone: bestPhoneRaw,
      cityInNepal: bestCity,
      address: bestCity,
      qualification: bestQualification,
      courseInterest: bestCourse,
      savedMatchProfile: reg?.savedMatchProfile
    });

    // Uploaded/interacted documents count across inquiries, admissions, and backend events
    let uploadedDocsCount = 0;
    for (const inq of [...bundle.inquiries, ...(reg?.inquiries || [])]) {
      for (const d of inq.documents || []) {
        if (d.status === 'Uploaded' || d.status === 'Verified') uploadedDocsCount += 1;
      }
    }
    for (const adm of bundle.admissions) {
      for (const d of adm.documents || []) {
        if (d.status === 'Uploaded' || d.status === 'Verified') uploadedDocsCount += 1;
      }
    }
    const eventDocActionsCount = matchedBackendEvents.filter((ev) =>
      isDocumentActivityType(ev.eventType)
    ).length;
    const documentsInteractedCount = Math.max(uploadedDocsCount, eventDocActionsCount);

    const savedUniversitiesCount = Math.max(
      reg?.savedUniversityIds?.length || 0,
      matchedBackendEvents.filter(
        (ev) => ev.eventType === 'item_saved' && ev.metadata?.itemType === 'university'
      ).length
    );
    const savedScholarshipsCount = Math.max(
      reg?.savedScholarshipIds?.length || 0,
      matchedBackendEvents.filter(
        (ev) => ev.eventType === 'item_saved' && ev.metadata?.itemType === 'scholarship'
      ).length
    );

    // Last active timestamp across all sources
    const candidateTimestamps = [
      ...matchedBackendEvents.map((e) => e.timestamp),
      ...bundle.leads.map((l) => l.timestamp),
      ...bundle.inquiries.map((i) => i.updatedAt || i.createdAt),
      ...bundle.admissions.map((a) => a.updatedAt || a.createdAt),
      (reg as any)?.lastActiveAt,
      (reg as any)?.updatedAt,
      reg?.last_visit_date,
      (reg as any)?.registeredAt
    ].filter((ts): ts is string => Boolean(ts));

    candidateTimestamps.sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
    const lastActiveAt = candidateTimestamps[0] || new Date(nowMs).toISOString();
    const lastActiveMs = new Date(lastActiveAt).getTime();
    const daysInactive = Number.isNaN(lastActiveMs)
      ? 0
      : Math.max(0, Math.floor((nowMs - lastActiveMs) / (24 * 60 * 60 * 1000)));

    const hasUniMatch =
      Boolean(reg?.savedMatchProfile) ||
      bundle.leads.some((l) => String(l.inquiryCategory || '').toLowerCase().includes('unimatch')) ||
      matchedBackendEvents.some((ev) => ev.eventType === 'unimatch_submit');

    const hasApplied =
      bundle.inquiries.length > 0 ||
      bundle.admissions.length > 0 ||
      bundle.leads.some((l) =>
        ['Applied', 'Admitted', 'Enrolled', 'Documents Received', 'Offer Letter Issued'].includes(
          l.leadStatus
        )
      ) ||
      matchedBackendEvents.some(
        (ev) => ev.eventType === 'inquiry_submit' || ev.eventType === 'admission_started'
      );

    // Drop-off / Missing Actions checklist ("what they are NOT doing")
    const missingActions: string[] = [];
    if (!verificationEval.isVerified) {
      missingActions.push(
        `Incomplete profile (${verificationEval.completionPercentage}%): missing ${verificationEval.missingFields.join(', ')}`
      );
    }
    if (documentsInteractedCount === 0) {
      missingActions.push('No verification documents uploaded or guides downloaded yet');
    }
    if ((savedUniversitiesCount > 0 || savedScholarshipsCount > 0) && !hasApplied) {
      missingActions.push(
        `Saved ${savedUniversitiesCount + savedScholarshipsCount} item(s) but has not started an application`
      );
    }
    if (!hasUniMatch) {
      missingActions.push('Has not run 60-second UniMatch eligibility check');
    }
    if (daysInactive >= 7) {
      missingActions.push(`Inactive for ${daysInactive} days — follow-up recommended`);
    }

    const uniqueUniversities = Array.from(
      new Set(
        [
          ...bundle.leads.map((l) => l.interestedUniversity),
          ...bundle.inquiries.map((i) => i.selectedUniversityName),
          ...bundle.admissions.map((a) => a.selectedUniversityName),
          ...matchedBackendEvents
            .filter((e) => e.eventType === 'university_view' || e.eventType === 'compare_add')
            .map((e) => e.targetName)
        ].filter(
          (u): u is string =>
            Boolean(u && u.trim() && u !== 'General Inquiry' && u !== 'Exploring Universities')
        )
      )
    );

    const uniqueCourses = Array.from(
      new Set(
        [
          ...bundle.leads.map((l) => l.course),
          ...bundle.inquiries.map((i) => i.selectedCourseName),
          ...bundle.admissions.map((a) => a.selectedCourseName),
          reg?.courseInterest,
          reg?.savedMatchProfile?.preferredDegree,
          ...matchedBackendEvents
            .filter((e) => e.eventType === 'course_click')
            .map((e) => e.targetName)
        ].filter((c): c is string => Boolean(c && c.trim() && c !== 'Not Specified'))
      )
    );

    const inquiryCategories = Array.from(
      new Set(
        bundle.leads.length > 0
          ? bundle.leads.map((l) => String(l.inquiryCategory || 'University Admission'))
          : ['Registered Student Account']
      )
    );

    const universitiesComparedCount = Math.max(
      uniqueUniversities.length + (reg?.compareListIds?.length || 0) + savedUniversitiesCount,
      0
    );

    const scholarshipsViewedOrSavedCount = Math.max(
      bundle.leads.filter(
        (l) =>
          String(l.inquiryCategory).toLowerCase().includes('scholarship') ||
          String(l.inquiryCategory).toLowerCase().includes('compex')
      ).length,
      savedScholarshipsCount,
      matchedBackendEvents.filter((e) => e.eventType === 'scholarship_view').length
    );

    const formsSubmittedCount = Math.max(bundle.leads.length, bundle.inquiries.length);
    const cwsMentorInteractionsCount =
      bundle.appointments.length +
      bundle.leads.filter((l) => String(l.inquiryCategory).toLowerCase().includes('ambassador')).length;

    const gpaPercent = parsePercentageValue(bestMarksPercentage || 75);
    const budgetNumeric = parseBudgetINR(bestBudget);
    const eligibilityMatchPercent = Math.min(
      98,
      Math.max(65, Math.round(gpaPercent * 0.65 + (budgetNumeric >= 200000 ? 28 : 20)))
    );

    // Rich engagement score combining profile completion, actions, docs, and recency
    const engagementScore = Math.min(
      100,
      Math.max(
        10,
        Math.round(
          verificationEval.completionPercentage * 0.25 +
            Math.min(25, matchedBackendEvents.length * 4) +
            Math.min(20, formsSubmittedCount * 8) +
            Math.min(15, documentsInteractedCount * 5) +
            (hasApplied ? 15 : savedUniversitiesCount > 0 ? 7 : 0) -
            Math.min(20, daysInactive >= 14 ? 20 : daysInactive >= 7 ? 10 : 0)
        )
      )
    );

    const interestScore = Math.min(
      99,
      Math.max(
        45,
        Math.round(
          48 +
            Math.min(18, formsSubmittedCount * 6) +
            Math.min(12, universitiesComparedCount * 3) +
            Math.min(10, scholarshipsViewedOrSavedCount * 4) +
            Math.min(10, documentsInteractedCount * 3)
        )
      )
    );

    const interestTier: StudentMasterAnalytics['interestTier'] =
      interestScore >= 86
        ? 'Very High Intent'
        : interestScore >= 72
        ? 'High Intent'
        : interestScore >= 58
        ? 'Moderate Intent'
        : 'Exploring';

    const totalActivitiesCount = Math.max(
      bundle.leads.length + matchedBackendEvents.length,
      timelineEvents.length
    );
    const additionalInquiriesCount = Math.max(0, totalActivitiesCount - 1);

    const sanitizedPhone = bestPhoneRaw ? sanitizeStudentWhatsAppPhone(bestPhoneRaw) : '';
    const displayPhone = formatNepaliDisplayPhone(bestPhoneRaw);

    const baseLead: StudentLead = latestLead || {
      id: `REG-${reg!.id}`,
      timestamp: lastActiveAt,
      studentName: bestName,
      email: bestEmail,
      phone: displayPhone,
      inquiryCategory: 'Registered Account',
      interestedUniversity: bestUniversity,
      course: bestCourse || 'Exploring Programs',
      budget: bestBudget,
      academicDetails: {
        currentQualification: bestQualification || undefined,
        marksPercentage: bestMarksPercentage || undefined,
        stream: bestStream || undefined,
        entranceExam: bestEntranceExam
      },
      cityNepal: bestCity || 'Nepal',
      sourcePage: 'Student Account Portal',
      consentStatus: true,
      assignedStaff: 'UniKhoj Owner',
      leadStatus: hasApplied ? 'Applied' : verificationEval.isVerified ? 'Verified' : 'New',
      contactStatus: 'Pending',
      verificationStatus: verificationEval.isVerified ? 'Verified' : 'Unverified',
      emailNotification: {
        status: 'Sent',
        recipient: '',
        subject: '',
        attempts: 0
      }
    };

    masterProfiles.push({
      ...baseLead,
      userId: reg?.id,
      phone: displayPhone,
      email: bestEmail,
      cityNepal: bestCity || 'Nepal',
      interestedUniversity: bestUniversity,
      course: bestCourse || 'Exploring Programs',
      budget: bestBudget,
      academicDetails: {
        currentQualification: bestQualification || 'Not added',
        marksPercentage: bestMarksPercentage || undefined,
        stream: bestStream || undefined,
        entranceExam: bestEntranceExam
      },
      verificationStatus:
        baseLead.verificationStatus === 'Verified' || verificationEval.isVerified
          ? 'Verified'
          : 'Unverified',
      allLeadIds,
      additionalInquiriesCount,
      totalActivitiesCount,
      inquiryCategories,
      sanitizedPhone,
      displayPhone,
      analytics: {
        interestScore,
        interestTier,
        eligibilityMatchPercent,
        universitiesComparedCount,
        scholarshipsViewedOrSavedCount,
        formsSubmittedCount,
        cwsMentorInteractionsCount
      },
      activityTimeline: timelineEvents,
      fullActivityLog: matchedBackendEvents,
      targetUniversitiesList: uniqueUniversities.length > 0 ? uniqueUniversities : [bestUniversity],
      targetCoursesList:
        uniqueCourses.length > 0 ? uniqueCourses : bestCourse ? [bestCourse] : ['Exploring Programs'],
      profileCompletionPct: verificationEval.completionPercentage,
      isProfileVerified: verificationEval.isVerified,
      missingProfileFields: verificationEval.missingFields,
      documentsInteractedCount,
      savedUniversitiesCount,
      savedScholarshipsCount,
      lastActiveAt,
      daysInactive,
      engagementScore,
      missingActions
    });
  }

  return masterProfiles.sort(
    (a, b) => new Date(b.lastActiveAt || b.timestamp || 0).getTime() - new Date(a.lastActiveAt || a.timestamp || 0).getTime()
  );
};
