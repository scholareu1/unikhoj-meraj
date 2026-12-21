import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ShieldCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  KeyRound,
  User,
  MapPin,
  GraduationCap,
  BookOpen,
  Loader2,
  Phone
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import { authService, studentService } from '../services/supabaseService.ts';
import { supabase, isSupabaseConfigured, CUSTOM_SMTP_SENDER } from '../services/supabaseClient.ts';
import { UserAccount } from '../types/index.ts';
import { isStudentProfileComplete, normalizeStudentProfile } from '../utils/careerAdviceFlow.ts';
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
  AUTH_ERROR_MESSAGES,
  formatAuthErrorMessage,
  isDuplicateAuthError,
  normalizeAuthEmail
} from '../utils/errorSanitizer.ts';
import {
  sanitizeNepalPhoneInput,
  getNepalPhoneMaxLength,
  validateNepalPhone
} from '../utils/phoneValidation.ts';

// Verified Custom Domain Sender Configuration (DMARC/SPF/DKIM Aligned)
const VERIFIED_SMTP_SENDER = CUSTOM_SMTP_SENDER;
const SENDER_DISPLAY_NAME = 'UniKhoj';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  careerAdviceMode?: boolean;
  skipDashboardRedirect?: boolean;
  onSuccess?: (user: UserAccount) => void | Promise<void>;
}

type EmailAction = 'signin' | 'signup' | 'forgot_password';
type ModalStep = 'auth' | 'verify_email' | 'complete_profile' | 'update_password';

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

function formatSupabaseAuthError(
  rawMessage: string,
  mode: 'signin' | 'signup' | 'forgot_password' | 'otp' | 'reset_password'
): string {
  return formatAuthErrorMessage(rawMessage, mode, {
    senderDisplayName: SENDER_DISPLAY_NAME,
    verifiedSmtpSender: VERIFIED_SMTP_SENDER
  });
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  careerAdviceMode = false,
  skipDashboardRedirect = false,
  onSuccess
}) => {
  const {
    currentUser,
    setCurrentUser,
    setActiveTab,
    isPasswordRecoveryMode,
    setIsPasswordRecoveryMode
  } = useUniKhoj();

  const [step, setStep] = useState<ModalStep>('auth');
  const [emailAction, setEmailAction] = useState<EmailAction>(careerAdviceMode ? 'signup' : 'signin');

  // Pending user awaiting 6-digit OTP verification or profile completion
  const [pendingUser, setPendingUser] = useState<UserAccount | null>(null);

  // Standardized Auth & Registration fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [verificationEmail, setVerificationEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [isRecoveryOtpFlow, setIsRecoveryOtpFlow] = useState(false);
  const [recoveryResetToken, setRecoveryResetToken] = useState('');

  // Essential Student Profile Fields: City, Qualification, Target Course
  const [city, setCity] = useState('');
  const [qualification, setQualification] = useState('');
  const [targetCourse, setTargetCourse] = useState('');

  // 6-Digit Email OTP Boxes State & Refs
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpRejectedNonDigit, setOtpRejectedNonDigit] = useState(false);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResendingEmail, setIsResendingEmail] = useState(false);
  const [toastBanner, setToastBanner] = useState<string>('');

  // Status & Feedback
  const [isLoading, setIsLoading] = useState(false);
  const inFlightAuthRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  // Real-time password & OTP validation state
  const passwordValidation = validatePasswordStrength(password);
  const newPasswordValidation = validatePasswordStrength(newPassword);
  const otpRealtimeValidation = validateOtpDigitsRealtime(otpDigits, otpRejectedNonDigit);
  const joinedOtpCode = otpRealtimeValidation.joinedCode;

  // Strict 60-second countdown timer for Resend Code
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  // Auto-clear toast banner after 5s
  useEffect(() => {
    if (!toastBanner) return;
    const id = setTimeout(() => setToastBanner(''), 5000);
    return () => clearTimeout(id);
  }, [toastBanner]);

  // Focus first OTP digit input when entering verify_email step
  useEffect(() => {
    if (step === 'verify_email') {
      const id = setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 60);
      return () => clearTimeout(id);
    }
  }, [step]);

  const wasOpenRef = useRef(false);
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;

    if (isOpen) {
      document.body.style.overflow = 'hidden';

      if (isPasswordRecoveryMode) {
        setStep('update_password');
        return;
      }

      if (!justOpened) {
        // Avoid wiping active inputs/OTP/profile steps when auth state syncs in the background
        return;
      }

      setErrorMessage('');
      setInfoMessage('');
      setOtpDigits(['', '', '', '', '', '']);
      setPassword('');
      setConfirmPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setIsRecoveryOtpFlow(false);
      setRecoveryResetToken('');

      if (currentUser && !isStudentProfileComplete(currentUser)) {
        setPendingUser(currentUser);
        setFullName(currentUser.name || '');
        setPhone(currentUser.phone || '');
        setEmail(currentUser.email || '');
        setVerificationEmail(currentUser.email || '');
        setCity(currentUser.address || currentUser.cityInNepal || '');
        setQualification(currentUser.qualification || currentUser.currentEducation || '');
        setTargetCourse(currentUser.courseInterest || currentUser.savedMatchProfile?.preferredDegree || '');
        setStep('complete_profile');
      } else {
        setFullName('');
        setPhone('');
        setEmail('');
        setCity('');
        setQualification('');
        setTargetCourse('');
        setVerificationEmail('');
        setStep('auth');
        setEmailAction(careerAdviceMode ? 'signup' : 'signin');
      }
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen, careerAdviceMode, currentUser, isPasswordRecoveryMode]);

  if (!isOpen || typeof document === 'undefined') return null;

  const activeTargetEmail = (verificationEmail || email).trim().toLowerCase();

  const finalizeAuthenticatedUser = async (user: UserAccount, redirectToDashboard = true) => {
    if (isStudentProfileComplete(user)) {
      const synced = await studentService.syncStudentProfile(user, true);
      const finalUser = synced.profile || user;
      setCurrentUser(finalUser);
      if (onSuccess) await onSuccess(finalUser);
      if (redirectToDashboard && !careerAdviceMode && !skipDashboardRedirect) {
        setActiveTab('dashboard');
      }
      onClose();
      return;
    }

    setPendingUser(user);
    setFullName(user.name && !user.name.startsWith('Student (') ? user.name : fullName || '');
    setPhone(user.phone || phone || '');
    setEmail(user.email || activeTargetEmail || '');
    setCity(user.address || user.cityInNepal || city || '');
    setQualification(user.qualification || user.currentEducation || qualification || '');
    setTargetCourse(user.courseInterest || user.savedMatchProfile?.preferredDegree || targetCourse || '');
    setStep('complete_profile');
  };

  // Handle individual OTP box change, backspace navigation, digit-only enforcement, and clipboard paste
  const handleOtpDigitChange = (index: number, rawVal: string) => {
    setErrorMessage('');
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

    // Block non-digit printable characters in real time
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (!/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        setOtpRejectedNonDigit(true);
        return;
      }
      // If user re-types the exact same digit already in this slot, still advance focus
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
      setErrorMessage('');
      const filledCount = parsed.filter(Boolean).length;
      const targetIndex = filledCount < 6 ? filledCount : 5;
      otpInputRefs.current[Math.min(5, Math.max(0, targetIndex))]?.focus();
    } else if (hasNonDigits) {
      setOtpRejectedNonDigit(true);
    }
  };

  // Handle Email/Password Sign In, Sign Up (2-Step with 6-Digit Email OTP), and Forgot Password
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightAuthRef.current || isLoading) return;
    setErrorMessage('');
    setInfoMessage('');

    const trimmedEmail = normalizeAuthEmail(email);
    if (!trimmedEmail || !isValidEmailFormat(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address (e.g., student@gmail.com).');
      return;
    }

    setEmail(trimmedEmail);
    setVerificationEmail(trimmedEmail);

    // Branch A: Forgot Password Step 1 -> Send 6-Digit Verification OTP to Email
    if (emailAction === 'forgot_password') {
      inFlightAuthRef.current = true;
      setIsLoading(true);
      try {
        const otpRes = await authService.resetPasswordForEmail(trimmedEmail);
        if (otpRes.success) {
          setIsRecoveryOtpFlow(true);
          setRecoveryResetToken('');
          setOtpDigits(['', '', '', '', '', '']);
          setResendCooldown(otpRes.retryAfterSeconds || 60);
          setInfoMessage(
            isSupabaseConfigured()
              ? otpRes.message ||
                  `Password reset email sent to ${trimmedEmail}. Check your inbox for the reset link or 6-digit recovery code.`
              : `We sent a 6-digit password recovery OTP to ${trimmedEmail}. Enter it below to verify your identity.`
          );
          setToastBanner(
            isSupabaseConfigured()
              ? `Password reset email sent to ${trimmedEmail}`
              : `Recovery OTP sent to ${trimmedEmail}`
          );
          setStep('verify_email');
        } else {
          if (otpRes.retryAfterSeconds) setResendCooldown(otpRes.retryAfterSeconds);
          setErrorMessage(formatSupabaseAuthError(otpRes.message, 'forgot_password'));
        }
      } finally {
        inFlightAuthRef.current = false;
        setIsLoading(false);
      }
      return;
    }

    // Branch B: Strict 2-Step Student Account Registration (Step 1: Validate ALL fields + Password + Confirm Password)
    if (emailAction === 'signup') {
      const signUpValidation = validateSignUpFormFields({
        fullName,
        email: trimmedEmail,
        city,
        qualification,
        targetCourse,
        password,
        confirmPassword
      });
      if (!signUpValidation.isValid) {
        setErrorMessage(signUpValidation.errorMessage || 'Please complete all required registration fields.');
        return;
      }
      const rawPhone = phone.trim() && phone.trim() !== '+977' ? phone.trim() : '';
      if (rawPhone) {
        const phoneCheck = validateNepalPhone(rawPhone);
        if (!phoneCheck.valid) {
          setErrorMessage(phoneCheck.error!);
          return;
        }
      }

      inFlightAuthRef.current = true;
      setIsLoading(true);
      try {
        const cleanPhone = rawPhone ? validateNepalPhone(rawPhone).normalized : '';

        if (isSupabaseConfigured()) {
          const signUpRes = await authService.signUpWithEmail(
            trimmedEmail,
            password,
            fullName.trim(),
            cleanPhone,
            {
              address: city.trim(),
              qualification: qualification.trim(),
              courseInterest: targetCourse.trim(),
              role: 'student'
            }
          );

          if (signUpRes.errorCode === 'email_exists' || isDuplicateAuthError(signUpRes.error)) {
            setErrorMessage(AUTH_ERROR_MESSAGES.EMAIL_EXISTS);
            return;
          }

          if (signUpRes.errorCode === 'rate_limited') {
            setResendCooldown(signUpRes.retryAfterSeconds || 60);
            if (signUpRes.requiresEmailConfirmation) {
              setIsRecoveryOtpFlow(false);
              setRecoveryResetToken('');
              setOtpDigits(['', '', '', '', '', '']);
              setStep('verify_email');
            }
            setErrorMessage(formatSupabaseAuthError(signUpRes.error || AUTH_ERROR_MESSAGES.RATE_LIMITED_OTP, 'signup'));
            return;
          }

          if (signUpRes.error) {
            setErrorMessage(formatSupabaseAuthError(signUpRes.error, 'signup'));
            return;
          }

          if (signUpRes.user && signUpRes.session) {
            await finalizeAuthenticatedUser(signUpRes.user, true);
            return;
          }

          const studentProfile = mergeLeadAndStudentProfile(
            {
              full_name: fullName.trim(),
              email: trimmedEmail,
              phone: cleanPhone,
              city: city.trim(),
              qualification: qualification.trim(),
              target_course: targetCourse.trim(),
              source: careerAdviceMode ? 'Free Expert Career Advice' : 'Student Registration'
            },
            null
          );

          setPendingUser(studentProfile);
          setIsRecoveryOtpFlow(false);
          setRecoveryResetToken('');
          setOtpDigits(['', '', '', '', '', '']);
          setResendCooldown(60);
          setInfoMessage(
            `We sent a confirmation email to ${trimmedEmail}. Please verify your email or enter your 6-digit code below.`
          );
          setToastBanner(`Confirmation sent to ${trimmedEmail}`);
          setStep('verify_email');
          return;
        }

        const otpDispatch = await authService.sendEmailOtpCode({
          email: trimmedEmail,
          fullName: fullName.trim(),
          phone: cleanPhone,
          city: city.trim(),
          qualification: qualification.trim(),
          targetCourse: targetCourse.trim(),
          password,
          purpose: 'signup'
        });

        if (!otpDispatch.success) {
          if (otpDispatch.errorCode === 'email_exists' || isDuplicateAuthError(otpDispatch.error)) {
            setErrorMessage(AUTH_ERROR_MESSAGES.EMAIL_EXISTS);
          } else {
            setErrorMessage(formatSupabaseAuthError(otpDispatch.message, 'signup'));
          }
          return;
        }

        const studentProfile = mergeLeadAndStudentProfile(
          {
            full_name: fullName.trim(),
            email: trimmedEmail,
            phone: cleanPhone,
            city: city.trim(),
            qualification: qualification.trim(),
            target_course: targetCourse.trim(),
            source: careerAdviceMode ? 'Free Expert Career Advice' : 'Student Registration'
          },
          null
        );

        // Hold unverified profile in ephemeral React state ONLY until OTP verification succeeds
        setPendingUser(studentProfile);
        setIsRecoveryOtpFlow(false);
        setRecoveryResetToken('');
        setOtpDigits(['', '', '', '', '', '']);
        setResendCooldown(otpDispatch.retryAfterSeconds || 60);
        setInfoMessage(
          `We sent a 6-digit verification code to ${trimmedEmail} via ${SENDER_DISPLAY_NAME} (${VERIFIED_SMTP_SENDER}). Enter it below to activate your student account.`
        );
        setToastBanner(`6-digit verification code dispatched to ${trimmedEmail}`);
        setStep('verify_email');
      } catch (err: any) {
        setErrorMessage(formatSupabaseAuthError(err?.message || '', 'signup'));
      } finally {
        inFlightAuthRef.current = false;
        setIsLoading(false);
      }
      return;
    }

    // Branch C: Student Sign In (verified accounts only)
    if (!password) {
      setErrorMessage('Please enter your account password.');
      return;
    }

    inFlightAuthRef.current = true;
    setIsLoading(true);
    try {
      const { user, requiresEmailConfirmation, errorCode, retryAfterSeconds, error } =
        await authService.signInWithEmail(trimmedEmail, password);
      if (error) {
        if (errorCode === 'rate_limited') {
          setResendCooldown(retryAfterSeconds || 60);
        }
        const formattedErr = formatSupabaseAuthError(error, 'signin');
        const isUnconfirmed =
          requiresEmailConfirmation ||
          errorCode === 'email_not_confirmed' ||
          error.toLowerCase().includes('email not confirmed') ||
          error.toLowerCase().includes('verify your email');
        if (isUnconfirmed) {
          setIsRecoveryOtpFlow(false);
          setRecoveryResetToken('');
          setOtpDigits(['', '', '', '', '', '']);
          setStep('verify_email');

          // Respect active 60s cooldown so repeated Sign In clicks never trigger duplicate SendGrid emails
          if (resendCooldown > 0) {
            setInfoMessage(
              `Your email isn't verified yet. Enter the 6-digit code sent to ${trimmedEmail}, or resend in ${resendCooldown}s.`
            );
            setErrorMessage('');
            return;
          }

          const resendRes = await authService.resendConfirmationEmail(
            trimmedEmail,
            fullName.trim() || undefined,
            'signup'
          );
          setResendCooldown(resendRes.retryAfterSeconds || 60);
          if (resendRes.success) {
            setInfoMessage(
              `Your email isn't verified yet. We sent a fresh 6-digit verification code to ${trimmedEmail}.`
            );
            setErrorMessage('');
          } else {
            setErrorMessage(
              formatSupabaseAuthError(resendRes.message || formattedErr, 'signup')
            );
          }
          return;
        }
        setErrorMessage(formattedErr);
        return;
      }

      if (user) {
        await finalizeAuthenticatedUser(user, true);
      } else {
        setErrorMessage(AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS);
      }
    } catch (err: any) {
      setErrorMessage(formatSupabaseAuthError(err?.message || '', 'signin'));
    } finally {
      inFlightAuthRef.current = false;
      setIsLoading(false);
    }
  };

  // Resend 6-Digit Verification Code with 60-Second Cooldown Timer
  const handleResendConfirmationEmail = async () => {
    if (resendCooldown > 0 || isResendingEmail || inFlightAuthRef.current || !activeTargetEmail) return;
    inFlightAuthRef.current = true;
    setErrorMessage('');
    setInfoMessage('');
    setIsResendingEmail(true);
    try {
      const res = await authService.resendConfirmationEmail(
        activeTargetEmail,
        fullName.trim() || pendingUser?.name,
        isRecoveryOtpFlow ? 'recovery' : 'signup'
      );
      if (res.success) {
        setResendCooldown(60);
        setInfoMessage(`A new 6-digit verification code has been sent to ${activeTargetEmail}.`);
        setToastBanner(`Verification code resent to ${activeTargetEmail}`);
      } else {
        if (res.retryAfterSeconds) setResendCooldown(res.retryAfterSeconds);
        setErrorMessage(formatSupabaseAuthError(res.message, 'signup'));
      }
    } finally {
      inFlightAuthRef.current = false;
      setIsResendingEmail(false);
    }
  };

  // Step 2: Verify 6-Digit Email OTP strictly server-side
  const handleVerifySignupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightAuthRef.current || isLoading) return;
    const cleanOtp = joinedOtpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrorMessage('Please enter all 6 digits of the verification code sent to your email.');
      return;
    }

    inFlightAuthRef.current = true;
    setErrorMessage('');
    setIsLoading(true);
    try {
      const { user: otpVerifiedUser, resetToken, error: otpVerifyError } = await authService.verifyEmailOtp(
        activeTargetEmail,
        cleanOtp,
        isRecoveryOtpFlow ? 'recovery' : 'signup'
      );

      if (otpVerifyError || !otpVerifiedUser) {
        setErrorMessage(
          formatSupabaseAuthError(
            otpVerifyError || AUTH_ERROR_MESSAGES.OTP_INVALID,
            'otp'
          )
        );
        return;
      }

      const verifiedUser = mergeLeadAndStudentProfile(
        {
          id: otpVerifiedUser.id || pendingUser?.id,
          userIdCode: pendingUser?.userIdCode || otpVerifiedUser.userIdCode,
          full_name: pendingUser?.name || otpVerifiedUser.name || fullName.trim() || '',
          email: activeTargetEmail,
          phone: pendingUser?.phone || otpVerifiedUser.phone || phone.trim(),
          city: pendingUser?.address || pendingUser?.cityInNepal || otpVerifiedUser.address || city.trim(),
          qualification: pendingUser?.qualification || otpVerifiedUser.qualification || qualification.trim(),
          target_course: pendingUser?.courseInterest || otpVerifiedUser.courseInterest || targetCourse.trim()
        },
        pendingUser || otpVerifiedUser
      );

      if (isRecoveryOtpFlow) {
        setPendingUser(verifiedUser);
        setRecoveryResetToken(resetToken || '');
        setNewPassword('');
        setConfirmNewPassword('');
        setShowNewPassword(false);
        setShowConfirmNewPassword(false);
        setInfoMessage('OTP verified! Please create and confirm your new password below.');
        setToastBanner('Identity verified! Set your new password.');
        setStep('update_password');
        return;
      }

      await finalizeAuthenticatedUser(verifiedUser, true);
    } catch (err: any) {
      setErrorMessage(
        formatSupabaseAuthError(
          err?.message || 'Failed to verify 6-digit code. Please try again.',
          'otp'
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Step 3: Password Reset & Automatic Sign-In
  const handleUpdatePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    if (!newPasswordValidation.isValid) {
      setErrorMessage(
        newPasswordValidation.errorMessage ||
          'New password must contain at least 8 characters, 1 uppercase letter (A-Z), 1 lowercase letter (a-z), and 1 digit (0-9).'
      );
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMessage('Passwords do not match. Please ensure both password fields match.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await authService.updatePassword(
        newPassword,
        activeTargetEmail,
        pendingUser,
        recoveryResetToken || undefined
      );
      if (res.success) {
        const updatedUser = res.user || pendingUser;
        setToastBanner('Password updated successfully! Signing you in...');
        setInfoMessage('Your password has been updated successfully. Signing you in...');
        setIsPasswordRecoveryMode(false);
        setIsRecoveryOtpFlow(false);
        setRecoveryResetToken('');
        if (updatedUser) {
          setCurrentUser(updatedUser);
          if (onSuccess) await onSuccess(updatedUser);
          if (!careerAdviceMode && !skipDashboardRedirect) {
            setActiveTab('dashboard');
          }
          setTimeout(() => {
            onClose();
          }, 700);
        } else {
          setStep('auth');
          setEmailAction('signin');
          setInfoMessage('Password reset complete! Please sign in with your new password.');
        }
      } else {
        setErrorMessage(
          formatSupabaseAuthError(res.error || 'Failed to update password. Please try again.', 'reset_password')
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Student Profile Completion Step
  const handleCompleteProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const profileValidation = validateStudentProfileFields({
      fullName,
      city,
      qualification,
      targetCourse
    });
    if (!profileValidation.isValid) {
      setErrorMessage(profileValidation.errorMessage || 'Please complete all required profile fields.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    try {
      const completedUser = mergeLeadAndStudentProfile(
        {
          id: pendingUser?.id,
          userIdCode: pendingUser?.userIdCode,
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim() && phone.trim() !== '+977' ? phone.trim() : pendingUser?.phone || '',
          city: city.trim(),
          qualification: qualification.trim(),
          target_course: targetCourse.trim()
        },
        pendingUser
      );

      const synced = await studentService.syncStudentProfile(completedUser, true);
      const finalUser = synced.profile || completedUser;
      setCurrentUser(finalUser);
      if (onSuccess) await onSuccess(finalUser);
      if (!careerAdviceMode && !skipDashboardRedirect) {
        setActiveTab('dashboard');
      }
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  const resolvedTitle =
    step === 'verify_email'
      ? isRecoveryOtpFlow
        ? 'Verify Password Recovery OTP'
        : 'Enter 6-Digit Verification Code'
      : step === 'update_password'
      ? 'Reset Your Password'
      : step === 'complete_profile'
      ? 'Complete Your Student Profile'
      : emailAction === 'forgot_password'
      ? 'Forgot Password Recovery'
      : title || (emailAction === 'signup' ? 'Create Your UniKhoj Student Account' : 'Sign In to UniKhoj Portal');

  const resolvedSubtitle =
    step === 'verify_email'
      ? `We sent a 6-digit verification code via ${SENDER_DISPLAY_NAME} (${VERIFIED_SMTP_SENDER}) to ${activeTargetEmail}.`
      : step === 'update_password'
      ? 'Create and confirm your new password below to secure your UniKhoj student account.'
      : step === 'complete_profile'
      ? 'Save your academic profile to access personalized university recommendations and tracking.'
      : emailAction === 'forgot_password'
      ? 'Enter your registered email address to receive a 6-digit verification OTP.'
      : subtitle ||
        (emailAction === 'signup'
          ? 'Register with your email to save shortlisted universities, compare fees, and track applications.'
          : 'Sign in with your registered email and password to access your student dashboard.');

  return createPortal(
    <div
      data-testid="auth-modal-backdrop"
      onClick={onClose}
      className="fixed inset-0 z-[9999] glass-modal-scrim flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
    >
      <div
        data-testid="auth-modal-card"
        className="glass-auth-modal w-full max-w-md rounded-2xl overflow-hidden flex flex-col animate-scaleUp max-h-[92vh] relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Instant Toast Notification Pill */}
        {toastBanner && (
          <div
            data-testid="auth-toast-banner"
            className="bg-emerald-600/90 backdrop-blur-md text-white text-[11px] font-bold px-3.5 py-2 flex items-center justify-between gap-2 animate-fadeIn shrink-0 border-b border-white/30"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-white" />
              <span className="truncate">{toastBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastBanner('')}
              className="text-white/80 hover:text-white text-[10px] font-extrabold cursor-pointer shrink-0"
            >
              ✕
            </button>
          </div>
        )}

        {/* Sleek Semi-Transparent Frosted-Glass Header Banner */}
        <div
          data-testid="auth-modal-header"
          className="bg-white/25 border-b border-white/60 shadow-[inset_0_1px_1px_rgba(255,255,255,0.85)] px-4 sm:px-5 py-3.5 text-slate-900 relative shrink-0"
        >
          {step === 'verify_email' || careerAdviceMode ? (
            <>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-white/70 text-[#0D9488] border border-white/85 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
                  <ShieldCheck className="w-3 h-3 text-[#0D9488]" />
                  <span>
                    {step === 'verify_email'
                      ? 'STEP 2 OF 2 • 6-DIGIT EMAIL OTP'
                      : 'FREE EXPERT CAREER ADVICE'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (isPasswordRecoveryMode) setIsPasswordRecoveryMode(false);
                    onClose();
                  }}
                  className="p-1.5 rounded-full bg-white/55 hover:bg-white/85 text-slate-600 hover:text-slate-900 border border-white/75 shadow-2xs transition-all cursor-pointer shrink-0"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <h2 className="text-base sm:text-lg font-extrabold font-display leading-tight text-slate-900 tracking-tight">
                {resolvedTitle}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5 line-clamp-2 leading-snug">
                {resolvedSubtitle}
              </p>
            </>
          ) : (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 pt-0.5">
                <h2 className="text-base sm:text-lg font-extrabold font-display leading-tight text-slate-900 tracking-tight">
                  {resolvedTitle}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-600 mt-1 line-clamp-2 leading-snug">
                  {resolvedSubtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (isPasswordRecoveryMode) setIsPasswordRecoveryMode(false);
                  onClose();
                }}
                className="p-1.5 rounded-full bg-white/55 hover:bg-white/85 text-slate-600 hover:text-slate-900 border border-white/75 shadow-2xs transition-all cursor-pointer shrink-0"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Clean Frosted-Glass Sign In / Create Account Mode Switcher Tabs */}
        {step === 'auth' && (
          <div className="px-4 sm:px-5 pt-3 pb-1 shrink-0">
            <div
              data-testid="auth-tab-switcher"
              className="p-1 rounded-xl bg-white/40 border border-white/65 shadow-[inset_0_1px_2px_rgba(15,23,42,0.05)] flex items-center gap-1.5 text-xs font-bold"
            >
              <button
                type="button"
                data-testid="auth-tab-signin"
                onClick={() => {
                  setEmailAction('signin');
                  setConfirmPassword('');
                  setErrorMessage('');
                  setInfoMessage('');
                }}
                className={`flex-1 py-1.5 rounded-lg text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  emailAction === 'signin' || emailAction === 'forgot_password'
                    ? 'bg-white/85 text-slate-900 shadow-[0_2px_8px_rgba(15,23,42,0.06)] font-extrabold border border-white/90'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/35'
                }`}
              >
                <Lock className="w-3.5 h-3.5 text-[#0D9488]" />
                <span>Sign In</span>
              </button>

              <button
                type="button"
                data-testid="auth-tab-signup"
                onClick={() => {
                  setEmailAction('signup');
                  setErrorMessage('');
                  setInfoMessage('');
                }}
                className={`flex-1 py-1.5 rounded-lg text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  emailAction === 'signup'
                    ? 'bg-white/85 text-slate-900 shadow-[0_2px_8px_rgba(15,23,42,0.06)] font-extrabold border border-white/90'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/35'
                }`}
              >
                <User className="w-3.5 h-3.5 text-[#0D9488]" />
                <span>Create Account</span>
              </button>
            </div>
          </div>
        )}

        {/* Form Body */}
        <div className="px-4 sm:px-5 py-3.5 space-y-3 overflow-y-auto flex-1">
          {/* Error & Info Notices */}
          {errorMessage && (
            <div
              data-testid="auth-error-banner"
              className="p-2.5 rounded-xl bg-rose-50/80 backdrop-blur-md border border-rose-200/80 text-rose-700 text-xs space-y-1.5"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {errorMessage}
                  {isDuplicateAuthError(errorMessage) && (
                    <button
                      type="button"
                      data-testid="auth-duplicate-signin-btn"
                      onClick={() => {
                        setEmail(normalizeAuthEmail(email));
                        setPassword('');
                        setErrorMessage('');
                        setInfoMessage('');
                        setStep('auth');
                        setEmailAction('signin');
                      }}
                      className="ml-1.5 font-extrabold text-[#0B2545] underline hover:text-[#0D9488] cursor-pointer"
                    >
                      Sign In
                    </button>
                  )}
                </span>
              </div>
              {(() => {
                const lowerErr = errorMessage.toLowerCase();
                const isEmailConfirmationError =
                  lowerErr.includes('email not confirmed') ||
                  lowerErr.includes('confirm your email') ||
                  lowerErr.includes('email confirmation') ||
                  lowerErr.includes('not verified') ||
                  lowerErr.includes('unverified') ||
                  lowerErr.includes('verify your email');
                return (
                  isEmailConfirmationError &&
                  activeTargetEmail && (
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMessage('');
                        setStep('verify_email');
                      }}
                      className="text-[11px] font-extrabold text-[#0B2545] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>Open 6-Digit OTP Verification Screen →</span>
                    </button>
                  )
                );
              })()}
            </div>
          )}

          {infoMessage && (
            <div
              data-testid="auth-info-banner"
              className="p-2.5 rounded-xl bg-white/65 backdrop-blur-md border border-white/80 text-slate-800 text-xs flex items-start gap-2 shadow-2xs"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0D9488] mt-0.5" />
              <span>{infoMessage}</span>
            </div>
          )}

          {/* STEP 2: DEDICATED "ENTER 6-DIGIT VERIFICATION CODE" (OTP) SCREEN */}
          {step === 'verify_email' && (
            <div data-testid="auth-verify-email-screen" className="space-y-3.5 py-1">
              <div className="p-3.5 rounded-xl bg-white/50 backdrop-blur-md border border-white/75 space-y-2 shadow-2xs">
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#0B2545] text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Mail className="w-4 h-4 text-[#00A896]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                      Enter 6-Digit Verification Code
                    </h3>
                    <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
                      Sent to{' '}
                      <strong data-testid="auth-otp-target-email" className="text-slate-900 break-all">
                        {activeTargetEmail || 'your email address'}
                      </strong>
                      {!isSupabaseConfigured() && (
                        <>
                          {' '}via{' '}
                          <span className="font-mono font-bold text-[#0B2545]">
                            {SENDER_DISPLAY_NAME} ({VERIFIED_SMTP_SENDER})
                          </span>
                        </>
                      )}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-1">
                      Not in Inbox? Check <strong className="text-slate-700">Spam / Promotions</strong> and search for{' '}
                      <span className="font-mono font-semibold text-[#0B2545]">{VERIFIED_SMTP_SENDER}</span>.
                    </p>
                  </div>
                </div>
              </div>

              {/* 6 Individual Digit Input Boxes with Real-Time Client-Side Validation */}
              <form onSubmit={handleVerifySignupOtp} className="space-y-3" noValidate>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-2 text-center">
                    Enter the 6-digit OTP code from your email inbox
                  </label>
                  <div
                    data-testid="auth-otp-boxes-container"
                    onPaste={handlePaste}
                    className="grid grid-cols-6 gap-2 max-w-xs mx-auto"
                  >
                    {otpDigits.map((digit, index) => {
                      const isFilled = /^[0-9]$/.test(digit);
                      return (
                        <input
                          key={index}
                          ref={(el) => {
                            otpInputRefs.current[index] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          autoComplete={index === 0 ? 'one-time-code' : 'off'}
                          maxLength={6}
                          data-testid={`otp-digit-${index}`}
                          value={digit}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => handleOtpDigitChange(index, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(index, e)}
                          onPaste={handlePaste}
                          aria-label={`Verification code digit ${index + 1}`}
                          aria-invalid={otpRealtimeValidation.statusType === 'invalid_char'}
                          className={`w-full h-11 rounded-xl border text-center text-base font-extrabold font-mono text-slate-900 backdrop-blur-md focus:bg-white/90 focus:outline-hidden transition-all ${
                            otpRealtimeValidation.statusType === 'invalid_char'
                              ? 'border-rose-400 bg-rose-50/60 focus:border-rose-600'
                              : otpRealtimeValidation.isValid
                              ? 'border-[#0D9488] bg-white/80 focus:border-[#0D9488]'
                              : isFilled
                              ? 'border-[#0B2545] bg-white/85 focus:border-[#0B2545]'
                              : 'border-white/75 bg-white/45 focus:border-[#0D9488]'
                          }`}
                        />
                      );
                    })}
                  </div>

                  {/* Real-Time Client-Side OTP Validation Status */}
                  <div
                    data-testid="otp-realtime-validation"
                    role="status"
                    aria-live="polite"
                    className={`mt-2 flex items-center justify-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg border backdrop-blur-md transition-colors ${
                      otpRealtimeValidation.statusType === 'invalid_char'
                        ? 'bg-rose-50/75 border-rose-200 text-rose-700'
                        : otpRealtimeValidation.statusType === 'valid'
                        ? 'bg-white/75 border-emerald-300/70 text-[#0D9488]'
                        : otpRealtimeValidation.statusType === 'incomplete'
                        ? 'bg-white/60 border-white/80 text-slate-700'
                        : 'bg-white/45 border-white/70 text-slate-600'
                    }`}
                  >
                    {otpRealtimeValidation.statusType === 'invalid_char' ? (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                    ) : otpRealtimeValidation.statusType === 'valid' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#0D9488]" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#0D9488]" />
                    )}
                    <span>{otpRealtimeValidation.message}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  data-testid="auth-verify-otp-submit"
                  disabled={isLoading || !otpRealtimeValidation.isValid}
                  className="w-full h-10 rounded-xl bg-[#0B2545] hover:bg-[#0B2545]/90 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-md disabled:opacity-40 cursor-pointer transition-all"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#00A896]" />
                      <span>Verifying 6-Digit OTP...</span>
                    </>
                  ) : (
                    <>
                      <span>{isRecoveryOtpFlow ? 'Verify OTP & Reset Password' : 'Verify Code & Open Student Dashboard'}</span>
                      <ArrowRight className="w-4 h-4 text-[#00A896]" />
                    </>
                  )}
                </button>
              </form>

              {/* Resend Code Timer & Navigation */}
              <div className="pt-2 border-t border-white/60 space-y-2">
                <button
                  type="button"
                  data-testid="auth-resend-confirmation-btn"
                  disabled={resendCooldown > 0 || isResendingEmail}
                  onClick={handleResendConfirmationEmail}
                  className="w-full h-9 rounded-xl bg-white/65 hover:bg-white/90 disabled:bg-white/35 disabled:text-slate-400 text-slate-800 border border-white/80 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#0D9488] ${isResendingEmail ? 'animate-spin' : ''}`} />
                  {isResendingEmail ? (
                    <span>Resending Code...</span>
                  ) : resendCooldown > 0 ? (
                    <span>Resend code in {resendCooldown}s</span>
                  ) : (
                    <span>Resend 6-Digit Code</span>
                  )}
                </button>

                <div className="flex items-center justify-between text-[11px] pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('auth');
                      setEmailAction(isRecoveryOtpFlow ? 'forgot_password' : 'signup');
                      setErrorMessage('');
                    }}
                    className="text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
                  >
                    {isRecoveryOtpFlow ? '← Change Email Address' : '← Edit Registration Details'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsRecoveryOtpFlow(false);
                      setStep('auth');
                      setEmailAction('signin');
                      setErrorMessage('');
                      setInfoMessage('Please sign in with your verified email and password.');
                    }}
                    className="text-[#0B2545] hover:text-[#0D9488] font-bold cursor-pointer"
                  >
                    Back to Sign In →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: RESET PASSWORD (AFTER OTP VERIFICATION OR RECOVERY REDIRECT) */}
          {step === 'update_password' && (
            <form onSubmit={handleUpdatePasswordSubmit} data-testid="auth-reset-password-screen" className="space-y-3 py-1">
              <div className="p-2.5 rounded-xl bg-white/50 backdrop-blur-md border border-white/75 text-[11px] text-slate-800 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#0D9488] shrink-0" />
                <span>
                  Identity verified for <strong>{activeTargetEmail || 'your account'}</strong>. Enter your new password below.
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Create New Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    data-testid="reset-new-password-input"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password (min. 6 characters)"
                    className="glass-auth-input w-full h-9 text-xs pl-8 pr-9 rounded-xl"
                  />
                  <button
                    type="button"
                    data-testid="toggle-new-password-visibility"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Confirm New Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showConfirmNewPassword ? 'text' : 'password'}
                    required
                    data-testid="reset-confirm-password-input"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="glass-auth-input w-full h-9 text-xs pl-8 pr-9 rounded-xl"
                  />
                  <button
                    type="button"
                    data-testid="toggle-confirm-password-visibility"
                    onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                    aria-label={showConfirmNewPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showConfirmNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {confirmNewPassword.length > 0 && (
                <div
                  className={`flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-xl border backdrop-blur-md ${
                    newPassword === confirmNewPassword
                      ? 'bg-white/70 border-emerald-300/70 text-[#0D9488]'
                      : 'bg-rose-50/75 border-rose-200 text-rose-700'
                  }`}
                >
                  {newPassword === confirmNewPassword ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#0D9488]" />
                      <span>Passwords match</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                      <span>Passwords do not match yet</span>
                    </>
                  )}
                </div>
              )}

              <button
                type="submit"
                data-testid="reset-password-submit-btn"
                disabled={isLoading}
                className="w-full h-10 rounded-xl bg-[#0B2545] hover:bg-[#0B2545]/90 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Updating Password...</span>
                  </>
                ) : (
                  <>
                    <span>Update Password &amp; Sign In</span>
                    <ArrowRight className="w-4 h-4 text-[#00A896]" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* STEP: COMPLETE STUDENT PROFILE */}
          {step === 'complete_profile' && (
            <form onSubmit={handleCompleteProfileSubmit} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Aayush Adhikari"
                    className="glass-auth-input w-full h-9 text-xs px-3 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@gmail.com"
                    className="glass-auth-input w-full h-9 text-xs px-3 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                    City in Nepal <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g., Kathmandu"
                    className="glass-auth-input w-full h-9 text-xs px-3 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                    Phone / WhatsApp
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    maxLength={getNepalPhoneMaxLength(phone)}
                    value={phone}
                    onChange={(e) => setPhone(sanitizeNepalPhoneInput(e.target.value))}
                    placeholder="98XXXXXXXX or +97798XXXXXXXX"
                    className="glass-auth-input w-full h-9 text-xs px-3 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                    Qualification <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    className={`glass-auth-input w-full h-9 text-xs px-2 rounded-xl ${
                      !qualification ? '!text-slate-500' : ''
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

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                    Target Course <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={targetCourse}
                    onChange={(e) => setTargetCourse(e.target.value)}
                    className={`glass-auth-input w-full h-9 text-xs px-2 rounded-xl ${
                      !targetCourse ? '!text-slate-500' : ''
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

              <div className="sticky bottom-0 bg-white/45 backdrop-blur-md pt-2.5 pb-1 border-t border-white/65">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-10 rounded-xl bg-[#0B2545] hover:bg-[#0B2545]/90 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#00A896]" />
                      <span>Saving Profile...</span>
                    </>
                  ) : (
                    <>
                      <span>Save Profile &amp; Continue</span>
                      <ArrowRight className="w-4 h-4 text-[#00A896]" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* MAIN AUTH STEP: EMAIL & PASSWORD SIGN IN / REGISTRATION */}
          {step === 'auth' && (
            <form onSubmit={handleEmailAuth} className="space-y-2.5">
              {/* Secondary inline mode helper */}
              <div className="flex items-center justify-between text-[11px] pb-1.5 border-b border-white/60">
                <span className="text-slate-600 font-semibold">
                  {emailAction === 'signup'
                    ? 'Fill in your student details to register'
                    : emailAction === 'forgot_password'
                    ? 'Enter your email to receive a password reset link'
                    : 'Sign in with your email and password'}
                </span>
                <button
                  type="button"
                  data-testid="auth-toggle-signup-btn"
                  onClick={() => {
                    setEmailAction(emailAction === 'signin' ? 'signup' : 'signin');
                    setErrorMessage('');
                    setInfoMessage('');
                  }}
                  className="font-bold text-[#0D9488] hover:text-[#0B2545] transition-colors cursor-pointer shrink-0"
                >
                  {emailAction === 'signin' ? 'Need an account? Sign Up' : 'Already registered? Sign In'}
                </button>
              </div>

              {emailAction === 'signup' ? (
                <>
                  {/* Row 1: Full Name & City */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                        Full Name <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <User className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          data-testid="auth-signup-name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Aayush Adhikari"
                          className="glass-auth-input w-full h-9 text-xs pl-8 pr-3 rounded-xl"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                        City in Nepal <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <MapPin className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          data-testid="auth-signup-address"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="e.g., Kathmandu"
                          className="glass-auth-input w-full h-9 text-xs pl-8 pr-3 rounded-xl"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Email Address & Optional Phone */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                        Email Address <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <Mail className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          data-testid="auth-signup-email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="student@example.com"
                          className="glass-auth-input w-full h-9 text-xs pl-8 pr-3 rounded-xl"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                        WhatsApp / Phone
                      </label>
                      <div className="relative">
                        <Phone className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          inputMode="tel"
                          data-testid="auth-signup-phone"
                          maxLength={getNepalPhoneMaxLength(phone)}
                          value={phone}
                          onChange={(e) => setPhone(sanitizeNepalPhoneInput(e.target.value))}
                          placeholder="98XXXXXXXX or +97798XXXXXXXX"
                          className="glass-auth-input w-full h-9 text-xs pl-8 pr-3 rounded-xl"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Row 3: Qualification & Target Course */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1 truncate">
                        <GraduationCap className="w-3 h-3 text-slate-500 shrink-0" />
                        <span>
                          Qualification <span className="text-rose-500">*</span>
                        </span>
                      </label>
                      <select
                        required
                        data-testid="auth-signup-qualification"
                        value={qualification}
                        onChange={(e) => setQualification(e.target.value)}
                        className={`glass-auth-input w-full h-9 text-xs px-2.5 rounded-xl ${
                          !qualification ? '!text-slate-500' : ''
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

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1 truncate">
                        <BookOpen className="w-3 h-3 text-slate-500 shrink-0" />
                        <span>
                          Target Course <span className="text-rose-500">*</span>
                        </span>
                      </label>
                      <select
                        required
                        data-testid="auth-signup-course"
                        value={targetCourse}
                        onChange={(e) => setTargetCourse(e.target.value)}
                        className={`glass-auth-input w-full h-9 text-xs px-2.5 rounded-xl ${
                          !targetCourse ? '!text-slate-500' : ''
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
              ) : (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      data-testid="auth-signup-email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@example.com"
                      className="glass-auth-input w-full h-9 text-xs pl-8 pr-3 rounded-xl"
                    />
                  </div>
                </div>
              )}

              {/* Password Field (for Sign In & Sign Up) + Real-Time Password Validation Checklist */}
              {(emailAction === 'signin' || emailAction === 'signup') && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-slate-700">
                      Password <span className="text-rose-500">*</span>
                    </label>
                    {emailAction === 'signin' && (
                      <button
                        type="button"
                        data-testid="auth-forgot-password-btn"
                        onClick={() => {
                          setEmailAction('forgot_password');
                          setErrorMessage('');
                          setInfoMessage('');
                        }}
                        className="text-[11px] font-semibold text-[#0B2545] hover:text-[#0D9488] hover:underline cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      data-testid="auth-signup-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        emailAction === 'signup'
                          ? '8+ chars with A-Z, a-z, and 0-9'
                          : 'Enter your account password'
                      }
                      className="glass-auth-input w-full h-9 text-xs pl-8 pr-9 rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {/* Confirm Password + Real-Time Password Security Checklist on Sign Up */}
                  {emailAction === 'signup' && (
                    <>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                          Confirm Password <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <Lock className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            required
                            data-testid="auth-signup-confirm-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter your password"
                            className="glass-auth-input w-full h-9 text-xs pl-8 pr-9 rounded-xl"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        {confirmPassword.length > 0 && (
                          <div
                            data-testid="auth-signup-password-match"
                            className={`mt-1 flex items-center gap-1.5 text-[10.5px] font-semibold px-2.5 py-1 rounded-lg border backdrop-blur-md ${
                              password === confirmPassword
                                ? 'bg-white/70 border-emerald-300/70 text-[#0D9488]'
                                : 'bg-rose-50/75 border-rose-200 text-rose-700'
                            }`}
                          >
                            {password === confirmPassword ? (
                              <>
                                <CheckCircle2 className="w-3 h-3 shrink-0 text-[#0D9488]" />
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
                        data-testid="auth-password-checklist"
                        className="grid grid-cols-2 gap-1.5 pt-1 px-2.5 py-2 rounded-xl bg-white/40 backdrop-blur-md border border-white/65 text-[10px]"
                      >
                        {[
                          { key: 'minLength', label: '8+ characters', met: passwordValidation.minLength },
                          { key: 'hasUppercase', label: '1 uppercase (A-Z)', met: passwordValidation.hasUppercase },
                          { key: 'hasLowercase', label: '1 lowercase (a-z)', met: passwordValidation.hasLowercase },
                          { key: 'hasDigit', label: '1 number (0-9)', met: passwordValidation.hasDigit }
                        ].map((rule) => (
                          <div
                            key={rule.key}
                            data-testid={`pwd-rule-${rule.key}`}
                            data-met={rule.met ? 'true' : 'false'}
                            className={`flex items-center gap-1.5 font-semibold transition-colors ${
                              rule.met ? 'text-[#0D9488]' : 'text-slate-500'
                            }`}
                          >
                            <CheckCircle2
                              className={`w-3 h-3 shrink-0 ${
                                rule.met ? 'text-[#0D9488]' : 'text-slate-400'
                              }`}
                            />
                            <span>{rule.label}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Back to Password Login helper for Forgot Password */}
              {emailAction === 'forgot_password' && (
                <div className="flex items-center justify-between text-[11px] pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEmailAction('signin');
                      setErrorMessage('');
                      setInfoMessage('');
                    }}
                    className="text-[#0B2545] font-bold hover:text-[#0D9488] hover:underline cursor-pointer"
                  >
                    ← Back to Password Sign In
                  </button>
                  <span className="text-[10px] text-slate-500 font-mono">
                    SMTP: {VERIFIED_SMTP_SENDER}
                  </span>
                </div>
              )}

              <div className="pt-2.5 pb-1 border-t border-white/60">
                <button
                  type="submit"
                  disabled={isLoading}
                  data-testid={emailAction === 'forgot_password' ? 'forgot-password-send-otp-btn' : 'auth-signup-submit'}
                  className="w-full h-10 rounded-xl bg-[#0B2545] hover:bg-[#0B2545]/90 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(11,37,69,0.18)] transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#00A896]" />
                      <span>
                        {emailAction === 'signup'
                          ? 'Sending 6-Digit Verification Code...'
                          : emailAction === 'forgot_password'
                          ? 'Sending 6-Digit OTP...'
                          : 'Signing In...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {emailAction === 'forgot_password'
                          ? 'Send OTP'
                          : emailAction === 'signin'
                          ? 'Sign In with Email'
                          : 'Create Student Profile'}
                      </span>
                      <ArrowRight className="w-4 h-4 text-[#00A896]" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};