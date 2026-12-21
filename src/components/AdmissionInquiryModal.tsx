import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Send,
  CheckCircle2,
  Building2,
  GraduationCap,
  User,
  Phone,
  Mail,
  Percent,
  MessageSquare,
  Sparkles,
  ExternalLink,
  Copy,
  Check,
  BookOpen,
  Clock
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import {
  inquiryService,
  onlineAdmissionService,
  featureLogService,
  normalizeSourcePage
} from '../services/supabaseService.ts';
import { buildTrackedApplicationFromSubmission } from '../utils/applicationTrackingSync.ts';
import {
  FREE_ADVICE_QUALIFICATION_OPTIONS,
  validateFreeAdviceInput,
  sanitizePhoneForWhatsAppAndTel,
  type FreeAdviceFormInput
} from '../utils/freeAdvice.ts';
import {
  sanitizeNepalPhoneInput,
  getNepalPhoneMaxLength,
  validateNepalPhone
} from '../utils/phoneValidation.ts';

interface AdmissionInquiryModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: 'admission' | 'free_advice';
  targetUniversity?: string;
  targetUniversityId?: string;
  targetCountryCode?: string;
  targetCountryName?: string;
  targetCourse?: string;
  sourceFeature?: string;
}

interface FreeAdviceConfirmation {
  ticketId: string;
  status: string;
  createdAt: string;
  fullName: string;
  phone: string;
  email: string;
  qualification: string;
  preferredProgramOrDestination: string;
  emailDelivered: boolean;
}

export const AdmissionInquiryModal: React.FC<AdmissionInquiryModalProps> = ({
  isOpen,
  onClose,
  mode = 'admission',
  targetUniversity = 'General University Admission',
  targetUniversityId,
  targetCountryCode,
  targetCountryName,
  targetCourse = '',
  sourceFeature = 'Explore Universities'
}) => {
  const { currentUser, universities, submitInquiry, submitLeadInquiry } = useUniKhoj();
  const isFreeAdviceMode = mode === 'free_advice';

  const [fullName, setFullName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '+977 ');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [percentageGpa, setPercentageGpa] = useState('');
  const [course, setCourse] = useState(targetCourse || '');
  const [university, setUniversity] = useState(targetUniversity);
  const [qualification, setQualification] = useState(
    currentUser?.qualification || currentUser?.currentEducation || ''
  );
  const [preferredProgramOrDestination, setPreferredProgramOrDestination] = useState(
    currentUser?.courseInterest || targetCourse || ''
  );
  const [message, setMessage] = useState('');
  const [websiteHoneypot, setWebsiteHoneypot] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [referenceId, setReferenceId] = useState('');
  const [freeAdviceTicket, setFreeAdviceTicket] = useState<FreeAdviceConfirmation | null>(null);
  const [ticketCopied, setTicketCopied] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof FreeAdviceFormInput, string>>>({});

  // Pre-fill cleanly when modal opens or logged-in student profile changes
  useEffect(() => {
    if (!isOpen) return;
    if (targetUniversity) setUniversity(targetUniversity);
    if (targetCourse) setCourse(targetCourse);
    if (currentUser?.name) setFullName((prev) => prev || currentUser.name);
    if (currentUser?.email) setEmail((prev) => prev || currentUser.email);
    if (currentUser?.phone) setPhone((prev) => (prev === '+977 ' || !prev ? currentUser.phone : prev));
    if (currentUser?.qualification || currentUser?.currentEducation) {
      setQualification((prev) => prev || currentUser.qualification || currentUser.currentEducation || '');
    }
    if (currentUser?.courseInterest || targetCourse) {
      setPreferredProgramOrDestination((prev) => prev || currentUser?.courseInterest || targetCourse || '');
    }
  }, [targetUniversity, targetCourse, currentUser, isOpen]);

  // Reset transient feedback when modal closes & lock body scroll while open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      setTimeout(() => {
        setIsSuccess(false);
        setFreeAdviceTicket(null);
        setTicketCopied(false);
        setErrorMessage('');
        setFieldErrors({});
        setWebsiteHoneypot('');
      }, 250);
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleCopyTicketId = async (ticketId: string) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(`#${ticketId}`);
        setTicketCopied(true);
        setTimeout(() => setTicketCopied(false), 2000);
      }
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleSubmitFreeAdvice = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateFreeAdviceInput({
      fullName,
      phone,
      email,
      qualification,
      preferredProgramOrDestination,
      message,
      website: websiteHoneypot
    });

    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setErrorMessage(validation.error || 'Please check the required fields and try again.');
      return;
    }

    setFieldErrors({});
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/free-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: validation.normalized.fullName,
          phone: validation.normalized.phone,
          email: validation.normalized.email,
          qualification: validation.normalized.qualification,
          preferredProgramOrDestination: validation.normalized.preferredProgramOrDestination,
          message: validation.normalized.message,
          website: websiteHoneypot,
          sourcePage: sourceFeature || 'Free Advice',
          cityNepal: currentUser?.cityInNepal || currentUser?.address || ''
        })
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.ticketId) {
        if (data?.fieldErrors && typeof data.fieldErrors === 'object') {
          setFieldErrors(data.fieldErrors);
        }
        setErrorMessage(data?.error || 'Could not submit your Free Advice request. Please try again.');
        return;
      }

      const ticket = data.ticket || {};
      const confirmation: FreeAdviceConfirmation = {
        ticketId: String(data.ticketId),
        status: String(ticket.status || 'Open'),
        createdAt: String(ticket.createdAt || new Date().toISOString()),
        fullName: validation.normalized.fullName,
        phone: validation.normalized.phone,
        email: validation.normalized.email,
        qualification: validation.normalized.qualification,
        preferredProgramOrDestination: validation.normalized.preferredProgramOrDestination,
        emailDelivered: Boolean(data.emailDelivered ?? ticket.emailDelivered)
      };

      setFreeAdviceTicket(confirmation);
      setReferenceId(confirmation.ticketId);
      setIsSuccess(true);

      featureLogService
        .logFeatureActivity({
          feature_name: 'Free Advice',
          action_details: `Free Advice Ticket #${confirmation.ticketId} submitted for ${confirmation.preferredProgramOrDestination}`,
          compared_universities: [confirmation.preferredProgramOrDestination]
        })
        .catch(() => {});
    } catch (err: any) {
      setErrorMessage(err?.message || 'Network error while submitting Free Advice request. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitAdmission = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!fullName.trim() || !phone.trim() || !email.trim()) {
      setErrorMessage('Please fill in your Full Name, Phone Number, and Email.');
      return;
    }

    const phoneCheck = validateNepalPhone(phone);
    if (!phoneCheck.valid) {
      setErrorMessage(phoneCheck.error!);
      return;
    }

    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const normalizedSource = normalizeSourcePage(sourceFeature);
      const ownerEmail = (currentUser?.email || email).trim().toLowerCase();
      const targetUniName = university.trim() || 'Selected University';
      const targetCourseName = course.trim() || 'General Undergraduate/Postgraduate';
      const parsedMarks = parseFloat(percentageGpa.replace(/[^0-9.]/g, '')) || 76.5;

      const matchedTargetUni = universities.find(
        (u) =>
          (targetUniversityId && u.id === targetUniversityId) ||
          u.name.toLowerCase() === targetUniName.toLowerCase()
      );
      const resolvedUniId = targetUniversityId || matchedTargetUni?.id || undefined;
      const resolvedCountryCode =
        targetCountryCode || matchedTargetUni?.countryCode || 'IN';
      const resolvedCountryName =
        targetCountryName ||
        matchedTargetUni?.countryName ||
        matchedTargetUni?.country ||
        'India';

      const [supaAdmission, result] = await Promise.all([
        onlineAdmissionService.submitOnlineAdmission({
          target_university: targetUniName,
          university_id: resolvedUniId,
          country_code: resolvedCountryCode,
          country_name: resolvedCountryName,
          target_program: targetCourseName,
          full_name: fullName.trim(),
          email: ownerEmail,
          whatsapp_number: phone.trim(),
          permanent_address_nepal:
            currentUser?.address || currentUser?.cityInNepal || 'Kathmandu, Nepal',
          highest_qualification:
            currentUser?.qualification || currentUser?.currentEducation || 'NEB +2 Science',
          class_12_percentage: parsedMarks,
          application_status: 'Inquiry Submitted'
        }),
        inquiryService.submitAdmissionInquiry({
          full_name: fullName.trim(),
          student_name: fullName.trim(),
          whatsapp_number: phone.trim(),
          phone: phone.trim(),
          email: ownerEmail,
          academic_percentage: percentageGpa.trim() || 'N/A',
          percentage_gpa: percentageGpa.trim() || 'N/A',
          target_course: targetCourseName,
          target_university: targetUniName,
          university_id: resolvedUniId,
          country_code: resolvedCountryCode,
          country_name: resolvedCountryName,
          source_page: normalizedSource,
          source_feature: sourceFeature,
          message: message.trim() || 'Direct inquiry submitted via UniKhoj portal.',
          status: 'Pending'
        })
      ]);

      const ref = String(
        supaAdmission?.tracking_id ||
          result.data?.id ||
          `US-${Math.floor(100000 + Math.random() * 900000)}`
      );

      const trackedApplication = buildTrackedApplicationFromSubmission({
        id: ref,
        currentUser,
        studentName: fullName.trim(),
        studentEmail: ownerEmail,
        studentPhone: phone.trim(),
        targetUniversityName: targetUniName,
        targetUniversityId: resolvedUniId,
        countryCode: resolvedCountryCode,
        countryName: resolvedCountryName,
        targetCourseName: targetCourseName,
        marksPercentage: parsedMarks,
        universities
      });

      submitInquiry(trackedApplication);

      fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(trackedApplication)
      }).catch(() => {});

      submitLeadInquiry({
        studentName: fullName.trim(),
        email: ownerEmail,
        phone: phone.trim(),
        inquiryCategory: 'University Admission',
        interestedUniversity: targetUniName,
        interestedUniversityId: resolvedUniId,
        countryCode: resolvedCountryCode,
        countryName: resolvedCountryName,
        course: targetCourseName,
        academicDetails: {
          marksPercentage: Number(percentageGpa) || undefined,
          currentQualification: percentageGpa ? `Score/GPA: ${percentageGpa.trim()}` : 'NEB +2 / Equivalent'
        },
        message: message.trim() || 'Direct Apply Now admission inquiry submitted via UniKhoj portal.',
        sourcePage: `Apply Now Modal (${sourceFeature})`,
        consentStatus: true
      }).catch(() => {});

      featureLogService
        .logFeatureActivity({
          feature_name: sourceFeature,
          action_details: `Admission Inquiry submitted for ${targetUniName} (${targetCourseName}) by ${fullName}`,
          compared_universities: [targetUniName]
        })
        .catch(() => {});

      setReferenceId(ref);
      setIsSuccess(true);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to submit inquiry. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const ticketSubmittedTime = freeAdviceTicket
    ? new Date(freeAdviceTicket.createdAt).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : '';

  const optionalWhatsAppHref = freeAdviceTicket
    ? `https://wa.me/9779805007407?text=${encodeURIComponent(
        `Namaste UniKhoj Desk, I submitted Free Advice Ticket #${freeAdviceTicket.ticketId} (${freeAdviceTicket.fullName} • ${freeAdviceTicket.preferredProgramOrDestination}). Phone: ${sanitizePhoneForWhatsAppAndTel(freeAdviceTicket.phone).formattedDisplay || freeAdviceTicket.phone}.`
      )}`
    : '';

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-inquiry-heading"
    >
      <div
        data-testid={isFreeAdviceMode ? 'free-advice-modal' : 'admission-inquiry-modal'}
        className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/80 ring-1 ring-slate-200/80 max-w-md w-full overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Banner */}
        <div
          className={`text-white px-4 py-3 relative shrink-0 ${
            isFreeAdviceMode
              ? 'bg-gradient-to-r from-[#0B2545] via-[#133B5C] to-[#0D9488]'
              : 'bg-gradient-to-r from-[#0B2545] to-[#1E3A8A]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider text-white shrink-0 ${
                  isFreeAdviceMode ? 'bg-teal-500/90' : 'bg-orange-500'
                }`}
              >
                {isFreeAdviceMode ? 'FREE CAREER ADVICE DESK' : 'OFFICIAL ADMISSION DESK'}
              </span>
              <span className="text-[10px] text-blue-100/90 font-medium truncate">
                • {isFreeAdviceMode ? 'Kathmandu & Birgunj Counselors' : sourceFeature}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer shrink-0"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h3
            id="modal-inquiry-heading"
            className="text-base sm:text-lg font-extrabold leading-tight font-display flex items-center gap-1.5"
          >
            {isFreeAdviceMode ? (
              <Sparkles className="w-4 h-4 text-teal-300 shrink-0" />
            ) : (
              <Building2 className="w-4 h-4 text-orange-400 shrink-0" />
            )}
            <span className="truncate">
              {isFreeAdviceMode ? 'Free Career Advice & Inquiry' : 'Admission Inquiry & Application'}
            </span>
          </h3>

          <p className="text-[11px] opacity-90 text-slate-100 mt-0.5 truncate">
            {isFreeAdviceMode ? (
              <>Get tailored Indian university &amp; scholarship counseling • Zero service charge</>
            ) : (
              <>
                Target: <strong className="text-white">{university}</strong> • Zero service charge
              </>
            )}
          </p>
        </div>

        {/* Body */}
        <div className="px-4 py-3.5 max-h-full overflow-y-auto overflow-x-hidden flex-1 w-full max-w-full">
          {isSuccess ? (
            isFreeAdviceMode && freeAdviceTicket ? (
              <div data-testid="free-advice-confirmation" className="text-center py-2 space-y-3">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                  <CheckCircle2 className="w-7 h-7" />
                </div>

                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-1.5">
                    <span>Ticket Status: {freeAdviceTicket.status}</span>
                  </div>
                  <h4 className="text-base font-extrabold text-slate-900">
                    Advice Request Received!
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Keep your Ticket ID handy. Our counselor team will contact you shortly.
                  </p>
                </div>

                {/* Highlighted Ticket ID Card */}
                <div className="p-3 bg-gradient-to-br from-slate-50 to-teal-50/50 border border-teal-200/80 rounded-xl flex items-center justify-between gap-2">
                  <div className="text-left min-w-0">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-slate-500">
                      Unique Ticket ID
                    </div>
                    <div
                      data-testid="free-advice-ticket-id"
                      className="text-sm sm:text-base font-mono font-extrabold text-[#0B2545]"
                    >
                      #{freeAdviceTicket.ticketId}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyTicketId(freeAdviceTicket.ticketId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs transition-colors cursor-pointer shrink-0"
                  >
                    {ticketCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy ID</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Structured Summary */}
                <div className="p-3 bg-slate-50/90 border border-slate-200 rounded-xl text-left text-xs space-y-1.5">
                  <div className="flex justify-between items-center text-slate-600 gap-2">
                    <span>Student:</span>
                    <span className="font-semibold text-slate-900 truncate">{freeAdviceTicket.fullName}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600 gap-2">
                    <span>Phone / WhatsApp:</span>
                    <span className="font-semibold text-slate-900 truncate">{freeAdviceTicket.phone}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600 gap-2">
                    <span>Qualification:</span>
                    <span className="font-semibold text-slate-900 truncate">{freeAdviceTicket.qualification}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600 gap-2">
                    <span>Preferred Course / Dest:</span>
                    <span className="font-semibold text-slate-900 truncate">
                      {freeAdviceTicket.preferredProgramOrDestination}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-500 text-[11px] pt-1 border-t border-slate-200/70">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Submitted:
                    </span>
                    <span>{ticketSubmittedTime}</span>
                  </div>
                </div>

                <div className="pt-1 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#0B2545] hover:bg-[#133B5C] shadow-md transition-colors cursor-pointer"
                  >
                    Done &amp; Return
                  </button>

                  {optionalWhatsAppHref && (
                    <a
                      href={optionalWhatsAppHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2 px-4 rounded-xl text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Optional: Message Desk on WhatsApp (#{freeAdviceTicket.ticketId})</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-center py-3 space-y-3">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                  <CheckCircle2 className="w-7 h-7" />
                </div>

                <div>
                  <h4 className="text-base font-bold text-slate-900">
                    Inquiry Submitted Successfully!
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Saved to UniKhoj admissions queue &amp; database.
                  </p>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-left text-xs space-y-1.5">
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Reference ID:</span>
                    <span className="font-mono font-bold text-blue-700">{referenceId}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600">
                    <span>University:</span>
                    <span className="font-semibold text-slate-900 line-clamp-1">{university}</span>
                  </div>
                  {course && (
                    <div className="flex justify-between items-center text-slate-600">
                      <span>Course:</span>
                      <span className="font-semibold text-slate-900">{course}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Assigned Desk:</span>
                    <span className="text-emerald-700 font-medium">Birgunj Head Office &amp; Support Desk</span>
                  </div>
                </div>

                <div className="pt-1 flex flex-col gap-2">
                  <a
                    href={`https://wa.me/9779805007407?text=${encodeURIComponent(
                      `Hello UniKhoj, I just submitted an admission inquiry for ${university} (Ref: ${referenceId}). Please guide me regarding admission & scholarships.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md flex items-center justify-center gap-2 transition-all"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Connect with Counselor on WhatsApp</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-2 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Done &amp; Close
                  </button>
                </div>
              </div>
            )
          ) : isFreeAdviceMode ? (
            <form onSubmit={handleSubmitFreeAdvice} noValidate className="space-y-2.5">
              {errorMessage && (
                <div
                  role="alert"
                  className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-[11px] rounded-xl font-semibold"
                >
                  {errorMessage}
                </div>
              )}

              {/* Off-screen honeypot field for automated bot spam filtering */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="free-advice-website">Website</label>
                <input
                  id="free-advice-website"
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={websiteHoneypot}
                  onChange={(e) => setWebsiteHoneypot(e.target.value)}
                />
              </div>

              {/* Full Name */}
              <div>
                <label
                  htmlFor="free-advice-full-name"
                  className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1"
                >
                  <User className="w-3 h-3 text-teal-600 shrink-0" />
                  <span>
                    Full Name <span className="text-rose-500">*</span>
                  </span>
                </label>
                <input
                  id="free-advice-full-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: undefined }));
                  }}
                  required
                  placeholder="e.g. Aayush Adhikari"
                  className={`w-full h-9 px-3 text-xs bg-slate-50/90 border rounded-lg focus:ring-2 focus:ring-teal-500 focus:bg-white outline-hidden transition-all ${
                    fieldErrors.fullName ? 'border-rose-400' : 'border-slate-200'
                  }`}
                />
                {fieldErrors.fullName && (
                  <p className="text-[10px] text-rose-600 mt-0.5">{fieldErrors.fullName}</p>
                )}
              </div>

              {/* Phone & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="free-advice-phone"
                    className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1"
                  >
                    <Phone className="w-3 h-3 text-teal-600 shrink-0" />
                    <span className="truncate">
                      WhatsApp / Phone <span className="text-rose-500">*</span>
                    </span>
                  </label>
                  <input
                    id="free-advice-phone"
                    type="tel"
                    inputMode="tel"
                    maxLength={getNepalPhoneMaxLength(phone)}
                    value={phone}
                    onChange={(e) => {
                      setPhone(sanitizeNepalPhoneInput(e.target.value));
                      if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: undefined }));
                    }}
                    required
                    placeholder="98XXXXXXXX or +97798XXXXXXXX"
                    className={`w-full h-9 px-3 text-xs bg-slate-50/90 border rounded-lg focus:ring-2 focus:ring-teal-500 focus:bg-white outline-hidden transition-all ${
                      fieldErrors.phone ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.phone && (
                    <p className="text-[10px] text-rose-600 mt-0.5">{fieldErrors.phone}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="free-advice-email"
                    className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1"
                  >
                    <Mail className="w-3 h-3 text-teal-600 shrink-0" />
                    <span className="truncate">
                      Email Address <span className="text-rose-500">*</span>
                    </span>
                  </label>
                  <input
                    id="free-advice-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                    }}
                    required
                    placeholder="student@gmail.com"
                    className={`w-full h-9 px-3 text-xs bg-slate-50/90 border rounded-lg focus:ring-2 focus:ring-teal-500 focus:bg-white outline-hidden transition-all ${
                      fieldErrors.email ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.email && (
                    <p className="text-[10px] text-rose-600 mt-0.5">{fieldErrors.email}</p>
                  )}
                </div>
              </div>

              {/* Current Qualification / Class */}
              <div>
                <label
                  htmlFor="free-advice-qualification"
                  className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1"
                >
                  <BookOpen className="w-3 h-3 text-teal-600 shrink-0" />
                  <span>
                    Current Qualification / Class <span className="text-rose-500">*</span>
                  </span>
                </label>
                <select
                  id="free-advice-qualification"
                  value={qualification}
                  onChange={(e) => {
                    setQualification(e.target.value);
                    if (fieldErrors.qualification) {
                      setFieldErrors((p) => ({ ...p, qualification: undefined }));
                    }
                  }}
                  required
                  className={`w-full h-9 px-3 text-xs bg-slate-50/90 border rounded-lg focus:ring-2 focus:ring-teal-500 focus:bg-white outline-hidden transition-all ${
                    fieldErrors.qualification ? 'border-rose-400' : 'border-slate-200'
                  }`}
                >
                  <option value="">Select current qualification / class...</option>
                  {FREE_ADVICE_QUALIFICATION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                  {qualification &&
                    !FREE_ADVICE_QUALIFICATION_OPTIONS.includes(
                      qualification as (typeof FREE_ADVICE_QUALIFICATION_OPTIONS)[number]
                    ) && <option value={qualification}>{qualification}</option>}
                </select>
                {fieldErrors.qualification && (
                  <p className="text-[10px] text-rose-600 mt-0.5">{fieldErrors.qualification}</p>
                )}
              </div>

              {/* Preferred Course / University / Destination */}
              <div>
                <label
                  htmlFor="free-advice-preferred-program"
                  className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1"
                >
                  <GraduationCap className="w-3 h-3 text-teal-600 shrink-0" />
                  <span>
                    Preferred Course / University / Destination <span className="text-rose-500">*</span>
                  </span>
                </label>
                <input
                  id="free-advice-preferred-program"
                  type="text"
                  value={preferredProgramOrDestination}
                  onChange={(e) => {
                    setPreferredProgramOrDestination(e.target.value);
                    if (fieldErrors.preferredProgramOrDestination) {
                      setFieldErrors((p) => ({ ...p, preferredProgramOrDestination: undefined }));
                    }
                  }}
                  required
                  placeholder="e.g. B.Tech CSE / VIT Vellore / India"
                  className={`w-full h-9 px-3 text-xs bg-slate-50/90 border rounded-lg focus:ring-2 focus:ring-teal-500 focus:bg-white outline-hidden transition-all ${
                    fieldErrors.preferredProgramOrDestination ? 'border-rose-400' : 'border-slate-200'
                  }`}
                />
                {fieldErrors.preferredProgramOrDestination && (
                  <p className="text-[10px] text-rose-600 mt-0.5">
                    {fieldErrors.preferredProgramOrDestination}
                  </p>
                )}
              </div>

              {/* Message / Query */}
              <div>
                <label
                  htmlFor="free-advice-message"
                  className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1"
                >
                  <MessageSquare className="w-3 h-3 text-teal-600 shrink-0" />
                  <span>Message / Query (Optional)</span>
                </label>
                <textarea
                  id="free-advice-message"
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Ask about tuition budget, hostel facilities, SAARC/COMPEX scholarships, or TU equivalence..."
                  className="w-full px-3 py-1.5 text-xs bg-slate-50/90 border border-slate-200 rounded-lg focus:ring-2 focus:ring-teal-500 focus:bg-white outline-hidden transition-all resize-none"
                />
              </div>

              <div className="sticky bottom-0 bg-white/95 backdrop-blur-xs pt-2 pb-1 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  data-testid="free-advice-submit-btn"
                  className="w-full h-10 px-4 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-[#0D9488] to-[#0F766E] hover:from-[#0F766E] hover:to-[#115E59] shadow-md shadow-teal-600/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Submitting Advice Ticket...</span>
                    </>
                  ) : (
                    <>
                      <span>Request Free Career Advice</span>
                      <Send className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmitAdmission} className="space-y-2">
              {errorMessage && (
                <div className="p-2 bg-rose-50 border border-rose-200 text-rose-700 text-[11px] rounded-lg font-medium">
                  {errorMessage}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1">
                  <Building2 className="w-3 h-3 text-blue-600" />
                  <span>Target University</span>
                </label>
                <input
                  type="text"
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  required
                  placeholder="e.g. Vellore Institute of Technology (VIT)"
                  className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium focus:ring-2 focus:ring-blue-500 focus:bg-white outline-hidden transition-all"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1">
                  <User className="w-3 h-3 text-blue-600" />
                  <span>
                    Full Name <span className="text-rose-500">*</span>
                  </span>
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  placeholder="e.g. Aayush Adhikari"
                  className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white outline-hidden transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1">
                    <Phone className="w-3 h-3 text-blue-600 shrink-0" />
                    <span className="truncate">
                      WhatsApp / Phone <span className="text-rose-500">*</span>
                    </span>
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    maxLength={getNepalPhoneMaxLength(phone)}
                    value={phone}
                    onChange={(e) => setPhone(sanitizeNepalPhoneInput(e.target.value))}
                    required
                    placeholder="98XXXXXXXX or +97798XXXXXXXX"
                    className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white outline-hidden transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1">
                    <Mail className="w-3 h-3 text-blue-600 shrink-0" />
                    <span className="truncate">
                      Email Address <span className="text-rose-500">*</span>
                    </span>
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="student@gmail.com"
                    className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white outline-hidden transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1">
                    <Percent className="w-3 h-3 text-blue-600 shrink-0" />
                    <span className="truncate">Percentage / GPA</span>
                  </label>
                  <input
                    type="text"
                    value={percentageGpa}
                    onChange={(e) => setPercentageGpa(e.target.value)}
                    placeholder="e.g. 78.5% or 3.4 GPA"
                    className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white outline-hidden transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1">
                    <GraduationCap className="w-3 h-3 text-blue-600 shrink-0" />
                    <span className="truncate">Target Course</span>
                  </label>
                  <input
                    type="text"
                    value={course}
                    onChange={(e) => setCourse(e.target.value)}
                    placeholder="e.g. B.Tech CSE / BBA"
                    className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white outline-hidden transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5 flex items-center gap-1">
                  <MessageSquare className="w-3 h-3 text-blue-600" />
                  <span>Message (Optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Ask about hostel fee, TU equivalence, scholarship quota, or entrance waiver..."
                  className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white outline-hidden transition-all resize-none"
                />
              </div>

              <div className="sticky bottom-0 bg-white pt-2 pb-1 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-10 px-4 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#F97316] hover:bg-[#EA580C] shadow-md shadow-orange-500/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Submitting Inquiry...</span>
                    </>
                  ) : (
                    <>
                      <span>Submit Admission Inquiry</span>
                      <Send className="w-3.5 h-3.5" />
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

