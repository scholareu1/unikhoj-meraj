import React, { useState, useEffect, useMemo, useCallback, Suspense, lazy } from 'react';
import {
  LayoutDashboard,
  Users,
  Building2,
  GraduationCap,
  Award,
  Zap,
  UserCheck,
  FileCheck2,
  FileText,
  Mail,
  BarChart3,
  ShieldCheck,
  Settings,
  Search,
  Bell,
  Plus,
  Menu,
  X,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Shield,
  RefreshCw,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Layers
} from 'lucide-react';
import { useUniKhoj } from '../../context/UniKhojContext.tsx';
import { AdminAdmissionCase } from './types.ts';
import { StudentLead } from '../../types/index.ts';
import { BUSINESS_CONFIG } from '../../config/business.ts';
import { buildDeduplicatedStudentMasterProfiles, StudentMasterProfile } from '../../utils/studentMasterCrm.ts';
import { computeAdminOverviewStats, type AdminOverviewStats } from '../../utils/adminControlCenter.ts';
import {
  ADMIN_SECTION_ROUTES,
  parseAdminSectionFromPath,
  type AdminV2Section
} from '../../utils/adminV2.ts';
import {
  type DashboardInquirySourceSummary,
  type OverallCrmAnalyticsSummary,
  type StudentActivityLogEntry,
  type LeadContactStatus
} from '../../utils/liveCrmAnalytics.ts';
import { UniKhojLogo } from '../UniKhojLogo.tsx';
import {
  sanitizeNepalPhoneInput,
  getNepalPhoneMaxLength
} from '../../utils/phoneValidation.ts';

// Admin V2 Executive Modules
import { AdminOverviewV2 } from './modules/AdminOverviewV2.tsx';
import { LeadManagement } from './modules/LeadManagement.tsx';
import { LeadDetailDrawer } from './modules/LeadDetailDrawer.tsx';
import { ContentHubManager, type ContentHubTab } from './modules/ContentHubManager.tsx';
import { DocumentVerificationDesk } from './modules/DocumentVerificationDesk.tsx';
import { NotificationsStoriesStudio } from './modules/NotificationsStoriesStudio.tsx';
import { AdminSettingsAlerts } from './modules/AdminSettingsAlerts.tsx';
import type { AnalyticsInitialFilter } from './modules/BehaviorAnalytics.tsx';
import type { AdminUserSummary } from './AdminAuthGuard.tsx';

const BehaviorAnalytics = lazy(() =>
  import('./modules/BehaviorAnalytics.tsx').then((m) => ({ default: m.BehaviorAnalytics }))
);

interface AdminShellProps {
  adminUser?: AdminUserSummary;
  onSecureLogout?: () => Promise<void>;
}

interface SidebarNavItem {
  id: AdminV2Section;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number | string;
}

export const AdminShell: React.FC<AdminShellProps> = ({ adminUser, onSecureLogout }) => {
  const {
    allUniversities,
    addUniversity,
    updateUniversity,
    toggleUniversityFeatured,
    toggleUniversityPublic,
    deleteUniversity,
    courses,
    addCourse,
    updateCourse,
    deleteCourse,
    allScholarships,
    addScholarship,
    updateScholarship,
    deleteScholarship,
    uniMatchConfig,
    updateUniMatchConfig,
    websiteContent,
    updateWebsiteContent,
    registeredStudents,
    adminAuditLogs,
    allMentors,
    addMentor,
    updateMentor,
    toggleMentorActive,
    deleteMentor,
    allInquiries,
    currency,
    setCurrency,
    studentLeads,
    adminToken,
    ensureOwnerSession,
    refreshCatalogFromBackend,
    fetchAdminLeads,
    fetchAdminStudents,
    updateLeadStatus,
    retryLeadEmail,
    exportLeadsCsv,
    submitLeadInquiry,
    navigateToHome
  } = useUniKhoj();

  // Toast Notification State
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3800);
  }, []);

  // Active Admin V2 Section synced directly with /admin/* URL pathname
  const [activeTab, setActiveTabState] = useState<AdminV2Section>(() =>
    typeof window !== 'undefined' ? parseAdminSectionFromPath(window.location.pathname) : 'overview'
  );
  const [contentHubInitialTab, setContentHubInitialTab] = useState<ContentHubTab>('universities');
  const [analyticsTargetStudentKey, setAnalyticsTargetStudentKey] = useState<string | null>(null);
  const [analyticsInitialFilter, setAnalyticsInitialFilter] = useState<AnalyticsInitialFilter>('all');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  const setActiveTab = useCallback((section: AdminV2Section) => {
    setActiveTabState(section);
    if (typeof window !== 'undefined') {
      const targetPath = ADMIN_SECTION_ROUTES[section];
      if (window.location.pathname.replace(/\/+$/, '') !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }
  }, []);

  const openStudentAnalytics = useCallback(
    (studentKey: string) => {
      setAnalyticsTargetStudentKey(studentKey);
      setActiveTab('analytics');
    },
    [setActiveTab]
  );

  const openAnalyticsWithFilter = useCallback(
    (filter: AnalyticsInitialFilter) => {
      setAnalyticsTargetStudentKey(null);
      setAnalyticsInitialFilter(filter);
      setActiveTab('analytics');
    },
    [setActiveTab]
  );

  const getAnalyticsAuthHeaders = useCallback((): Record<string, string> => {
    return adminToken ? { Authorization: `Bearer ${adminToken}` } : {};
  }, [adminToken]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      if (window.location.pathname.startsWith('/admin')) {
        setActiveTabState(parseAdminSectionFromPath(window.location.pathname));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Global Search Drawer
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [globalSearchTerm, setGlobalSearchTerm] = useState('');

  // Notifications Popover
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  // Selected Lead for Detail Slide-Over
  const [selectedLead, setSelectedLead] = useState<StudentLead | null>(null);

  // New Lead Modal
  const [isNewLeadModalOpen, setIsNewLeadModalOpen] = useState(false);
  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadPhone, setNewLeadPhone] = useState('');
  const [newLeadEmail, setNewLeadEmail] = useState('');
  const [newLeadUni, setNewLeadUni] = useState('');
  const [newLeadCourse, setNewLeadCourse] = useState('');
  const [newLeadCategory, setNewLeadCategory] = useState('University Admission');
  const [isSubmittingNewLead, setIsSubmittingNewLead] = useState(false);

  // Server-hydrated live operational collections
  const [admissions, setAdmissions] = useState<AdminAdmissionCase[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
  const [emailProviderInfo, setEmailProviderInfo] = useState<any>(null);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [serverOverviewStats, setServerOverviewStats] = useState<Partial<AdminOverviewStats> & {
    pendingDocumentVerifications?: number;
    activeStoriesCount?: number;
    activeNotificationsCount?: number;
    activeAnnouncementsCount?: number;
    todaysQueriesCount?: number;
  } | null>(null);
  const [activityEvents, setActivityEvents] = useState<StudentActivityLogEntry[]>([]);
  const [activitySummary, setActivitySummary] = useState<DashboardInquirySourceSummary | null>(null);
  const [crmAnalytics, setCrmAnalytics] = useState<OverallCrmAnalyticsSummary | null>(null);
  const [customKnowledge, setCustomKnowledge] = useState<any[]>([]);
  const [uploadedDocs, setUploadedDocs] = useState<any[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Direct Owner data hydration (auto-bootstraps memory-only Owner Bearer token)
  const refreshAllAdminData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const token = await ensureOwnerSession();
      await refreshCatalogFromBackend();
      if (!token) return;

      const headers = { Authorization: `Bearer ${token}` };

      await Promise.allSettled([
        fetchAdminLeads(),
        fetchAdminStudents(),
        fetch('/api/admin/overview', { cache: 'no-store', headers })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.stats) setServerOverviewStats(d.stats);
          }),
        fetch('/api/admin/admissions', { cache: 'no-store', headers })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (Array.isArray(d?.applications)) setAdmissions(d.applications);
          }),
        fetch('/api/admin/audit-logs', { cache: 'no-store', headers })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (Array.isArray(d?.auditLogs)) setAuditLogs(d.auditLogs);
          }),
        fetch('/api/admin/email/logs', { cache: 'no-store', headers })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (Array.isArray(d?.logs)) setEmailLogs(d.logs);
            if (d?.providerInfo) setEmailProviderInfo(d.providerInfo);
          }),
        fetch('/api/admin/connections', { cache: 'no-store', headers })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (Array.isArray(d?.appointments)) setAppointments(d.appointments);
          }),
        fetch('/api/admin/activity/summary', { cache: 'no-store', headers })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (Array.isArray(d?.events)) setActivityEvents(d.events);
            if (d?.summary) setActivitySummary(d.summary);
            if (d?.crmAnalytics) setCrmAnalytics(d.crmAnalytics);
          }),
        fetch('/api/ai/knowledge', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (Array.isArray(d?.customKnowledge)) setCustomKnowledge(d.customKnowledge);
            if (Array.isArray(d?.uploadedDocs)) setUploadedDocs(d.uploadedDocs);
          })
      ]);
    } catch {
      // keep existing state on transient error
    } finally {
      setIsRefreshing(false);
    }
  }, [ensureOwnerSession, refreshCatalogFromBackend, fetchAdminStudents]);

  useEffect(() => {
    void refreshAllAdminData();
  }, [refreshAllAdminData]);

  // Keyboard shortcut Cmd/Ctrl+K for global search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
        setIsNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Create Admission from Lead
  const handleConvertLeadToAdmission = async (lead: StudentLead) => {
    try {
      const token = await ensureOwnerSession();
      if (!token) return;
      const res = await fetch('/api/admin/admissions', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          leadId: lead.id,
          studentName: lead.studentName,
          studentEmail: lead.email,
          studentPhone: lead.phone,
          permanentAddressNepal: lead.cityNepal || 'Nepal',
          selectedUniversityName: lead.interestedUniversity || 'Indian University',
          selectedCourseName: lead.course || 'Undergraduate',
          intake: 'Autumn 2027',
          currentQualification: lead.academicDetails?.currentQualification || 'Class 12 / NEB +2',
          marksPercentage: lead.academicDetails?.marksPercentage || 75,
          status: 'Inquiry Submitted',
          counselorNotes: `Converted from Lead ${lead.id}. ${lead.followUpNotes || ''}`,
          assignedStaff: lead.assignedStaff || 'Birgunj Head Office'
        })
      });
      const data = await res.json();
      if (data.success) {
        setSelectedLead(null);
        void refreshAllAdminData();
        setActiveTab('verification');
        showToast(`Converted ${lead.studentName} to an Admission Case`);
      }
    } catch {
      showToast('Failed to convert lead to admission case.', 'error');
    }
  };

  // Bulk Action on Leads
  const handleBulkAction = async (action: 'update_status' | 'assign_staff' | 'delete', leadIds: string[], extra?: any) => {
    try {
      const token = await ensureOwnerSession();
      if (!token) return false;
      const res = await fetch('/api/admin/leads/bulk-action', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action, leadIds, ...extra })
      });
      const data = await res.json();
      if (data.success) {
        void fetchAdminLeads();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // Inline CRM Update (Application Status, Contact Status, Verification) with instant DB save
  const handleInlineUpdateLead = useCallback(
    async (
      leadId: string,
      patch: {
        leadStatus?: StudentLead['leadStatus'];
        contactStatus?: LeadContactStatus;
        verificationStatus?: 'Unverified' | 'Verified';
      }
    ) => {
      const ok = await updateLeadStatus(
        leadId,
        patch.leadStatus,
        undefined,
        undefined,
        undefined,
        {
          contactStatus: patch.contactStatus,
          verificationStatus: patch.verificationStatus
        }
      );
      if (ok) {
        if (leadId.startsWith('REG-')) {
          void refreshAllAdminData();
        } else {
          void fetchAdminLeads();
        }
        const label =
          patch.leadStatus
            ? `Status updated to ${patch.leadStatus}`
            : patch.verificationStatus
            ? `Marked ${patch.verificationStatus}`
            : `Contact updated to ${patch.contactStatus}`;
        showToast(label);
      } else {
        showToast('Could not save status update.', 'error');
      }
      return ok;
    },
    [updateLeadStatus, fetchAdminLeads, refreshAllAdminData, showToast]
  );

  // Delete Single Lead
  const handleDeleteSingleLead = async (id: string) => {
    try {
      const token = await ensureOwnerSession();
      if (!token) return false;
      const res = await fetch(`/api/admin/leads/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        void fetchAdminLeads();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // New Lead Submit
  const handleCreateNewLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadName.trim() || !newLeadPhone.trim()) return;
    setIsSubmittingNewLead(true);
    await submitLeadInquiry({
      studentName: newLeadName.trim(),
      phone: newLeadPhone.trim(),
      email: newLeadEmail.trim(),
      interestedUniversity: newLeadUni.trim() || allUniversities[0]?.name || 'Indian University',
      course: newLeadCourse.trim() || 'Undergraduate Program',
      inquiryCategory: newLeadCategory,
      sourcePage: 'Owner Control Center Direct Entry',
      assignedStaff: 'UniKhoj Owner',
      leadStatus: 'New',
      consentStatus: true
    });
    setIsSubmittingNewLead(false);
    setIsNewLeadModalOpen(false);
    setNewLeadName('');
    setNewLeadPhone('');
    setNewLeadEmail('');
    setNewLeadUni('');
    setNewLeadCourse('');
    void fetchAdminLeads();
    showToast('New student lead saved to database');
  };

  // Reset Data
  const handleResetData = async () => {
    try {
      const token = await ensureOwnerSession();
      if (!token) return false;
      const res = await fetch('/api/admin/reset-data', {
        method: 'POST',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        void refreshAllAdminData();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // Test Email
  const handleSendTestEmail = async () => {
    const token = await ensureOwnerSession();
    if (!token) return { success: false, message: 'Owner session required.' };
    const res = await fetch('/api/admin/email/test', {
      method: 'POST',
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}` }
    });
    return res.json();
  };

  // Save Appointment
  const handleSaveAppointment = async (appt: any) => {
    setAppointments((prev) => prev.map((a) => (a.id === appt.id ? appt : a)));
    return true;
  };

  // RAG Knowledge & Uploaded Documents Handlers
  const reloadAiKnowledge = useCallback(async () => {
    try {
      const res = await fetch('/api/ai/knowledge', { cache: 'no-store' });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.success) {
        if (Array.isArray(d.customKnowledge)) setCustomKnowledge(d.customKnowledge);
        if (Array.isArray(d.uploadedDocs)) setUploadedDocs(d.uploadedDocs);
      }
    } catch {
      // ignore transient errors
    }
  }, []);

  const handleAddKnowledge = useCallback(
    async (item: { category: string; title: string; content: string; officialUrl?: string }): Promise<boolean> => {
      try {
        const token = await ensureOwnerSession();
        if (!token) return false;
        const res = await fetch('/api/ai/knowledge', {
          method: 'POST',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            category: item.category,
            title: item.title,
            content: item.content,
            sourceUrl: item.officialUrl || ''
          })
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          await reloadAiKnowledge();
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [ensureOwnerSession, reloadAiKnowledge]
  );

  const handleDeleteKnowledge = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        const token = await ensureOwnerSession();
        if (!token) return false;
        const res = await fetch(`/api/ai/knowledge/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          await reloadAiKnowledge();
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [ensureOwnerSession, reloadAiKnowledge]
  );

  const handleUploadDoc = useCallback(
    async (doc: { fileName: string; category: string; textContent: string }): Promise<boolean> => {
      try {
        const token = await ensureOwnerSession();
        if (!token) return false;
        const res = await fetch('/api/ai/knowledge/upload', {
          method: 'POST',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(doc)
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          await reloadAiKnowledge();
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [ensureOwnerSession, reloadAiKnowledge]
  );

  const handleDeleteDoc = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        const token = await ensureOwnerSession();
        if (!token) return false;
        const res = await fetch(`/api/ai/knowledge/docs/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          await reloadAiKnowledge();
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [ensureOwnerSession, reloadAiKnowledge]
  );

  // Combined Audit Logs (Context + Server)
  const combinedAuditLogs = useMemo(() => {
    const map = new Map<string, any>();
    [...adminAuditLogs, ...auditLogs].forEach((item) => {
      if (item && item.id) map.set(item.id, item);
    });
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
    );
  }, [adminAuditLogs, auditLogs]);

  // Deduplicated Master Student Profiles
  const masterStudentLeads = useMemo(
    () =>
      buildDeduplicatedStudentMasterProfiles({
        leads: studentLeads,
        inquiries: allInquiries,
        registeredStudents,
        admissions,
        appointments,
        activityEvents
      }),
    [studentLeads, allInquiries, registeredStudents, admissions, appointments, activityEvents]
  );

  // Keep selectedLead synced
  const activeSelectedMasterLead = useMemo(() => {
    if (!selectedLead) return null;
    return (
      masterStudentLeads.find((m) => m.id === selectedLead.id || m.allLeadIds.includes(selectedLead.id)) ||
      selectedLead
    );
  }, [selectedLead, masterStudentLeads]);

  // Compute Real Live Database Overview Stats (zero hardcoded mock values)
  const liveOverviewStats = useMemo<AdminOverviewStats>(() => {
    const pendingAdmissionsCount = admissions.filter(
      (a) => a && a.status !== 'Admission & Transit Complete'
    ).length;

    const computed = computeAdminOverviewStats({
      registeredStudentsCount: registeredStudents.length,
      leadsCount: masterStudentLeads.length,
      pendingAdmissionsCount,
      universities: allUniversities,
      scholarships: allScholarships,
      mentors: allMentors,
      standaloneCourses: courses
    });

    return {
      ...computed,
      totalStudents:
        serverOverviewStats?.totalStudents !== undefined
          ? Math.max(computed.totalStudents, serverOverviewStats.totalStudents)
          : computed.totalStudents,
      totalLeads:
        serverOverviewStats?.totalLeads !== undefined
          ? Math.max(computed.totalLeads, serverOverviewStats.totalLeads)
          : computed.totalLeads,
      pendingAdmissions:
        serverOverviewStats?.pendingAdmissions !== undefined && admissions.length === 0
          ? serverOverviewStats.pendingAdmissions
          : computed.pendingAdmissions
    };
  }, [
    admissions,
    registeredStudents.length,
    masterStudentLeads.length,
    allUniversities,
    allScholarships,
    allMentors,
    courses,
    serverOverviewStats
  ]);

  // Urgent follow-ups & failed email alerts
  const todayStr = new Date().toISOString().split('T')[0];
  const urgentFollowUpsCount = masterStudentLeads.filter(
    (l) => l.followUpDate && l.followUpDate <= todayStr && !['Enrolled', 'Archived'].includes(l.leadStatus)
  ).length;
  const failedEmailsCount = masterStudentLeads.filter((l) => l.emailNotification?.status === 'Failed').length;

  // Streamlined 6-section collapsible executive sidebar
  const navItems: SidebarNavItem[] = useMemo(
    () => [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'content', label: 'Content Hub', icon: Layers, badge: allUniversities.length + allScholarships.length },
      {
        id: 'verification',
        label: 'Verification Desk',
        icon: ShieldCheck,
        badge: serverOverviewStats?.pendingDocumentVerifications || undefined
      },
      { id: 'leads', label: 'Leads & Queries', icon: Users, badge: masterStudentLeads.length },
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      { id: 'studio', label: 'Notifications & Stories', icon: Bell },
      { id: 'settings', label: 'Settings & Alerts', icon: Settings }
    ],
    [
      allUniversities.length,
      allScholarships.length,
      masterStudentLeads.length,
      serverOverviewStats?.pendingDocumentVerifications
    ]
  );

  // Global Quick Search Matches
  const quickSearchResults = useMemo(() => {
    const q = globalSearchTerm.trim().toLowerCase();
    if (!q) return { unis: [], scholarships: [], mentors: [], leads: [] };
    return {
      unis: allUniversities.filter((u) => u.name.toLowerCase().includes(q) || u.city?.toLowerCase().includes(q)).slice(0, 4),
      scholarships: allScholarships.filter((s) => s.title.toLowerCase().includes(q)).slice(0, 3),
      mentors: allMentors.filter((m) => m.name.toLowerCase().includes(q) || m.currentUniversity?.toLowerCase().includes(q)).slice(0, 3),
      leads: masterStudentLeads.filter((l) => l.studentName.toLowerCase().includes(q) || l.phone?.includes(q)).slice(0, 3)
    };
  }, [globalSearchTerm, allUniversities, allScholarships, allMentors, masterStudentLeads]);

  const activeTabLabel =
    navItems.find((i) => i.id === activeTab)?.label || 'Overview';

  return (
    <div
      data-testid="owner-admin-shell"
      className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-orange-50/40 flex flex-col font-sans text-slate-900"
    >
      {/* Toast Feedback Banner */}
      {toastMessage && (
        <div
          data-testid="owner-admin-toast"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl backdrop-blur-xl border text-xs font-bold flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-3 ${
            toastMessage.type === 'error'
              ? 'bg-rose-950/90 text-white border-rose-500/40'
              : 'bg-slate-900/90 text-white border-emerald-400/40'
          }`}
        >
          {toastMessage.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white ml-2"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Clean Compact Frosted-Glass Topbar (zero public site navbar clutter) */}
      <header
        data-testid="owner-admin-topbar"
        className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-slate-200/80 px-3 sm:px-5 lg:px-6 py-2.5 flex items-center justify-between gap-3"
      >
        {/* Left: Mobile Drawer Toggle, Compact Brand & Breadcrumb */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileNavOpen((v) => !v)}
            data-testid="admin-mobile-menu-btn"
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 lg:hidden rounded-xl transition-colors"
            aria-label="Toggle Owner Navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="flex items-center gap-2 text-left shrink-0"
          >
            <UniKhojLogo className="h-7 w-auto" showText={false} />
            <div className="leading-tight">
              <span className="font-extrabold text-[#0B2545] text-sm tracking-tight block">
                UniKhoj <span className="text-orange-600">Owner</span>
              </span>
              <span className="text-[10px] text-slate-500 font-medium hidden sm:block">
                Admission Panel
              </span>
            </div>
          </button>

          <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-500 pl-3 border-l border-slate-200/80 truncate">
            <span>Control Center</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-slate-900 font-semibold truncate">{activeTabLabel}</span>
          </div>
        </div>

        {/* Center: Compact Quick Search */}
        <div className="flex-1 max-w-sm hidden md:block">
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="w-full py-1.5 px-3 rounded-xl bg-slate-100/80 hover:bg-slate-100 border border-slate-200/80 text-xs text-slate-500 flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">Quick search universities, mentors, leads...</span>
            </span>
            <kbd className="px-1.5 py-0.5 bg-white text-[10px] rounded border border-slate-200 text-slate-400 font-mono">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Right: Sync Refresh, Quick Lead, Alerts, Owner Role Tag, Public Site Link */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void refreshAllAdminData()}
            disabled={isRefreshing}
            title="Sync latest database records"
            className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 border border-slate-200/70 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-orange-600' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setIsNewLeadModalOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-orange-600 hover:bg-orange-700 text-white shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Lead</span>
          </button>

          {/* Operational Alerts */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsNotifOpen((v) => !v)}
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 rounded-xl border border-slate-200/70 transition-colors relative"
              aria-label="Operational Alerts"
            >
              <Bell className="w-3.5 h-3.5" />
              {(urgentFollowUpsCount > 0 || failedEmailsCount > 0) && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-rose-500" />
              )}
            </button>

            {isNotifOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white/95 backdrop-blur-xl text-slate-900 rounded-2xl shadow-2xl border border-slate-200 p-4 z-50 text-xs space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="font-bold text-slate-900">Action Alerts</span>
                  <button type="button" onClick={() => setIsNotifOpen(false)} className="text-slate-400 hover:text-slate-700">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {urgentFollowUpsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => { setActiveTab('leads'); setIsNotifOpen(false); }}
                    className="w-full text-left p-2.5 bg-rose-50 rounded-xl border border-rose-100 text-rose-900 hover:bg-rose-100/70 transition-colors"
                  >
                    <div className="font-bold">{urgentFollowUpsCount} Follow-ups Due</div>
                    <div className="text-[11px] text-rose-700 mt-0.5">Open Lead CRM to respond.</div>
                  </button>
                )}
                {failedEmailsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => { setActiveTab('settings'); setIsNotifOpen(false); }}
                    className="w-full text-left p-2.5 bg-amber-50 rounded-xl border border-amber-100 text-amber-900 hover:bg-amber-100/70 transition-colors"
                  >
                    <div className="font-bold">{failedEmailsCount} Pending Email Alerts</div>
                    <div className="text-[11px] text-amber-700 mt-0.5">Review delivery logs in Settings & Alerts.</div>
                  </button>
                )}
                {urgentFollowUpsCount === 0 && failedEmailsCount === 0 && (
                  <div className="py-3 text-center text-slate-500 text-xs">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
                    All queues are clear.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Authenticated Admin Badge */}
          <span
            data-testid="owner-role-indicator"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-medium"
          >
            <Shield className="w-3 h-3 text-indigo-400" />
            <span className="max-w-[100px] truncate">{adminUser?.name || 'Admin'}</span>
          </span>

          {/* Direct switch back to Public Site */}
          <button
            type="button"
            onClick={() => navigateToHome()}
            data-testid="admin-view-public-site-btn"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
            title="Open Public UniKhoj Site"
          >
            <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Site</span>
          </button>

          {/* Secure Logout */}
          {onSecureLogout && (
            <button
              type="button"
              onClick={() => void onSecureLogout()}
              data-testid="admin-logout-btn"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
              title="Secure Logout"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Workspace: Compact Frosted-Glass Sidebar + Content Viewport */}
      <div className="flex-1 flex min-w-0">
        {/* Desktop Collapsible 6-Section Sidebar */}
        <aside
          data-testid="owner-admin-sidebar"
          className={`${
            isSidebarCollapsed ? 'w-[68px]' : 'w-60'
          } shrink-0 bg-white border-r border-slate-200/90 hidden lg:flex flex-col justify-between sticky top-[57px] h-[calc(100vh-57px)] transition-all duration-200`}
        >
          <div className="p-2.5 space-y-1 flex-1 overflow-y-auto">
            <div className={`flex items-center ${isSidebarCollapsed ? 'justify-center' : 'justify-between px-2'} py-1.5 mb-1`}>
              {!isSidebarCollapsed && (
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Workspace
                </span>
              )}
              <button
                type="button"
                onClick={() => setIsSidebarCollapsed((v) => !v)}
                aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="p-1 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
              >
                {isSidebarCollapsed ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
              </button>
            </div>

            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`admin-nav-${item.id}`}
                  title={isSidebarCollapsed ? item.label : undefined}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center ${
                    isSidebarCollapsed ? 'justify-center px-2' : 'justify-between px-2.5'
                  } py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    {!isSidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!isSidebarCollapsed && item.badge !== undefined && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                        isActive ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="p-2.5 border-t border-slate-200/80 space-y-2 bg-slate-50/50">
            {!isSidebarCollapsed && (
              <div className="px-2">
                <div className="text-[11px] font-semibold text-slate-800 truncate">{BUSINESS_CONFIG.office}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{BUSINESS_CONFIG.businessPhoneDisplay}</div>
              </div>
            )}
            {onSecureLogout && (
              <button
                type="button"
                onClick={() => void onSecureLogout()}
                className={`w-full flex items-center ${
                  isSidebarCollapsed ? 'justify-center' : 'justify-start px-2'
                } gap-2 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 transition cursor-pointer`}
                title="Logout"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                {!isSidebarCollapsed && <span>Sign Out</span>}
              </button>
            )}
          </div>
        </aside>

        {/* Mobile Navigation Drawer */}
        {isMobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
              onClick={() => setIsMobileNavOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] bg-white text-slate-800 h-full p-4 overflow-y-auto flex flex-col justify-between shadow-2xl z-10 border-r border-slate-200">
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <span className="font-semibold text-slate-900 text-sm">UniKhoj Admin</span>
                  <button
                    type="button"
                    onClick={() => setIsMobileNavOpen(false)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                    aria-label="Close navigation"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`admin-mobile-nav-${item.id}`}
                        onClick={() => {
                          setActiveTab(item.id);
                          setIsMobileNavOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                          <span>{item.label}</span>
                        </span>
                        {item.badge !== undefined && (
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold ${
                              isActive ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
              {onSecureLogout && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileNavOpen(false);
                    void onSecureLogout();
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-slate-200 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              )}
            </div>
          </div>
        )}

        {/* Content Viewport */}
        <main className="flex-1 min-w-0 overflow-x-hidden p-4 sm:p-6 lg:p-7">
          <div className="max-w-7xl mx-auto">
            <Suspense
              fallback={
                <div className="p-10 text-center text-xs font-semibold text-slate-500">
                  Loading control module...
                </div>
              }
            >
              {activeTab === 'overview' && (
                <AdminOverviewV2
                  totalLeads={liveOverviewStats.totalLeads}
                  pendingDocumentVerifications={serverOverviewStats?.pendingDocumentVerifications ?? 0}
                  activeUniversities={allUniversities.filter((u) => u.publishStatus !== 'draft').length}
                  activeStoriesNotifications={serverOverviewStats?.activeAnnouncementsCount ?? 0}
                  todaysAdmissionQueries={serverOverviewStats?.todaysQueriesCount ?? 0}
                  loading={isRefreshing && !serverOverviewStats}
                  onNavigate={(section) => setActiveTab(section)}
                  onOpenAnalyticsFilter={openAnalyticsWithFilter}
                />
              )}

              {activeTab === 'analytics' && (
                <BehaviorAnalytics
                  initialStudentKey={analyticsTargetStudentKey}
                  initialFilter={analyticsInitialFilter}
                  onClearTargetStudent={() => setAnalyticsTargetStudentKey(null)}
                  onNavigateToLeads={() => setActiveTab('leads')}
                  onNavigateToVerification={() => setActiveTab('verification')}
                  getAuthHeaders={getAnalyticsAuthHeaders}
                />
              )}

              {activeTab === 'leads' && (
                <LeadManagement
                  leads={masterStudentLeads}
                  registeredStudents={registeredStudents}
                  admissions={admissions}
                  activityEvents={activityEvents}
                  crmAnalytics={crmAnalytics}
                  onSelectLead={(l) => setSelectedLead(l)}
                  onViewAnalytics={(l) => {
                    const realLeadId = l.id && !l.id.startsWith('REG-') ? l.id : '';
                    const digits = String(l.phone || '').replace(/\D/g, '');
                    const phone10 = digits.length > 10 ? digits.slice(-10) : digits;
                    const email = String(l.email || '').trim().toLowerCase();
                    const key = realLeadId
                      ? `lead:${realLeadId}`
                      : phone10
                      ? `ph:${phone10}`
                      : email
                      ? `em:${email}`
                      : `sid:${l.id}`;
                    openStudentAnalytics(key);
                  }}
                  onInlineUpdateLead={handleInlineUpdateLead}
                  onOpenNewLeadModal={() => setIsNewLeadModalOpen(true)}
                  onExportCsv={exportLeadsCsv}
                  onBulkAction={async (action, selectedMasterIds, extra) => {
                    const expandedIds = Array.from(
                      new Set(
                        selectedMasterIds.flatMap((mId) => {
                          const found = masterStudentLeads.find((m) => m.id === mId);
                          return found?.allLeadIds && found.allLeadIds.length > 0 ? found.allLeadIds : [mId];
                        })
                      )
                    ).filter((id) => !id.startsWith('REG-'));
                    if (expandedIds.length === 0) return false;
                    return handleBulkAction(action, expandedIds, extra);
                  }}
                  onDeleteSingle={async (id) => {
                    const found = masterStudentLeads.find((m) => m.id === id);
                    const allIds = found?.allLeadIds || [id];
                    const deletableIds = allIds.filter((itemId) => !itemId.startsWith('REG-'));
                    if (deletableIds.length === 0) {
                      showToast('Registered account records cannot be deleted as inquiries.', 'error');
                      return false;
                    }
                    const ok =
                      deletableIds.length > 1
                        ? await handleBulkAction('delete', deletableIds)
                        : await handleDeleteSingleLead(deletableIds[0]);
                    if (ok) showToast(`Deleted student record ${id}`);
                    return ok;
                  }}
                  canEdit={true}
                  canDelete={true}
                  canExport={true}
                  onRefresh={refreshAllAdminData}
                />
              )}

              {activeTab === 'content' && (
                <ContentHubManager
                  initialTab={contentHubInitialTab}
                  adminToken={adminToken}
                  universities={allUniversities}
                  scholarships={allScholarships}
                  mentors={allMentors}
                  appointments={appointments}
                  leads={studentLeads}
                  uniMatchConfig={uniMatchConfig}
                  onAddUniversity={(uni) => {
                    addUniversity(uni);
                    showToast(`Added ${uni.name} (${uni.publishStatus || 'published'})`);
                  }}
                  onUpdateUniversity={(uni) => {
                    updateUniversity(uni);
                    showToast(`Updated ${uni.name} (${uni.publishStatus || 'published'})`);
                  }}
                  onToggleFeatured={(id, nextFeatured) => {
                    toggleUniversityFeatured(id, nextFeatured);
                    const target = allUniversities.find((u) => u.id === id);
                    showToast(`${target?.name || 'University'} ${nextFeatured ? 'marked as Featured' : 'removed from Featured'}`);
                  }}
                  onTogglePublic={(id, nextStatus) => {
                    toggleUniversityPublic(id, nextStatus);
                    const target = allUniversities.find((u) => u.id === id);
                    showToast(`${target?.name || 'University'} is now ${nextStatus === 'published' ? 'Public' : 'Draft (Hidden)'}`);
                  }}
                  onDeleteUniversity={(id) => {
                    deleteUniversity(id);
                    showToast('University removed from catalog');
                  }}
                  onAddScholarship={(sch) => {
                    addScholarship(sch);
                    showToast(`Added scholarship "${sch.title}" (${sch.publishStatus || 'published'})`);
                  }}
                  onUpdateScholarship={(sch) => {
                    updateScholarship(sch);
                    showToast(`Updated scholarship "${sch.title}" (${sch.publishStatus || 'published'})`);
                  }}
                  onDeleteScholarship={(id) => {
                    deleteScholarship(id);
                    showToast('Scholarship removed from public listing');
                  }}
                  onSaveAppointment={handleSaveAppointment}
                  onAddMentor={(m) => {
                    addMentor(m);
                    showToast(`Added student mentor ${m.name}`);
                  }}
                  onUpdateMentor={(m) => {
                    updateMentor(m);
                    showToast(`Updated student mentor ${m.name}`);
                  }}
                  onToggleMentorActive={(id, nextActive) => {
                    toggleMentorActive(id, nextActive);
                    showToast(nextActive ? 'Mentor is now Active on public Connect page' : 'Mentor paused');
                  }}
                  onDeleteMentor={(id) => {
                    deleteMentor(id);
                    showToast('Student mentor deleted');
                  }}
                  onUpdateUniMatchConfig={(cfg) => {
                    updateUniMatchConfig(cfg);
                    showToast('Updated UniMatch scoring rules');
                  }}
                  onToast={showToast}
                />
              )}

              {activeTab === 'verification' && (
                <DocumentVerificationDesk
                  adminToken={adminToken}
                  universities={allUniversities}
                  scholarships={allScholarships}
                  mentors={allMentors}
                  leads={masterStudentLeads}
                  students={registeredStudents}
                  admissions={admissions}
                  onUpdateUniversity={updateUniversity}
                  onUpdateScholarship={updateScholarship}
                  onUpdateAdmission={async (id, updates) => {
                    const token = await ensureOwnerSession();
                    if (!token) return false;
                    const res = await fetch(`/api/admin/admissions/${encodeURIComponent(id)}`, {
                      method: 'PATCH',
                      cache: 'no-store',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`
                      },
                      body: JSON.stringify(updates)
                    });
                    const d = await res.json();
                    if (d.success) {
                      void refreshAllAdminData();
                      showToast('Updated admission application status');
                    }
                    return d.success;
                  }}
                  onCreateAdmission={async (appData) => {
                    const token = await ensureOwnerSession();
                    if (!token) return false;
                    const res = await fetch('/api/admin/admissions', {
                      method: 'POST',
                      cache: 'no-store',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`
                      },
                      body: JSON.stringify(appData)
                    });
                    const d = await res.json();
                    if (d.success) {
                      void refreshAllAdminData();
                      showToast('Created new admission case');
                    }
                    return d.success;
                  }}
                  onVerificationSynced={refreshAllAdminData}
                  onViewAnalytics={openStudentAnalytics}
                  onToast={showToast}
                />
              )}

              {activeTab === 'studio' && (
                <NotificationsStoriesStudio
                  adminToken={adminToken}
                  onToast={showToast}
                  onStatsChanged={() => void refreshAllAdminData()}
                />
              )}

              {activeTab === 'settings' && (
                <AdminSettingsAlerts
                  adminToken={adminToken}
                  currency={currency}
                  onSetCurrency={setCurrency}
                  onResetData={handleResetData}
                  onToast={showToast}
                />
              )}
            </Suspense>
          </div>
        </main>
      </div>

      {/* Lead Detail Slide-Over Drawer */}
      {activeSelectedMasterLead && (
        <Suspense fallback={null}>
          <LeadDetailDrawer
            lead={activeSelectedMasterLead}
            activityEvents={activityEvents}
            onClose={() => setSelectedLead(null)}
            onUpdateStatus={async (id, status, notes, staff, fDate, extra) => {
              const master = activeSelectedMasterLead as StudentMasterProfile;
              const allIds = master.allLeadIds || [id];
              const ok = await updateLeadStatus(id, status, notes, staff, fDate, extra);
              if (allIds.length > 1) {
                await handleBulkAction('update_status', allIds, { newStatus: status });
                if (staff) await handleBulkAction('assign_staff', allIds, { assignedStaff: staff });
              }
              if (ok) {
                void refreshAllAdminData();
                showToast(`Updated ${master.studentName} status to ${status}`);
              }
              return ok;
            }}
            onRetryEmail={async (id) => {
              const r = await retryLeadEmail(id);
              void refreshAllAdminData();
              return r;
            }}
            onConvertToAdmission={handleConvertLeadToAdmission}
            canEdit={true}
          />
        </Suspense>
      )}

      {/* Quick Search Dialog */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-start justify-center pt-20 p-4">
          <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 flex items-center gap-2.5">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={globalSearchTerm}
                onChange={(e) => setGlobalSearchTerm(e.target.value)}
                placeholder="Search universities, scholarships, mentors, or leads..."
                className="flex-1 text-sm bg-transparent text-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-3 space-y-3 text-xs">
              {!globalSearchTerm.trim() ? (
                <p className="text-slate-500 text-center py-6">
                  Type a keyword to jump directly to any University, Scholarship, Mentor, or Lead.
                </p>
              ) : (
                <>
                  {quickSearchResults.unis.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase text-slate-400 px-2">Universities</div>
                      {quickSearchResults.unis.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setContentHubInitialTab('universities');
                            setActiveTab('content');
                            setIsSearchOpen(false);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between"
                        >
                          <span className="font-semibold text-slate-900">{u.name}</span>
                          <span className="text-slate-500">{u.state}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {quickSearchResults.scholarships.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase text-slate-400 px-2">Scholarships</div>
                      {quickSearchResults.scholarships.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setContentHubInitialTab('scholarships');
                            setActiveTab('content');
                            setIsSearchOpen(false);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between"
                        >
                          <span className="font-semibold text-slate-900">{s.title}</span>
                          <span className="text-slate-500">{s.status}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {quickSearchResults.mentors.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase text-slate-400 px-2">Student Mentors</div>
                      {quickSearchResults.mentors.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setContentHubInitialTab('connections');
                            setActiveTab('content');
                            setIsSearchOpen(false);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between"
                        >
                          <span className="font-semibold text-slate-900">{m.name}</span>
                          <span className="text-slate-500">{m.currentUniversity}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {quickSearchResults.leads.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase text-slate-400 px-2">Student Leads</div>
                      {quickSearchResults.leads.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => {
                            setSelectedLead(l);
                            setIsSearchOpen(false);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between"
                        >
                          <span className="font-semibold text-slate-900">{l.studentName}</span>
                          <span className="font-mono text-slate-500">{l.phone}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {quickSearchResults.unis.length === 0 &&
                    quickSearchResults.scholarships.length === 0 &&
                    quickSearchResults.mentors.length === 0 &&
                    quickSearchResults.leads.length === 0 && (
                      <p className="text-slate-500 text-center py-6">No matching records found.</p>
                    )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Direct Add Lead Modal */}
      {isNewLeadModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Add Student Lead</h3>
              <button
                type="button"
                onClick={() => setIsNewLeadModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateNewLead} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Student Full Name *</label>
                <input
                  type="text"
                  required
                  value={newLeadName}
                  onChange={(e) => setNewLeadName(e.target.value)}
                  placeholder="e.g., Aarav Sharma"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white text-slate-900"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone / WhatsApp *</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    maxLength={getNepalPhoneMaxLength(newLeadPhone)}
                    value={newLeadPhone}
                    onChange={(e) => setNewLeadPhone(sanitizeNepalPhoneInput(e.target.value))}
                    placeholder="98XXXXXXXX or +97798XXXXXXXX"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={newLeadEmail}
                    onChange={(e) => setNewLeadEmail(e.target.value)}
                    placeholder="student@email.com"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white text-slate-900"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target University</label>
                  <input
                    type="text"
                    value={newLeadUni}
                    onChange={(e) => setNewLeadUni(e.target.value)}
                    placeholder="e.g., Sharda University"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Course</label>
                  <input
                    type="text"
                    value={newLeadCourse}
                    onChange={(e) => setNewLeadCourse(e.target.value)}
                    placeholder="e.g., B.Tech CSE"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={newLeadCategory}
                  onChange={(e) => setNewLeadCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white text-slate-900"
                >
                  <option value="University Admission">University Admission</option>
                  <option value="Scholarship Inquiry">Scholarship Inquiry</option>
                  <option value="Student Mentor Request">Student Mentor Request</option>
                  <option value="General Counseling">General Counseling</option>
                </select>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewLeadModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingNewLead}
                  className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold"
                >
                  {isSubmittingNewLead ? 'Saving...' : 'Save Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
