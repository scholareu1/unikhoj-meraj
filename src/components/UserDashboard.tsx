import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Bookmark,
  Award,
  Sparkles,
  LogOut,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  Trash2,
  User,
  Phone,
  MapPin,
  Edit3,
  Save,
  ChevronRight,
  ChevronDown,
  HelpCircle,
  MessageCircle,
  GraduationCap,
  ShieldCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  FolderCheck,
  RefreshCw,
  Camera,
  Upload,
  Loader2,
  KeyRound,
  Bell,
  Flame
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import { UserProfile } from '../types/index.ts';
import { authService, studentService } from '../services/supabaseService.ts';
import { supabase, isSupabaseConfigured, CUSTOM_SMTP_SENDER } from '../services/supabaseClient.ts';
import { normalizeStudentProfile } from '../utils/careerAdviceFlow.ts';
import {
  validatePasswordStrength,
  parseOtpDigitsArray,
  applyOtpDigitInput,
  validateOtpDigitsRealtime,
  validateStudentProfileFields,
  validateSignUpFormFields,
  isValidEmailFormat,
  mergeLeadAndStudentProfile
} from '../utils/authValidation.ts';
import {
  sanitizeNepalPhoneInput,
  getNepalPhoneMaxLength,
  validateNepalPhone
} from '../utils/phoneValidation.ts';
import {
  type AccountSubView,
  parseAccountSubViewFromPath,
  buildAccountSubViewPath,
  resolveAccountBackTarget
} from '../utils/accountNavigation.ts';
import {
  isPushNotificationsActive,
  getBrowserNotificationPermission,
  requestUniKhojPushPermission,
  disablePushNotifications,
  sendUniKhojNotification,
  PUSH_PREF_CHANGED_EVENT
} from '../utils/pushNotifications.ts';
import { evaluateDailyVisitStreak } from '../utils/streakGamification.ts';
import { trackStudentActivity } from '../utils/activityTracker.ts';
import { AccountEditProfileView } from './account/AccountEditProfileView.tsx';
import { AccountSubPageViews } from './account/AccountSubPageViews.tsx';
import { getAvatarMonogram, resolveUploadedAvatarUrl } from './account/avatarMonogram.ts';
import {
  AUTH_ERROR_MESSAGES,
  formatAuthErrorMessage,
  isDuplicateAuthError,
  normalizeAuthEmail
} from '../utils/errorSanitizer.ts';
import { evaluateProfileVerification } from '../utils/profileVerification.ts';
import { GLOBAL_TAB_RESET_EVENT } from '../utils/navigationReset.ts';

const QUALIFICATION_OPTIONS = [
  'NEB +2 Science (PCM / PCB)',
  'NEB +2 Management / Commerce',
  'SEE / Class 10',
  'CTEVT 3-Year Diploma',
  'A-Levels / CBSE Class 12',
  'Bachelor Degree (Seeking Master/PG)'
];

const COURSE_INTEREST_OPTIONS = [
  'B.Tech Computer Science & Engineering (AI/ML)',
  'B.Tech Civil / Mechanical / Electrical',
  'BBA / MBA (Business & Management)',
  'BCA / MCA (Computer Applications & IT)',
  'B.Pharm / B.Sc Nursing / Allied Health',
  'MBBS / BDS (Medical & Dental)',
  'B.Sc Agriculture / Biotechnology',
  'Hotel Management / Law / Design'
];

export const UserDashboard: React.FC = () => {
  const {
    currentUser,
    setCurrentUser,
    clearUserSessionState,
    universities,
    scholarships,
    savedUniversities,
    toggleSaveUniversity,
    savedScholarships,
    toggleSaveScholarship,
    setActiveTab,
    openOnlineAdmissionTracker,
    setSelectedUniForModal,
    setSelectedScholarshipForModal,
    startAdmissionInquiry,
    uploadDocumentToInquiry,
    submitInquiry,
    userApplications
  } = useUniKhoj();

  // Dedicated Sub-Page & Edit Profile View State (with strict single-step history navigation)
  const [accountSubView, setAccountSubView] = useState<AccountSubView>(() =>
    typeof window !== 'undefined' ? parseAccountSubViewFromPath(window.location.pathname) : 'overview'
  );
  const pushedSubViewRef = useRef<boolean>(
    typeof window !== 'undefined' && parseAccountSubViewFromPath(window.location.pathname) !== 'overview'
  );

  // Push Notification Settings Toggle State
  const [pushEnabled, setPushEnabled] = useState<boolean>(() => isPushNotificationsActive());
  const [pushPermissionState, setPushPermissionState] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );
  const [isTogglingPush, setIsTogglingPush] = useState(false);

  // Editable Profile Feedback & Loading State
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSavedToast, setProfileSavedToast] = useState<string>('');

  // Avatar Upload State & File Input Ref
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Verification Document Upload State
  const [selectedDocType, setSelectedDocType] = useState('Class 12 / NEB Transcript');
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);

  // Inline Login / Sign Up / Forgot Password Recovery State (when logged out)
  const [authSubMode, setAuthSubMode] = useState<
    'signin' | 'signup' | 'verify_email' | 'forgot_email' | 'reset_password'
  >('signin');
  const [isInlineRecoveryOtp, setIsInlineRecoveryOtp] = useState(false);
  const [loginName, setLoginName] = useState('');
  const [loginPhone, setLoginPhone] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [confirmLoginPassword, setConfirmLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showConfirmLoginPassword, setShowConfirmLoginPassword] = useState(false);
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetNewPassword, setShowResetNewPassword] = useState(false);
  const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(false);
  const [loginAddress, setLoginAddress] = useState('');
  const [loginQualification, setLoginQualification] = useState('');
  const [loginCourse, setLoginCourse] = useState('');

  // 6-Digit OTP Boxes State for Inline Sign Up & Forgot Password Recovery
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpRejectedNonDigit, setOtpRejectedNonDigit] = useState(false);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResendingEmail, setIsResendingEmail] = useState(false);
  const [pendingInlineUser, setPendingInlineUser] = useState<any>(null);
  const [inlineRecoveryResetToken, setInlineRecoveryResetToken] = useState<string>('');
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const inFlightAuthRef = useRef(false);
  const [authError, setAuthError] = useState('');
  const [authSuccessMsg, setAuthSuccessMsg] = useState('');

  const loginPasswordValidation = validatePasswordStrength(loginPassword);
  const otpRealtimeValidation = validateOtpDigitsRealtime(otpDigits, otpRejectedNonDigit);
  const joinedOtpCode = otpRealtimeValidation.joinedCode;

  // Sync Account sub-view with browser back/forward (popstate) strictly one level at a time
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseAccountSubViewFromPath(window.location.pathname);
      setAccountSubView(parsed);
      pushedSubViewRef.current = parsed !== 'overview';
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Universal Pop-to-Root: clicking/double-clicking Account tab immediately returns to Account Main overview
  useEffect(() => {
    const handleTabReset = (e: Event) => {
      const custom = e as CustomEvent<{ tab?: string; reason?: string }>;
      if (custom.detail?.tab !== 'dashboard') return;
      setAccountSubView('overview');
      pushedSubViewRef.current = false;
      setProfileSavedToast('');
      if (custom.detail?.reason === 'signout') {
        setAuthSubMode('signin');
        setIsInlineRecoveryOtp(false);
        setAuthError('');
        setAuthSuccessMsg('');
      } else if (!currentUser) {
        setAuthSubMode('signin');
        setIsInlineRecoveryOtp(false);
        setAuthError('');
        setAuthSuccessMsg('');
      }
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/account/')) {
        try {
          window.history.replaceState({ tab: 'dashboard', accountView: 'overview' }, '', '/account');
        } catch {
          // ignore history errors
        }
      }
    };
    window.addEventListener(GLOBAL_TAB_RESET_EVENT, handleTabReset);
    return () => window.removeEventListener(GLOBAL_TAB_RESET_EVENT, handleTabReset);
  }, [currentUser]);

  // Keep Account Settings push toggle synchronized with top NotificationPermissionBar
  useEffect(() => {
    const syncPushState = () => {
      setPushEnabled(isPushNotificationsActive());
      setPushPermissionState(getBrowserNotificationPermission());
    };
    window.addEventListener(PUSH_PREF_CHANGED_EVENT, syncPushState);
    window.addEventListener('storage', syncPushState);
    return () => {
      window.removeEventListener(PUSH_PREF_CHANGED_EVENT, syncPushState);
      window.removeEventListener('storage', syncPushState);
    };
  }, []);

  // Dynamically hydrate student's persisted profile & applications strictly scoped to currentUser.id
  const hydratedKeyRef = useRef<string>('');
  useEffect(() => {
    if (!currentUser?.email) {
      hydratedKeyRef.current = '';
      return;
    }
    const normEmail = currentUser.email.trim().toLowerCase();
    const activeId = (currentUser.id || '').trim();
    const hydrationKey = `${activeId}:${normEmail}`;
    if (hydratedKeyRef.current === hydrationKey) return;
    hydratedKeyRef.current = hydrationKey;

    let isMounted = true;
    studentService
      .fetchStudentDashboardData(currentUser)
      .then(({ profile, applications }) => {
        if (!isMounted) return;
        setCurrentUser((prev) => {
          if (!prev) return prev;
          if (prev.id !== currentUser.id || prev.email.trim().toLowerCase() !== normEmail) {
            return prev;
          }
          const existingInquiries = prev.inquiries || [];
          const seenIds = new Set(existingInquiries.map((i) => i.id.toUpperCase()));
          const mergedApps = [
            ...existingInquiries,
            ...(applications || []).filter((a) => !seenIds.has(a.id.toUpperCase()))
          ];
          return {
            ...prev,
            name: profile?.name || prev.name,
            phone: profile?.phone ?? prev.phone,
            address: profile?.address || prev.address,
            cityInNepal: profile?.cityInNepal || prev.cityInNepal,
            qualification: profile?.qualification || prev.qualification,
            currentEducation: profile?.currentEducation || prev.currentEducation,
            courseInterest: profile?.courseInterest || prev.courseInterest,
            avatar:
              prev.avatar === ''
                ? ''
                : resolveUploadedAvatarUrl(profile?.avatar) || resolveUploadedAvatarUrl(prev.avatar),
            savedUniversityIds: Array.isArray(profile?.savedUniversityIds)
              ? profile.savedUniversityIds
              : Array.isArray(prev.savedUniversityIds)
              ? prev.savedUniversityIds
              : [],
            savedScholarshipIds: Array.isArray(profile?.savedScholarshipIds)
              ? profile.savedScholarshipIds
              : Array.isArray(prev.savedScholarshipIds)
              ? prev.savedScholarshipIds
              : [],
            last_visit_date:
              profile?.last_visit_date && (!prev.last_visit_date || profile.last_visit_date > prev.last_visit_date)
                ? profile.last_visit_date
                : prev.last_visit_date,
            current_streak: Math.max(
              typeof profile?.current_streak === 'number' ? profile.current_streak : 0,
              typeof prev.current_streak === 'number' ? prev.current_streak : 0
            ) || prev.current_streak,
            unlocked_rewards: Array.from(
              new Set([
                ...(Array.isArray(prev.unlocked_rewards) ? prev.unlocked_rewards : []),
                ...(Array.isArray(profile?.unlocked_rewards) ? profile.unlocked_rewards : [])
              ])
            ),
            inquiries: mergedApps
          };
        });
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [currentUser?.email, setCurrentUser]);

  // Passive daily streak check on Account mount so header pill reflects current streak accurately
  const streakSyncedRef = useRef<string>('');
  useEffect(() => {
    if (!currentUser?.email && !currentUser?.id) return;
    const key = `${currentUser.id || ''}:${currentUser.email || ''}`;
    if (streakSyncedRef.current === key) return;
    streakSyncedRef.current = key;

    const { state, didChange } = evaluateDailyVisitStreak({
      last_visit_date: currentUser.last_visit_date,
      current_streak: currentUser.current_streak,
      unlocked_rewards: currentUser.unlocked_rewards
    });
    if (didChange) {
      const nextUser = {
        ...currentUser,
        last_visit_date: state.last_visit_date,
        current_streak: state.current_streak,
        unlocked_rewards: state.unlocked_rewards
      };
      setCurrentUser(nextUser);
      void studentService.syncStudentProfile(nextUser, false).catch(() => {});
    }
  }, [currentUser, setCurrentUser]);

  // Strict 60-second cooldown countdown timer for Resend Verification Email
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  // Auto-clear profile toast after 3.5s
  useEffect(() => {
    if (!profileSavedToast) return;
    const id = setTimeout(() => setProfileSavedToast(''), 3500);
    return () => clearTimeout(id);
  }, [profileSavedToast]);

  // Focus first OTP box when entering verify_email sub-mode
  useEffect(() => {
    if (authSubMode === 'verify_email') {
      const id = setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 60);
      return () => clearTimeout(id);
    }
  }, [authSubMode]);

  const savedUniObjects = universities.filter((u) => savedUniversities.includes(u.id));
  const savedSchObjects = scholarships.filter((s) => savedScholarships.includes(s.id));

  // Synchronized real-time list of the logged-in user's university applications
  const studentApplications = userApplications;

  // Uploaded documents across student's applications
  const allUploadedDocs = studentApplications.flatMap((inq) =>
    (inq.documents || [])
      .filter((d) => d.status === 'Uploaded' || d.status === 'Verified')
      .map((d) => ({ ...d, universityName: inq.selectedUniversityName, inquiryId: inq.id }))
  );

  // Task 3.1: Handle Avatar Photo Selection & Upload to Supabase `avatars` Bucket
  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;

    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!validTypes.includes(file.type.toLowerCase())) {
      setProfileSavedToast('Please select a JPG, PNG, or WebP image.');
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const result = await studentService.uploadAvatar(file, currentUser);
      if (result.success && result.avatarUrl) {
        const updatedUser = {
          ...currentUser,
          avatar: result.avatarUrl
        };
        setCurrentUser(updatedUser);
        setProfileSavedToast('Profile photo uploaded & saved to your account!');
      }
    } catch {
      setProfileSavedToast('Could not upload photo right now. Please try again.');
    } finally {
      setIsUploadingAvatar(false);
      if (avatarFileInputRef.current) {
        avatarFileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveAvatar = async () => {
    if (!currentUser) return;
    setIsUploadingAvatar(true);
    try {
      const updatedUser = {
        ...currentUser,
        avatar: ''
      };
      setCurrentUser(updatedUser);
      await studentService.syncStudentProfile(updatedUser, false);
      setProfileSavedToast('Profile photo removed.');
    } catch {
      setProfileSavedToast('Could not remove photo right now.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  // Navigate into a dedicated Account sub-page or Edit Profile screen
  const openAccountSubView = (nextView: AccountSubView) => {
    if (nextView === 'overview') {
      handleBackToAccountOverview();
      return;
    }
    const targetPath = buildAccountSubViewPath(nextView);
    if (typeof window !== 'undefined') {
      try {
        if (accountSubView === 'overview') {
          window.history.pushState({ tab: 'dashboard', accountView: nextView }, '', targetPath);
          pushedSubViewRef.current = true;
        } else {
          window.history.replaceState({ tab: 'dashboard', accountView: nextView }, '', targetPath);
        }
      } catch {
        // ignore history errors
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setAccountSubView(nextView);
  };

  // Strict single-step Back navigation (Sub-Page -> Account, Edit Profile -> Account)
  const handleBackToAccountOverview = () => {
    const target = resolveAccountBackTarget(accountSubView);
    setAccountSubView(target);
    if (typeof window !== 'undefined') {
      if (pushedSubViewRef.current) {
        pushedSubViewRef.current = false;
        window.history.back();
      } else {
        try {
          window.history.replaceState({ tab: 'dashboard', accountView: 'overview' }, '', '/account');
        } catch {
          // ignore history errors
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Save Dedicated Edit Profile View changes
  const handleSaveDedicatedProfile = async (updates: {
    name: string;
    phone: string;
    city: string;
    qualification: string;
    stream: string;
    courseInterest: string;
    marksPercentage?: number;
  }) => {
    if (!currentUser) return;

    setIsSavingProfile(true);
    try {
      const normalizedBase = normalizeStudentProfile(
        {
          id: currentUser.id,
          userIdCode: currentUser.userIdCode,
          name: updates.name,
          phone: updates.phone,
          email: currentUser.email,
          address: updates.city,
          cityInNepal: updates.city,
          qualification: updates.qualification,
          courseInterest: updates.courseInterest,
          marksPercentage:
            typeof updates.marksPercentage === 'number'
              ? updates.marksPercentage
              : currentUser.marksPercentage,
          role: currentUser.role
        },
        currentUser
      );

      const candidateUpdatedUser = {
        ...normalizedBase,
        preferredStream: updates.stream || currentUser.preferredStream,
        last_visit_date: currentUser.last_visit_date,
        current_streak: currentUser.current_streak,
        unlocked_rewards: currentUser.unlocked_rewards,
        savedMatchProfile: normalizedBase.savedMatchProfile
          ? {
              ...normalizedBase.savedMatchProfile,
              studentName: updates.name,
              currentQualification: updates.qualification,
              stream: updates.stream || normalizedBase.savedMatchProfile.stream,
              preferredDegree: updates.courseInterest || normalizedBase.savedMatchProfile.preferredDegree,
              percentage:
                typeof updates.marksPercentage === 'number'
                  ? updates.marksPercentage
                  : normalizedBase.savedMatchProfile.percentage
            }
          : normalizedBase.savedMatchProfile
      };

      const verificationCheck = evaluateProfileVerification(candidateUpdatedUser);
      const updatedUser = {
        ...candidateUpdatedUser,
        isVerified: verificationCheck.isVerified,
        isProfileComplete: verificationCheck.isVerified
      };

      const syncRes = await studentService.syncStudentProfile(updatedUser, true);
      const finalProfile = syncRes.profile
        ? {
            ...syncRes.profile,
            isVerified: evaluateProfileVerification(syncRes.profile).isVerified,
            isProfileComplete: evaluateProfileVerification(syncRes.profile).isVerified
          }
        : updatedUser;
      setCurrentUser(finalProfile);
      const finalCheck = evaluateProfileVerification(finalProfile);
      trackStudentActivity({
        eventType: 'profile_updated',
        targetId: finalProfile.id,
        targetName: finalCheck.isVerified
          ? 'Profile Completed (100% Verified)'
          : `Profile Updated (${finalCheck.completionPercentage}%)`,
        sourcePage: 'Account Edit Profile',
        userId: finalProfile.id,
        studentEmail: finalProfile.email,
        studentPhone: finalProfile.phone,
        metadata: {
          completionPercentage: finalCheck.completionPercentage,
          isVerified: finalCheck.isVerified
        }
      });
      setProfileSavedToast(
        verificationCheck.isVerified
          ? 'Profile saved — your account is now Verified!'
          : 'Student profile saved successfully!'
      );
      handleBackToAccountOverview();
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleTogglePushNotifications = async () => {
    if (isTogglingPush) return;
    setIsTogglingPush(true);
    try {
      if (pushEnabled) {
        disablePushNotifications();
        setPushEnabled(false);
        setProfileSavedToast('Push notifications turned off.');
      } else {
        const res = await requestUniKhojPushPermission();
        setPushPermissionState(getBrowserNotificationPermission());
        if (res.status === 'granted') {
          setPushEnabled(true);
          setProfileSavedToast("UniKhoj Alerts Enabled — You'll now receive admission & scholarship updates");
        } else if (res.status === 'denied') {
          setPushEnabled(false);
          setProfileSavedToast('Notifications are blocked in your browser settings.');
        } else {
          setPushEnabled(false);
        }
      }
    } finally {
      setIsTogglingPush(false);
    }
  };

  const handleSendTestPushAlert = async () => {
    const sent = await sendUniKhojNotification({
      title: 'UniKhoj Alerts Active',
      body: 'Live admission status, deadline & 2027 scholarship updates are enabled on this device.',
      category: 'admission',
      url: '/admission'
    });
    if (sent) {
      setProfileSavedToast('Test notification sent to your device!');
    }
  };

  // Task 3.2: Handle Direct Verification Document Upload inside Verification Documents Drawer
  const handleVerificationDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;

    setIsUploadingDoc(true);
    try {
      const uploadedMeta = await studentService.uploadVerificationDocument(
        file,
        currentUser,
        selectedDocType
      );

      if (studentApplications.length > 0) {
        const targetApp = studentApplications[0];
        const matchingDoc = targetApp.documents.find(
          (d) => d.name.toLowerCase().includes(selectedDocType.toLowerCase().slice(0, 8)) || d.status === 'Not Uploaded'
        );
        if (matchingDoc) {
          uploadDocumentToInquiry(targetApp.id, matchingDoc.id, {
            fileName: uploadedMeta.fileName,
            fileSize: uploadedMeta.fileSize
          });
        } else {
          const newDocId = `doc-${Date.now()}`;
          const updatedApp = {
            ...targetApp,
            documents: [
              ...targetApp.documents,
              {
                id: newDocId,
                name: selectedDocType,
                description: 'Uploaded from Student Account Vault',
                required: true,
                status: 'Uploaded' as const,
                fileName: uploadedMeta.fileName,
                fileSize: uploadedMeta.fileSize,
                uploadedAt: new Date().toLocaleDateString('en-GB')
              }
            ]
          };
          setCurrentUser((prev) =>
            prev
              ? {
                  ...prev,
                  inquiries: [
                    updatedApp,
                    ...(prev.inquiries || []).filter((i) => i.id !== targetApp.id)
                  ]
                }
              : prev
          );
        }
      } else {
        // Create an initial verification application record for the student if none exists yet
        submitInquiry({
          userId: currentUser.id,
          studentName: currentUser.name,
          studentEmail: currentUser.email,
          studentPhone: currentUser.phone || '+977 9805007407',
          permanentAddressNepal: currentUser.address || currentUser.cityInNepal || 'Kathmandu, Nepal',
          selectedUniversityId: 'uni-vit-vellore',
          selectedUniversityName: 'Document Verification Vault',
          selectedCourseId: 'general-verification',
          selectedCourseName: currentUser.courseInterest || 'Undergraduate Program',
          currentQualification: currentUser.qualification || 'NEB +2 Science',
          marksPercentage: currentUser.marksPercentage || 78,
          status: 'Documents Under Review',
          counselorNotes: `Uploaded ${selectedDocType} (${uploadedMeta.fileName})`,
          consentGiven: true,
          documents: [
            {
              id: `doc-${Date.now()}`,
              name: selectedDocType,
              description: 'Student Verification Document',
              required: true,
              status: 'Uploaded',
              fileName: uploadedMeta.fileName,
              fileSize: uploadedMeta.fileSize,
              uploadedAt: new Date().toLocaleDateString('en-GB')
            }
          ]
        });
      }

      trackStudentActivity({
        eventType: 'document_uploaded',
        targetId: uploadedMeta.fileName,
        targetName: selectedDocType,
        sourcePage: 'Account Document Vault',
        userId: currentUser.id,
        studentEmail: currentUser.email,
        studentPhone: currentUser.phone,
        metadata: {
          docType: selectedDocType,
          fileName: uploadedMeta.fileName,
          fileSize: uploadedMeta.fileSize
        }
      });

      setProfileSavedToast(`${selectedDocType} (${uploadedMeta.fileName}) uploaded!`);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Document upload failed. Please check the file (PDF, JPEG, or PNG up to 5 MB) and sign in again.';
      setProfileSavedToast(message);
    } finally {
      setIsUploadingDoc(false);
      if (e.target) {
        e.target.value = '';
      }
    }
  };

  // OTP Box handlers for logged-out inline signup with real-time validation & auto-focus
  const handleOtpDigitChange = (index: number, rawVal: string) => {
    setAuthError('');
    const result = applyOtpDigitInput(otpDigits, index, rawVal, 6);
    setOtpDigits(result.digits);
    setOtpRejectedNonDigit(result.rejectedNonDigit);

    if (result.didAdvance || result.nextFocusIndex !== index) {
      const nextEl = otpInputRefs.current[result.nextFocusIndex];
      nextEl?.focus();
      nextEl?.select?.();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      setOtpRejectedNonDigit(false);
      if (!otpDigits[index] && index > 0) {
        e.preventDefault();
        const nextDigits = [...otpDigits];
        nextDigits[index - 1] = '';
        setOtpDigits(nextDigits);
        otpInputRefs.current[index - 1]?.focus();
      }
      return;
    }

    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpInputRefs.current[index - 1]?.focus();
      return;
    }

    if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpInputRefs.current[index + 1]?.focus();
      return;
    }

    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (!/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        setOtpRejectedNonDigit(true);
        return;
      }
      if (otpDigits[index] === e.key) {
        e.preventDefault();
        setOtpRejectedNonDigit(false);
        if (index < 5) {
          otpInputRefs.current[index + 1]?.focus();
          otpInputRefs.current[index + 1]?.select?.();
        }
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement | HTMLInputElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const pasted = e.clipboardData?.getData('text') || '';
    const hasNonDigits = /\D/.test(pasted.trim());
    const parsed = parseOtpDigitsArray(pasted, 6);
    if (parsed.some(Boolean)) {
      setOtpDigits(parsed);
      setOtpRejectedNonDigit(false);
      setAuthError('');
      const filledCount = parsed.filter(Boolean).length;
      const targetIndex = filledCount < 6 ? filledCount : 5;
      otpInputRefs.current[Math.min(5, Math.max(0, targetIndex))]?.focus();
    } else if (hasNonDigits) {
      setOtpRejectedNonDigit(true);
    }
  };

  // Inline Email Authentication (when user is signed out)
  const handleInlineEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightAuthRef.current || isSendingOtp) return;
    setAuthError('');
    setAuthSuccessMsg('');

    const cleanEmail = normalizeAuthEmail(loginEmail);
    if (cleanEmail) setLoginEmail(cleanEmail);

    if (authSubMode === 'signup') {
      const signUpValidation = validateSignUpFormFields({
        fullName: loginName,
        email: cleanEmail,
        city: loginAddress,
        qualification: loginQualification,
        targetCourse: loginCourse,
        password: loginPassword,
        confirmPassword: confirmLoginPassword
      });
      if (!signUpValidation.isValid) {
        setAuthError(signUpValidation.errorMessage || 'Please complete all required registration fields.');
        return;
      }

      const rawSignupPhone = loginPhone.trim() && loginPhone.trim() !== '+977' ? loginPhone.trim() : '';
      if (rawSignupPhone) {
        const phoneCheck = validateNepalPhone(rawSignupPhone);
        if (!phoneCheck.valid) {
          setAuthError(phoneCheck.error!);
          return;
        }
      }

      inFlightAuthRef.current = true;
      setIsSendingOtp(true);
      try {
        const cleanPhone = rawSignupPhone ? validateNepalPhone(rawSignupPhone).normalized : '';

        if (isSupabaseConfigured()) {
          const signUpRes = await authService.signUpWithEmail(
            cleanEmail,
            loginPassword,
            loginName.trim(),
            cleanPhone,
            {
              address: loginAddress.trim(),
              qualification: loginQualification.trim(),
              courseInterest: loginCourse.trim(),
              role: 'student'
            }
          );

          if (signUpRes.errorCode === 'email_exists' || isDuplicateAuthError(signUpRes.error)) {
            setAuthError(AUTH_ERROR_MESSAGES.EMAIL_EXISTS);
            return;
          }

          if (signUpRes.errorCode === 'rate_limited') {
            setResendCooldown(signUpRes.retryAfterSeconds || 60);
            if (signUpRes.requiresEmailConfirmation) {
              setIsInlineRecoveryOtp(false);
              setInlineRecoveryResetToken('');
              setOtpDigits(['', '', '', '', '', '']);
              setAuthSubMode('verify_email');
            }
            setAuthError(formatAuthErrorMessage(signUpRes.error || AUTH_ERROR_MESSAGES.RATE_LIMITED_OTP, 'signup'));
            return;
          }

          if (signUpRes.error) {
            setAuthError(formatAuthErrorMessage(signUpRes.error, 'signup'));
            return;
          }

          if (signUpRes.user && signUpRes.session) {
            setProfileSavedToast(`Welcome to UniKhoj, ${signUpRes.user.name}!`);
            setCurrentUser(signUpRes.user);
            void studentService
              .syncStudentProfile(signUpRes.user, false)
              .then((synced) => {
                if (synced?.profile) setCurrentUser(synced.profile);
              })
              .catch(() => {});
            return;
          }

          const candidateProfile = mergeLeadAndStudentProfile(
            {
              full_name: loginName.trim(),
              email: cleanEmail,
              phone: cleanPhone,
              city: loginAddress.trim(),
              qualification: loginQualification.trim(),
              target_course: loginCourse.trim(),
              source: 'Account Tab Registration'
            },
            null
          );
          setPendingInlineUser(candidateProfile);
          setIsInlineRecoveryOtp(false);
          setInlineRecoveryResetToken('');
          setOtpDigits(['', '', '', '', '', '']);
          setResendCooldown(60);
          setAuthSuccessMsg(
            `We sent a confirmation email to ${cleanEmail}. Please verify your email or enter your 6-digit code below.`
          );
          setAuthSubMode('verify_email');
          return;
        }

        // Step 1 ONLY: Request server-generated 6-digit OTP; NEVER write user to DB or log in before verification
        const otpRes = await authService.sendEmailOtpCode({
          email: cleanEmail,
          fullName: loginName.trim(),
          phone: cleanPhone,
          city: loginAddress.trim(),
          qualification: loginQualification.trim(),
          targetCourse: loginCourse.trim(),
          password: loginPassword,
          purpose: 'signup'
        });

        if (!otpRes.success) {
          if (otpRes.errorCode === 'email_exists' || isDuplicateAuthError(otpRes.error)) {
            setAuthError(AUTH_ERROR_MESSAGES.EMAIL_EXISTS);
          } else {
            setAuthError(
              formatAuthErrorMessage(
                otpRes.message || 'Could not dispatch verification email. Please try again.',
                'signup'
              )
            );
          }
          return;
        }

        const candidateProfile = mergeLeadAndStudentProfile(
          {
            full_name: loginName.trim(),
            email: cleanEmail,
            phone: cleanPhone,
            city: loginAddress.trim(),
            qualification: loginQualification.trim(),
            target_course: loginCourse.trim(),
            source: 'Account Tab Registration'
          },
          null
        );

        setPendingInlineUser(candidateProfile);
        setIsInlineRecoveryOtp(false);
        setInlineRecoveryResetToken('');
        setOtpDigits(['', '', '', '', '', '']);
        setResendCooldown(otpRes.retryAfterSeconds || 60);
        setAuthSuccessMsg(
          `We sent a 6-digit verification code to ${cleanEmail}. Enter it below to activate your student account.`
        );
        setAuthSubMode('verify_email');
      } finally {
        inFlightAuthRef.current = false;
        setIsSendingOtp(false);
      }
      return;
    }

    if (!cleanEmail || !isValidEmailFormat(cleanEmail)) {
      setAuthError('Please enter a valid email address (e.g., student@gmail.com).');
      return;
    }

    if (authSubMode === 'forgot_email') {
      inFlightAuthRef.current = true;
      setIsSendingOtp(true);
      try {
        const otpRes = await authService.resetPasswordForEmail(cleanEmail);
        if (!otpRes.success) {
          if (otpRes.retryAfterSeconds) setResendCooldown(otpRes.retryAfterSeconds);
          setAuthError(
            formatAuthErrorMessage(
              otpRes.message || 'Unable to send recovery email. Please try again.',
              'forgot_password'
            )
          );
          return;
        }
        setIsInlineRecoveryOtp(true);
        setInlineRecoveryResetToken('');
        setOtpDigits(['', '', '', '', '', '']);
        setResendCooldown(otpRes.retryAfterSeconds || 60);
        setAuthSubMode('verify_email');
        setAuthSuccessMsg(
          isSupabaseConfigured()
            ? otpRes.message ||
                `Password reset email sent to ${cleanEmail}. Check your inbox for the reset link or 6-digit recovery code.`
            : `We sent a 6-digit password recovery OTP to ${cleanEmail}. Enter it below to verify your identity.`
        );
      } finally {
        inFlightAuthRef.current = false;
        setIsSendingOtp(false);
      }
      return;
    }

    if (!loginPassword) {
      setAuthError('Please enter your password.');
      return;
    }

    inFlightAuthRef.current = true;
    setIsSendingOtp(true);
    try {
      const { user: resolvedUser, requiresEmailConfirmation, errorCode, retryAfterSeconds, error: resolvedError } =
        await authService.signInWithEmail(cleanEmail, loginPassword);

      if (resolvedError) {
        if (errorCode === 'rate_limited') {
          setResendCooldown(retryAfterSeconds || 60);
        }
        const isUnconfirmed =
          requiresEmailConfirmation ||
          errorCode === 'email_not_confirmed' ||
          resolvedError.toLowerCase().includes('email not confirmed') ||
          resolvedError.toLowerCase().includes('verify your email');
        if (isUnconfirmed) {
          setIsInlineRecoveryOtp(false);
          setInlineRecoveryResetToken('');
          setOtpDigits(['', '', '', '', '', '']);
          setAuthSubMode('verify_email');

          // Respect active 60s cooldown so repeated Sign In clicks do not trigger duplicate emails
          if (resendCooldown > 0) {
            setAuthSuccessMsg(
              `Your email isn't verified yet. Enter the 6-digit code sent to ${cleanEmail}, or resend in ${resendCooldown}s.`
            );
            setAuthError('');
            return;
          }

          const resendRes = await authService.resendConfirmationEmail(
            cleanEmail,
            loginName.trim() || undefined,
            'signup'
          );
          setResendCooldown(resendRes.retryAfterSeconds || 60);
          if (resendRes.success) {
            setAuthSuccessMsg(
              `Your email isn't verified yet. We sent a fresh 6-digit verification code to ${cleanEmail}.`
            );
            setAuthError('');
          } else {
            setAuthError(formatAuthErrorMessage(resendRes.message || resolvedError, 'signup'));
          }
          return;
        }
        setAuthError(formatAuthErrorMessage(resolvedError, 'signin'));
        return;
      }

      if (resolvedUser) {
        setProfileSavedToast(`Welcome back, ${resolvedUser.name}!`);
        setCurrentUser(resolvedUser);
        void studentService
          .syncStudentProfile(resolvedUser, false)
          .then((synced) => {
            if (synced?.profile) {
              setCurrentUser(synced.profile);
            }
          })
          .catch(() => {});
      }
    } finally {
      inFlightAuthRef.current = false;
      setIsSendingOtp(false);
    }
  };

  const handleVerifyInlineOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightAuthRef.current || isSendingOtp) return;
    const cleanOtp = joinedOtpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setAuthError('Please enter all 6 digits of your verification code.');
      return;
    }

    inFlightAuthRef.current = true;
    setAuthError('');
    setIsSendingOtp(true);
    try {
      const cleanEmail = normalizeAuthEmail(loginEmail);
      const { user, resetToken, error } = await authService.verifyEmailOtp(
        cleanEmail,
        cleanOtp,
        isInlineRecoveryOtp ? 'recovery' : 'signup'
      );
      if (error || !user) {
        setAuthError(formatAuthErrorMessage(error || AUTH_ERROR_MESSAGES.OTP_INVALID, 'otp'));
        return;
      }
      const finalProfile = mergeLeadAndStudentProfile(
        {
          id: user?.id || pendingInlineUser?.id,
          userIdCode: pendingInlineUser?.userIdCode || user?.userIdCode,
          full_name: pendingInlineUser?.name || loginName.trim() || user?.name || '',
          email: cleanEmail,
          phone: pendingInlineUser?.phone || loginPhone.trim(),
          city: pendingInlineUser?.address || loginAddress.trim(),
          qualification: pendingInlineUser?.qualification || loginQualification.trim(),
          target_course: pendingInlineUser?.courseInterest || loginCourse.trim()
        },
        user
      );

      if (isInlineRecoveryOtp) {
        setPendingInlineUser(finalProfile);
        setInlineRecoveryResetToken(resetToken || '');
        setResetNewPassword('');
        setResetConfirmPassword('');
        setShowResetNewPassword(false);
        setShowResetConfirmPassword(false);
        setAuthError('');
        setAuthSuccessMsg('OTP verified! Please create and confirm your new password below.');
        setAuthSubMode('reset_password');
        return;
      }

      const synced = await studentService.syncStudentProfile(finalProfile, false);
      setProfileSavedToast(`Welcome to UniKhoj, ${(synced.profile || finalProfile).name}!`);
      setCurrentUser(synced.profile || finalProfile);
    } finally {
      inFlightAuthRef.current = false;
      setIsSendingOtp(false);
    }
  };

  const handleInlineResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccessMsg('');

    const pwCheck = validatePasswordStrength(resetNewPassword);
    if (!pwCheck.isValid) {
      setAuthError(
        pwCheck.errorMessage ||
          'New password must contain at least 8 characters, 1 uppercase (A-Z), 1 lowercase (a-z), and 1 digit (0-9).'
      );
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setAuthError('Passwords do not match. Please ensure both fields match.');
      return;
    }

    setIsSendingOtp(true);
    try {
      const cleanEmail = loginEmail.trim().toLowerCase();
      const res = await authService.updatePassword(
        resetNewPassword,
        cleanEmail,
        pendingInlineUser,
        inlineRecoveryResetToken || undefined
      );
      if (res.success) {
        const updatedUser = res.user || pendingInlineUser;
        setIsInlineRecoveryOtp(false);
        setInlineRecoveryResetToken('');
        setProfileSavedToast('Password reset successfully! You are now signed in.');
        if (updatedUser) {
          setCurrentUser(updatedUser);
        } else {
          setAuthSubMode('signin');
          setAuthSuccessMsg('Password updated successfully! Please sign in with your new password.');
        }
      } else {
        setAuthError(
          formatAuthErrorMessage(
            res.error || 'Failed to update password. Please try again.',
            'reset_password'
          )
        );
      }
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleResendInlineVerification = async () => {
    if (resendCooldown > 0 || isResendingEmail || inFlightAuthRef.current || !loginEmail.trim()) return;
    inFlightAuthRef.current = true;
    setAuthError('');
    setAuthSuccessMsg('');
    setIsResendingEmail(true);
    try {
      const res = await authService.resendConfirmationEmail(
        normalizeAuthEmail(loginEmail),
        loginName.trim() || pendingInlineUser?.name,
        isInlineRecoveryOtp ? 'recovery' : 'signup'
      );
      if (res.success) {
        setResendCooldown(60);
        setAuthSuccessMsg(res.message);
      } else {
        if (res.retryAfterSeconds) setResendCooldown(res.retryAfterSeconds);
        setAuthError(formatAuthErrorMessage(res.message, 'otp'));
      }
    } finally {
      inFlightAuthRef.current = false;
      setIsResendingEmail(false);
    }
  };

  const handleLogout = async () => {
    hydratedKeyRef.current = '';
    streakSyncedRef.current = '';
    await authService.signOut();
    clearUserSessionState();
    setLoginPassword('');
    setConfirmLoginPassword('');
    setAuthSubMode('signin');
    setIsInlineRecoveryOtp(false);
    setAuthError('');
    setAuthSuccessMsg('');
    setAccountSubView('overview');
    pushedSubViewRef.current = false;
  };

  const profileVerification = evaluateProfileVerification(currentUser);
  const uploadedAvatarUrl = resolveUploadedAvatarUrl(currentUser?.avatar);
  const avatarMonogram = getAvatarMonogram(currentUser?.name);
  const currentStreak = Math.max(1, Math.floor(Number(currentUser?.current_streak) || 1));

  return (
    <div
      data-testid="account-portal-page"
      className="relative min-h-[calc(100dvh-56px)] bg-transparent pt-3 sm:pt-5 pb-24 sm:pb-12 px-3 sm:px-5 overflow-hidden"
    >
      {/* Ambient Light Orbs reserved strictly for logged-out glass auth portal */}
      {!currentUser && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -top-6 left-[8%] w-64 h-64 rounded-full bg-teal-300/24 blur-3xl" />
          <div className="absolute top-12 right-[6%] w-72 h-72 rounded-full bg-sky-300/26 blur-3xl" />
          <div className="absolute top-56 left-[20%] w-72 h-64 rounded-full bg-indigo-300/20 blur-3xl" />
        </div>
      )}

      <div
        className={`relative z-10 mx-auto space-y-3 ${
          currentUser && accountSubView === 'overview' ? 'max-w-4xl' : 'max-w-xl'
        }`}
      >
        {currentUser ? (
          <>
            {/* Instant Toast Notification */}
            {profileSavedToast && (
              <div
                data-testid="account-profile-toast"
                className="bg-slate-900 text-white text-xs font-medium px-3.5 py-2 rounded-lg shadow-sm flex items-center justify-between gap-2 animate-fadeIn"
              >
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{profileSavedToast}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setProfileSavedToast('')}
                  className="text-slate-400 hover:text-white text-xs font-semibold cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {/* ============================================================== */}
            {/* DEDICATED FULL-SCREEN EDIT PROFILE VIEW OR SUB-PAGE VIEW       */}
            {/* ============================================================== */}
            {accountSubView === 'edit' ? (
              <AccountEditProfileView
                currentUser={currentUser}
                isUploadingAvatar={isUploadingAvatar}
                isSavingProfile={isSavingProfile}
                onBack={handleBackToAccountOverview}
                onAvatarFileChange={handleAvatarFileChange}
                onRemoveAvatar={handleRemoveAvatar}
                onSaveProfile={handleSaveDedicatedProfile}
              />
            ) : accountSubView !== 'overview' ? (
              <AccountSubPageViews
                activeView={accountSubView}
                currentUser={currentUser}
                setCurrentUser={setCurrentUser}
                studentApplications={studentApplications}
                savedUniObjects={savedUniObjects}
                savedSchObjects={savedSchObjects}
                allUploadedDocs={allUploadedDocs}
                selectedDocType={selectedDocType}
                setSelectedDocType={setSelectedDocType}
                isUploadingDoc={isUploadingDoc}
                onVerificationDocUpload={handleVerificationDocUpload}
                onShowToast={(msg) => setProfileSavedToast(msg)}
                onBack={handleBackToAccountOverview}
                onOpenEditProfile={() => openAccountSubView('edit')}
                onOpenApplications={() => openAccountSubView('applications')}
                onOpenUniMatch={() => setActiveTab('unimatch')}
                onOpenExploreUniversities={() => setActiveTab('universities')}
                onOpenExploreScholarships={() => setActiveTab('scholarships')}
                onStartAdmissionInquiry={(uni) => startAdmissionInquiry(uni)}
                onOpenOnlineAdmissionTracker={() => openOnlineAdmissionTracker()}
                onSelectUniForModal={(uni) => setSelectedUniForModal(uni)}
                onSelectScholarshipForModal={(sch) => setSelectedScholarshipForModal(sch)}
                onToggleSaveUniversity={(uniId) => toggleSaveUniversity(uniId)}
                onToggleSaveScholarship={(schId) => toggleSaveScholarship(schId)}
              />
            ) : (
              <div className="space-y-3">
                {/* ============================================================== */}
                {/* 1. COMPACT PROFILE HEADER (AVATAR, NAME, DYNAMIC VERIFIED, STREAK, EDIT) */}
                {/* ============================================================== */}
                <header
                  data-testid="account-minimal-header"
                  className="bg-white border border-slate-200/90 rounded-xl px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  <div className="flex items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <input
                          ref={avatarFileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          data-testid="account-avatar-file-input"
                          onChange={handleAvatarFileChange}
                          className="hidden"
                        />
                        <button
                          type="button"
                          data-testid="account-avatar-initials"
                          onClick={() => avatarFileInputRef.current?.click()}
                          disabled={isUploadingAvatar}
                          title={uploadedAvatarUrl ? 'Change profile photo' : 'Upload optional profile photo'}
                          aria-label={uploadedAvatarUrl ? 'Change profile photo' : 'Upload optional profile photo'}
                          className="w-11 h-11 rounded-full bg-slate-900 text-white flex items-center justify-center text-base font-semibold relative overflow-hidden group cursor-pointer border border-slate-200 transition-colors hover:bg-slate-800"
                        >
                          {uploadedAvatarUrl ? (
                            <img
                              src={uploadedAvatarUrl}
                              alt={currentUser.name}
                              data-testid="account-avatar-img"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span>{avatarMonogram}</span>
                          )}
                          <div className="absolute inset-0 bg-slate-900/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            {isUploadingAvatar ? (
                              <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
                            ) : (
                              <Camera className="w-3.5 h-3.5 text-white" />
                            )}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => avatarFileInputRef.current?.click()}
                          disabled={isUploadingAvatar}
                          aria-label="Edit photo"
                          className="absolute -bottom-0.5 -right-0.5 w-4.5 h-4.5 rounded-full bg-white border border-slate-200 text-slate-600 hover:text-slate-900 shadow-2xs flex items-center justify-center cursor-pointer"
                        >
                          <Camera className="w-2.5 h-2.5" />
                        </button>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h1
                            data-testid="account-student-name"
                            className="text-[15px] sm:text-base font-semibold text-slate-900 tracking-tight truncate leading-tight"
                          >
                            {currentUser.name}
                          </h1>
                          {profileVerification.isVerified && (
                            <span
                              data-testid="account-verification-badge"
                              data-status="verified"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/80 leading-none shrink-0"
                            >
                              <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span>Verified</span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-0.5 tabular-nums">
                          {currentUser.email}
                          {currentUser.userIdCode ? ` · ${currentUser.userIdCode}` : ''}
                        </p>

                        {/* Compact Clickable Streak Pill (navigates cleanly to dedicated Streak page) */}
                        <div className="mt-1.5">
                          <button
                            type="button"
                            data-testid="account-streak-pill-btn"
                            onClick={() => openAccountSubView('streak')}
                            className="inline-flex items-center gap-1.5 h-6 px-2 rounded-md border border-slate-200/90 bg-slate-50/90 hover:bg-slate-100 text-slate-700 text-[11px] font-medium transition-colors cursor-pointer tabular-nums"
                          >
                            <Flame className="w-3 h-3 text-amber-500 shrink-0" />
                            <span>
                              {currentStreak} Day Streak
                            </span>
                            <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid="account-edit-profile-btn"
                      onClick={() => openAccountSubView('edit')}
                      className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                      <span>Edit Profile</span>
                    </button>
                  </div>
                </header>

                {/* ============================================================== */}
                {/* 2. TOP 4 QUICK-ACTION OPTIONS                                  */}
                {/* ============================================================== */}
                <section aria-label="Account Quick Actions" className="space-y-2.5">
                  <div
                    data-testid="dashboard-stat-grid"
                    className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                  >
                    <button
                      type="button"
                      data-testid="account-row-my-applications"
                      onClick={() => openAccountSubView('applications')}
                      className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer group shadow-[0_1px_2px_rgba(15,23,42,0.02)]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 truncate">
                          <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">Applications</span>
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </div>
                      <p
                        data-testid="account-count-my-applications"
                        className="text-lg font-semibold text-slate-900 tabular-nums mt-1.5 leading-none"
                      >
                        {studentApplications.length}
                      </p>
                    </button>

                    <button
                      type="button"
                      data-testid="account-row-saved-unis"
                      onClick={() => openAccountSubView('bookmarks')}
                      className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer group shadow-[0_1px_2px_rgba(15,23,42,0.02)]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 truncate">
                          <Bookmark className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">Saved Universities</span>
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </div>
                      <p
                        data-testid="account-count-saved-unis"
                        className="text-lg font-semibold text-slate-900 tabular-nums mt-1.5 leading-none"
                      >
                        {savedUniObjects.length}
                      </p>
                    </button>

                    <button
                      type="button"
                      data-testid="account-row-saved-schols"
                      onClick={() => openAccountSubView('scholarships')}
                      className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer group shadow-[0_1px_2px_rgba(15,23,42,0.02)]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 truncate">
                          <Award className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">Scholarships</span>
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </div>
                      <p
                        data-testid="account-count-saved-schols"
                        className="text-lg font-semibold text-slate-900 tabular-nums mt-1.5 leading-none"
                      >
                        {savedSchObjects.length}
                      </p>
                    </button>

                    <button
                      type="button"
                      data-testid="account-row-documents"
                      onClick={() => openAccountSubView('documents')}
                      className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer group shadow-[0_1px_2px_rgba(15,23,42,0.02)]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 truncate">
                          <FolderCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">Documents</span>
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </div>
                      <p
                        data-testid="account-count-documents"
                        className="text-lg font-semibold text-slate-900 tabular-nums mt-1.5 leading-none"
                      >
                        {allUploadedDocs.length}
                      </p>
                    </button>
                  </div>

                  {/* ============================================================ */}
                  {/* 3. COLLAPSED "PROFILE" ENTRY ROW                             */}
                  {/* ============================================================ */}
                  <button
                    type="button"
                    data-testid="account-row-profile"
                    onClick={() => openAccountSubView('profile')}
                    className="w-full bg-white border border-slate-200/90 hover:border-slate-300 rounded-xl px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer group shadow-[0_1px_2px_rgba(15,23,42,0.02)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                        <User className="w-3.5 h-3.5" />
                      </div>
                      <div className="text-left min-w-0">
                        <span className="text-xs font-semibold text-slate-900 block leading-tight">
                          Profile
                        </span>
                        <span className="text-[11px] text-slate-500 block mt-0.5 truncate">
                          Personal &amp; academic details
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        data-testid="account-profile-completion-indicator"
                        className={`text-[11px] font-medium tabular-nums ${
                          profileVerification.isVerified ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {profileVerification.isVerified
                          ? '100% completed'
                          : `${profileVerification.completedCount}/${profileVerification.totalRequiredCount} completed`}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                    </div>
                  </button>

                  {/* ============================================================ */}
                  {/* 4. BOTTOM SETTINGS GROUP (PUSH ALERTS)                       */}
                  {/* ============================================================ */}
                  <div
                    data-testid="account-push-toggle-row"
                    className="bg-white border border-slate-200/90 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.02)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Bell className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="text-xs font-medium text-slate-800 truncate">
                        Push Alerts
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {pushPermissionState === 'denied'
                          ? 'Blocked'
                          : pushEnabled
                          ? 'Active'
                          : 'Off'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {pushEnabled && (
                        <button
                          type="button"
                          data-testid="account-push-test-btn"
                          onClick={handleSendTestPushAlert}
                          className="h-6 px-2 rounded-md text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                        >
                          Test
                        </button>
                      )}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={pushEnabled}
                        aria-label="Toggle Push Notifications"
                        data-testid="account-push-toggle-btn"
                        disabled={isTogglingPush}
                        onClick={handleTogglePushNotifications}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer disabled:opacity-60 shrink-0 ${
                          pushEnabled ? 'bg-slate-900' : 'bg-slate-200'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                            pushEnabled ? 'translate-x-4.5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* ============================================================ */}
                  {/* 5. PROMINENT FULL-WIDTH SIGN OUT AT VERY BOTTOM              */}
                  {/* ============================================================ */}
                  <div className="pt-1">
                    <button
                      type="button"
                      data-testid="account-signout-btn"
                      onClick={handleLogout}
                      className="w-full h-10 px-4 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100/80 text-rose-700 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </section>
              </div>
            )}
          </>
        ) : (
          /* ============================================================== */
          /* LOGGED-OUT VIEW: SIGN IN / CREATE ACCOUNT / 3-STEP FORGOT PWD  */
          /* ============================================================== */
          <div
            data-testid="account-auth-glass-card"
            className="glass-account-card rounded-2xl overflow-hidden relative"
          >
            {/* Delicate Diagonal Glossy Sheen Overlay */}
            <div className="glass-account-sheen" aria-hidden="true" />

            {/* Ultra-Compact Header Block */}
            <div className="relative z-10 px-3.5 sm:px-5 pt-2.5 sm:pt-3.5 pb-2 border-b border-white/55">
              <div className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-widest text-[#0D9488] leading-none mb-0.5">
                <ShieldCheck className="w-3 h-3 text-[#0D9488] shrink-0" />
                <span>
                  {authSubMode === 'forgot_email'
                    ? 'Step 1 of 3 • Password Recovery'
                    : authSubMode === 'verify_email' && isInlineRecoveryOtp
                    ? 'Step 2 of 3 • Verify Email OTP'
                    : authSubMode === 'reset_password'
                    ? 'Step 3 of 3 • Create New Password'
                    : 'Student Account Portal'}
                </span>
              </div>
              <h1 className="text-[14px] xs:text-[15px] sm:text-base font-extrabold text-slate-900 leading-tight tracking-tight truncate">
                {authSubMode === 'forgot_email'
                  ? 'Forgot Your Password?'
                  : authSubMode === 'verify_email' && isInlineRecoveryOtp
                  ? 'Verify Password Recovery OTP'
                  : authSubMode === 'reset_password'
                  ? 'Reset Your Password'
                  : 'Sign in to your UniKhoj Account'}
              </h1>
              <p className="text-[10.5px] sm:text-[11px] text-slate-600 leading-tight truncate mt-0.5">
                {authSubMode === 'forgot_email'
                  ? 'Enter your email address to receive a 6-digit recovery OTP.'
                  : authSubMode === 'verify_email' && isInlineRecoveryOtp
                  ? `Enter the 6-digit OTP sent to ${loginEmail || 'your email'}.`
                  : authSubMode === 'reset_password'
                  ? 'Create and confirm your new password below to sign in.'
                  : 'Saved universities, scholarship vault & live admission tracker.'}
              </p>
            </div>

            {/* Translucent Frosted Pill Tab Switcher */}
            {(authSubMode === 'signin' || authSubMode === 'signup') && (
              <div className="relative z-10 px-3.5 sm:px-5 pt-2 pb-0.5">
                <div
                  data-testid="account-auth-tabs"
                  className="glass-account-tab-bar p-1 rounded-xl flex items-center gap-1 text-[11px] sm:text-xs font-bold"
                >
                  <button
                    type="button"
                    data-testid="account-tab-signin"
                    onClick={() => {
                      setAuthSubMode('signin');
                      setAuthError('');
                      setAuthSuccessMsg('');
                    }}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-center transition-all cursor-pointer ${
                      authSubMode === 'signin'
                        ? 'glass-account-tab-active text-slate-900 font-extrabold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/35'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    data-testid="account-tab-signup"
                    onClick={() => {
                      setAuthSubMode('signup');
                      setAuthError('');
                      setAuthSuccessMsg('');
                    }}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-center transition-all cursor-pointer ${
                      authSubMode === 'signup'
                        ? 'glass-account-tab-active text-slate-900 font-extrabold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/35'
                    }`}
                  >
                    Create Student Profile
                  </button>
                </div>
              </div>
            )}

            <div className="relative z-10 px-3.5 sm:px-5 pt-2 pb-3.5 sm:pb-4 space-y-2">
              {authError && (
                <div
                  data-testid="account-auth-error"
                  className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 backdrop-blur-md border border-rose-400/40 text-rose-800 text-[11px] font-medium flex items-start gap-1.5"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" />
                  <span>
                    {authError}
                    {isDuplicateAuthError(authError) && (
                      <button
                        type="button"
                        data-testid="account-duplicate-signin-btn"
                        onClick={() => {
                          setLoginEmail(normalizeAuthEmail(loginEmail));
                          setLoginPassword('');
                          setAuthError('');
                          setAuthSuccessMsg('');
                          setAuthSubMode('signin');
                        }}
                        className="ml-1.5 font-extrabold text-[#0B2545] underline hover:text-[#0D9488] cursor-pointer"
                      >
                        Sign In
                      </button>
                    )}
                  </span>
                </div>
              )}

              {authSuccessMsg && (
                <div
                  data-testid="account-auth-success"
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 backdrop-blur-md border border-emerald-400/40 text-emerald-900 text-[11px] font-medium flex items-start gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 mt-0.5" />
                  <span>{authSuccessMsg}</span>
                </div>
              )}

              {authSubMode === 'verify_email' ? (
                <div className="space-y-2.5">
                  <div className="p-2.5 rounded-xl bg-white/55 backdrop-blur-md border border-white/80 text-xs text-slate-700 space-y-0.5">
                    <p className="font-bold text-slate-900 text-[11px]">
                      Enter 6-Digit Verification Code for {loginEmail}
                    </p>
                    <p className="text-[10.5px] text-slate-600">
                      {!isSupabaseConfigured() && (
                        <>
                          Sent from <span className="font-mono font-bold text-blue-800">{CUSTOM_SMTP_SENDER}</span>.{' '}
                        </>
                      )}
                      {isInlineRecoveryOtp
                        ? 'Enter all 6 digits below to verify your identity and reset your password.'
                        : 'Enter all 6 digits below to verify your email and activate your student session.'}
                    </p>
                  </div>

                  <form onSubmit={handleVerifyInlineOtp} className="space-y-2.5" noValidate>
                    <div>
                      <div
                        data-testid="inline-otp-boxes-container"
                        onPaste={handlePaste}
                        className="grid grid-cols-6 gap-1.5 max-w-xs mx-auto"
                      >
                        {otpDigits.map((digit, idx) => {
                          const isFilled = /^[0-9]$/.test(digit);
                          return (
                            <input
                              key={idx}
                              ref={(el) => {
                                otpInputRefs.current[idx] = el;
                              }}
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                              maxLength={6}
                              data-testid={`inline-otp-digit-${idx}`}
                              value={digit}
                              onFocus={(e) => e.currentTarget.select()}
                              onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                              onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                              onPaste={handlePaste}
                              aria-label={`Verification code digit ${idx + 1}`}
                              aria-invalid={otpRealtimeValidation.statusType === 'invalid_char'}
                              className={`glass-account-input w-full h-9 rounded-lg border text-center text-sm font-extrabold font-mono text-slate-900 transition-all ${
                                otpRealtimeValidation.statusType === 'invalid_char'
                                  ? '!border-rose-400 !bg-rose-50/60'
                                  : otpRealtimeValidation.isValid
                                  ? '!border-emerald-500 !bg-emerald-50/60'
                                  : isFilled
                                  ? '!border-teal-600 !bg-white/85'
                                  : ''
                              }`}
                            />
                          );
                        })}
                      </div>

                      <div
                        data-testid="inline-otp-realtime-validation"
                        role="status"
                        aria-live="polite"
                        className={`mt-1.5 flex items-center justify-center gap-1.5 text-[10.5px] font-semibold px-2.5 py-1 rounded-lg border transition-colors ${
                          otpRealtimeValidation.statusType === 'invalid_char'
                            ? 'bg-rose-50/80 border-rose-200 text-rose-700'
                            : otpRealtimeValidation.statusType === 'valid'
                            ? 'bg-emerald-50/80 border-emerald-200 text-emerald-700'
                            : otpRealtimeValidation.statusType === 'incomplete'
                            ? 'bg-blue-50/70 border-blue-200 text-blue-700'
                            : 'bg-white/50 border-white/75 text-slate-600'
                        }`}
                      >
                        {otpRealtimeValidation.statusType === 'invalid_char' ? (
                          <AlertCircle className="w-3 h-3 shrink-0 text-rose-600" />
                        ) : otpRealtimeValidation.statusType === 'valid' ? (
                          <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600" />
                        ) : (
                          <ShieldCheck className="w-3 h-3 shrink-0 text-blue-600" />
                        )}
                        <span>{otpRealtimeValidation.message}</span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      data-testid="inline-verify-otp-submit"
                      disabled={isSendingOtp || !otpRealtimeValidation.isValid}
                      className="w-full h-9 rounded-xl bg-[#0B2545] hover:bg-[#0B2545]/90 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isSendingOtp ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00A896]" />
                          <span>Verifying OTP...</span>
                        </>
                      ) : (
                        <>
                          <span>
                            {isInlineRecoveryOtp
                              ? 'Verify OTP & Reset Password'
                              : 'Verify 6-Digit Code & Sign In'}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#00A896]" />
                        </>
                      )}
                    </button>
                  </form>

                  <button
                    type="button"
                    disabled={resendCooldown > 0 || isResendingEmail}
                    onClick={handleResendInlineVerification}
                    className="w-full h-8 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:bg-white/50 disabled:text-slate-500 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <RefreshCw className={`w-3 h-3 ${isResendingEmail ? 'animate-spin' : ''}`} />
                    {isResendingEmail ? (
                      <span>Resending Code...</span>
                    ) : resendCooldown > 0 ? (
                      <span>Resend code in {resendCooldown}s</span>
                    ) : (
                      <span>Resend 6-Digit Code</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsInlineRecoveryOtp(false);
                      setAuthSubMode('signin');
                      setAuthError('');
                    }}
                    className="w-full text-center text-[11px] font-bold text-[#0B2545] hover:text-[#0D9488] cursor-pointer pt-0.5"
                  >
                    ← Back to Sign In
                  </button>
                </div>
              ) : authSubMode === 'reset_password' ? (
                <form
                  onSubmit={handleInlineResetPasswordSubmit}
                  data-testid="inline-reset-password-form"
                  noValidate
                  className="space-y-2.5"
                >
                  <div className="p-2 rounded-xl bg-white/55 border border-white/80 text-[11px] text-slate-800 flex items-center gap-2">
                    <KeyRound className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
                    <span>
                      Identity verified for <strong>{loginEmail}</strong>. Set your new password below.
                    </span>
                  </div>

                  <div>
                    <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 mb-0.5">
                      Create New Password *
                    </label>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showResetNewPassword ? 'text' : 'password'}
                        required
                        data-testid="inline-reset-new-password"
                        value={resetNewPassword}
                        onChange={(e) => setResetNewPassword(e.target.value)}
                        placeholder="Enter new password (min. 6 characters)"
                        className="glass-account-input w-full h-8 sm:h-8.5 py-1.5 pl-8 pr-8 rounded-xl text-xs"
                      />
                      <button
                        type="button"
                        data-testid="inline-toggle-new-password"
                        onClick={() => setShowResetNewPassword((prev) => !prev)}
                        aria-label={showResetNewPassword ? 'Hide new password' : 'Show new password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 cursor-pointer"
                      >
                        {showResetNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 mb-0.5">
                      Confirm New Password *
                    </label>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showResetConfirmPassword ? 'text' : 'password'}
                        required
                        data-testid="inline-reset-confirm-password"
                        value={resetConfirmPassword}
                        onChange={(e) => setResetConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="glass-account-input w-full h-8 sm:h-8.5 py-1.5 pl-8 pr-8 rounded-xl text-xs"
                      />
                      <button
                        type="button"
                        data-testid="inline-toggle-confirm-password"
                        onClick={() => setShowResetConfirmPassword((prev) => !prev)}
                        aria-label={showResetConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 cursor-pointer"
                      >
                        {showResetConfirmPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {resetConfirmPassword.length > 0 && (
                    <div
                      className={`flex items-center gap-1.5 text-[10.5px] font-semibold px-2.5 py-1 rounded-lg border ${
                        resetNewPassword === resetConfirmPassword
                          ? 'bg-emerald-50/80 border-emerald-200 text-emerald-700'
                          : 'bg-rose-50/80 border-rose-200 text-rose-700'
                      }`}
                    >
                      {resetNewPassword === resetConfirmPassword ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600" />
                          <span>Passwords match</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3 h-3 shrink-0 text-rose-600" />
                          <span>Passwords do not match yet</span>
                        </>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    data-testid="inline-reset-password-submit"
                    disabled={isSendingOtp}
                    className="w-full h-9 rounded-xl bg-[#0B2545] hover:bg-[#0B2545]/90 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isSendingOtp ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00A896]" />
                        <span>Updating Password...</span>
                      </>
                    ) : (
                      <>
                        <span>Update Password &amp; Sign In</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#00A896]" />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleInlineEmailAuth} noValidate className="space-y-2">
                  {authSubMode === 'signup' && (
                    <>
                      {/* Full Name */}
                      <div>
                        <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 mb-0.5">
                          Full Name *
                        </label>
                        <div className="relative">
                          <User className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                          <input
                            type="text"
                            required
                            data-testid="inline-signup-name"
                            value={loginName}
                            onChange={(e) => setLoginName(e.target.value)}
                            placeholder="Aayush Adhikari"
                            className="glass-account-input w-full h-8 sm:h-8.5 py-1.5 pl-8 pr-2.5 rounded-xl text-xs"
                          />
                        </div>
                      </div>

                      {/* Paired Compact Row: WhatsApp / Phone + City in Nepal */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                            WhatsApp / Phone
                          </label>
                          <div className="relative">
                            <Phone className="w-3 h-3 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                            <input
                              type="tel"
                              inputMode="tel"
                              data-testid="inline-signup-phone"
                              maxLength={getNepalPhoneMaxLength(loginPhone)}
                              value={loginPhone}
                              onChange={(e) => setLoginPhone(sanitizeNepalPhoneInput(e.target.value))}
                              placeholder="98XXXXXXXX or +97798XXXXXXXX"
                              className="glass-account-input w-full h-8 sm:h-8.5 py-1.5 pl-7 pr-2 rounded-xl text-xs"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                            City in Nepal *
                          </label>
                          <div className="relative">
                            <MapPin className="w-3 h-3 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                            <input
                              type="text"
                              required
                              data-testid="inline-signup-city"
                              value={loginAddress}
                              onChange={(e) => setLoginAddress(e.target.value)}
                              placeholder="e.g., Kathmandu"
                              className="glass-account-input w-full h-8 sm:h-8.5 py-1.5 pl-7 pr-2 rounded-xl text-xs"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Paired Compact Row: Qualification + Target Course */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                            Qualification *
                          </label>
                          <div className="relative">
                            <GraduationCap className="w-3 h-3 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                            <select
                              required
                              data-testid="inline-signup-qualification"
                              value={loginQualification}
                              onChange={(e) => setLoginQualification(e.target.value)}
                              className={`glass-account-input w-full h-8 sm:h-8.5 py-1 pl-7 pr-1.5 rounded-xl text-[11px] sm:text-xs truncate cursor-pointer ${
                                !loginQualification ? '!text-slate-500' : ''
                              }`}
                            >
                              <option value="" disabled>
                                Select qualification...
                              </option>
                              {QUALIFICATION_OPTIONS.map((q) => (
                                <option key={q} value={q} className="text-slate-900">
                                  {q}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                            Target Course *
                          </label>
                          <select
                            required
                            data-testid="inline-signup-course"
                            value={loginCourse}
                            onChange={(e) => setLoginCourse(e.target.value)}
                            className={`glass-account-input w-full h-8 sm:h-8.5 py-1 px-2 rounded-xl text-[11px] sm:text-xs truncate cursor-pointer ${
                              !loginCourse ? '!text-slate-500' : ''
                            }`}
                          >
                            <option value="" disabled>
                              Select target course...
                            </option>
                            {COURSE_INTEREST_OPTIONS.map((c) => (
                              <option key={c} value={c} className="text-slate-900">
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Email Address */}
                  <div>
                    <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 mb-0.5">
                      Email Address *
                    </label>
                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                      <input
                        type="email"
                        required
                        data-testid="inline-auth-email"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="student@gmail.com"
                        className="glass-account-input w-full h-8 sm:h-8.5 py-1.5 pl-8 pr-2.5 rounded-xl text-xs"
                      />
                    </div>
                  </div>

                  {/* Password + 2x2 Micro-Grid Checklist */}
                  {authSubMode !== 'forgot_email' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700">
                          Password *
                        </label>
                        {authSubMode === 'signin' && (
                          <button
                            type="button"
                            data-testid="account-forgot-password-btn"
                            onClick={() => {
                              setAuthSubMode('forgot_email');
                              setAuthError('');
                              setAuthSuccessMsg('');
                            }}
                            className="text-[10.5px] sm:text-[11px] font-semibold text-[#0B2545] hover:text-[#0D9488] hover:underline cursor-pointer"
                          >
                            Forgot Password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Lock className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                        <input
                          type={showLoginPassword ? 'text' : 'password'}
                          required
                          data-testid="inline-auth-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder={
                            authSubMode === 'signup'
                              ? '8+ chars with A-Z, a-z, and 0-9'
                              : 'Enter your password'
                          }
                          className="glass-account-input w-full h-8 sm:h-8.5 py-1.5 pl-8 pr-8 rounded-xl text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPassword((prev) => !prev)}
                          aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          {showLoginPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      {authSubMode === 'signup' && (
                        <>
                          <div>
                            <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 mb-0.5">
                              Confirm Password *
                            </label>
                            <div className="relative">
                              <Lock className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                              <input
                                type={showConfirmLoginPassword ? 'text' : 'password'}
                                required
                                data-testid="inline-signup-confirm-password"
                                value={confirmLoginPassword}
                                onChange={(e) => setConfirmLoginPassword(e.target.value)}
                                placeholder="Re-enter your password"
                                className="glass-account-input w-full h-8 sm:h-8.5 py-1.5 pl-8 pr-8 rounded-xl text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => setShowConfirmLoginPassword((prev) => !prev)}
                                aria-label={showConfirmLoginPassword ? 'Hide confirm password' : 'Show confirm password'}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 text-slate-500 hover:text-slate-800 cursor-pointer"
                              >
                                {showConfirmLoginPassword ? (
                                  <EyeOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                            {confirmLoginPassword.length > 0 && (
                              <div
                                data-testid="inline-signup-password-match"
                                className={`mt-1 flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-lg border ${
                                  loginPassword === confirmLoginPassword
                                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-700'
                                    : 'bg-rose-50/80 border-rose-200 text-rose-700'
                                }`}
                              >
                                {loginPassword === confirmLoginPassword ? (
                                  <>
                                    <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600" />
                                    <span>Passwords match</span>
                                  </>
                                ) : (
                                  <>
                                    <AlertCircle className="w-3 h-3 shrink-0 text-rose-600" />
                                    <span>Passwords do not match yet</span>
                                  </>
                                )}
                              </div>
                            )}
                          </div>

                          <div
                            data-testid="inline-password-checklist"
                            className="glass-account-checklist grid grid-cols-2 gap-x-2 gap-y-1 px-2.5 py-1.5 rounded-xl text-[10px]"
                          >
                            {[
                              { key: 'minLength', label: '8+ characters', met: loginPasswordValidation.minLength },
                              { key: 'hasUppercase', label: '1 uppercase (A-Z)', met: loginPasswordValidation.hasUppercase },
                              { key: 'hasLowercase', label: '1 lowercase (a-z)', met: loginPasswordValidation.hasLowercase },
                              { key: 'hasDigit', label: '1 number (0-9)', met: loginPasswordValidation.hasDigit }
                            ].map((rule) => (
                              <div
                                key={rule.key}
                                className={`flex items-center gap-1 font-semibold leading-tight ${
                                  rule.met ? 'text-[#0D9488]' : 'text-slate-600'
                                }`}
                              >
                                <CheckCircle2
                                  className={`w-3 h-3 shrink-0 ${
                                    rule.met ? 'text-[#0D9488]' : 'text-slate-400'
                                  }`}
                                />
                                <span className="truncate">{rule.label}</span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {authSubMode === 'forgot_email' && (
                    <div className="flex items-center justify-between text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthSubMode('signin');
                          setAuthError('');
                          setAuthSuccessMsg('');
                        }}
                        className="font-semibold text-[#0B2545] hover:text-[#0D9488] hover:underline cursor-pointer"
                      >
                        ← Back to Sign In
                      </button>
                    </div>
                  )}

                  <button
                    type="submit"
                    data-testid={
                      authSubMode === 'forgot_email' ? 'account-forgot-send-otp-btn' : 'inline-auth-submit'
                    }
                    disabled={isSendingOtp}
                    className="w-full h-9 rounded-xl bg-[#0B2545] hover:bg-[#0B2545]/92 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-[0_8px_20px_rgba(11,37,69,0.18)] cursor-pointer disabled:opacity-50 transition-all"
                  >
                    {isSendingOtp ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00A896]" />
                        <span>
                          {authSubMode === 'forgot_email'
                            ? 'Sending OTP...'
                            : authSubMode === 'signup'
                            ? 'Creating Account...'
                            : 'Signing In...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <span>
                          {authSubMode === 'forgot_email'
                            ? 'Send OTP'
                            : authSubMode === 'signup'
                            ? 'Create Student Profile'
                            : 'Sign In'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#00A896]" />
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
