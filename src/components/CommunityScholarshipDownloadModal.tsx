import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  CheckCircle2, 
  Download, 
  ShieldCheck, 
  Users, 
  X, 
  ArrowRight,
  Search,
  Mail,
  GraduationCap,
  User,
  Phone
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import { scholarshipLeadService } from '../services/supabaseService.ts';
import { VERIFIED_SCHOLARSHIPS_CATALOG } from '../data/verifiedScholarships.ts';
import {
  sanitizeNepalCoreDigits,
  validateNepalPhone,
  NEPAL_CORE_DIGITS_LENGTH
} from '../utils/phoneValidation.ts';

interface CommunityScholarshipDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUnlocked?: () => void;
}

export const VERIFIED_50_SCHOLARSHIPS = VERIFIED_SCHOLARSHIPS_CATALOG.map((sch) => ({
  id: sch.id,
  name: sch.title,
  coverage: sch.coverage,
  degree: sch.eligibleCourses.slice(0, 2).join(', '),
  quota: sch.country || 'Global'
}));

export const CommunityScholarshipDownloadModal: React.FC<CommunityScholarshipDownloadModalProps> = ({
  isOpen,
  onClose,
  onUnlocked
}) => {
  const { currentUser, setCurrentUser, submitLeadInquiry } = useUniKhoj();

  const [phoneCountry, setPhoneCountry] = useState('+977');
  const [phoneNumber, setPhoneNumber] = useState(currentUser?.phone?.replace(/^\+977\s*/, '') || '');
  const [studentName, setStudentName] = useState(currentUser?.name || '');
  const [studentEmail, setStudentEmail] = useState(currentUser?.email || '');
  const [targetCourse, setTargetCourse] = useState(currentUser?.preferredStream || 'B.Tech CSE / AI & Data Science');
  const [formError, setFormError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [generatedPassId, setGeneratedPassId] = useState('');

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleVerifyNumber = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!studentName.trim()) {
      setFormError('Please enter your Full Name.');
      return;
    }
    const phoneCheck = validateNepalPhone(
      phoneCountry === '+977' ? `${phoneCountry}${phoneNumber}` : phoneNumber
    );
    if (!phoneCheck.valid) {
      setFormError(phoneCheck.error!);
      return;
    }
    if (!studentEmail.trim() || !studentEmail.includes('@')) {
      setFormError('Please enter a valid Email Address for PDF delivery.');
      return;
    }
    if (!targetCourse.trim()) {
      setFormError('Please specify your Target Course / Degree.');
      return;
    }

    setIsVerifying(true);

    try {
      const fullPhone = `${phoneCountry} ${phoneNumber.trim()}`;
      const timestamp = new Date().toISOString();
      const leadPayload = {
        name: studentName.trim(),
        phone: fullPhone,
        email: studentEmail.trim(),
        course: targetCourse.trim(),
        timestamp,
        source: '50+ Scholarship PDF Request'
      };

      // 1. Insert into Supabase public.scholarship_leads first (triggers /api/notify Resend email asynchronously)
      const supaLead = await scholarshipLeadService.submitScholarshipLead({
        full_name: leadPayload.name,
        whatsapp_number: leadPayload.phone,
        email: leadPayload.email,
        target_course: leadPayload.course,
        scholarship_interest: '50+ Verified Global & Indian Scholarships Pack (COMPEX / ICCR / SAARC)',
        source_page: 'scholarships'
      });

      // 2. Also sync with community verify-phone & local Admin CRM (non-blocking)
      fetch('/api/community/verify-phone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(leadPayload)
      }).catch(() => {});

      const leadRes = await submitLeadInquiry({
        studentName: leadPayload.name,
        phone: leadPayload.phone,
        email: leadPayload.email,
        inquiryCategory: '50+ Scholarships Pack',
        interestedUniversity: 'All 50+ Verified Global & Indian Universities',
        course: leadPayload.course,
        sourcePage: leadPayload.source,
        consentStatus: true,
        message: `50+ Scholarship PDF Request • Course: ${leadPayload.course} • Email: ${leadPayload.email}`
      }).catch(() => ({ leadId: '' }));

      const passId =
        leadRes.leadId
          ? `SCH-PASS-${leadRes.leadId}`
          : supaLead.data?.id
          ? `SCH-PASS-${supaLead.data.id}`
          : `SCH-PASS-NP-${Math.floor(10000 + Math.random() * 90000)}`;
      setGeneratedPassId(passId);
      setIsUnlocked(true);
      try {
        localStorage.setItem('unikhoj_50_pdf_unlocked', 'true');
      } catch {
        // ignore storage errors
      }
      if (onUnlocked) {
        onUnlocked();
      }

      if (currentUser) {
        setCurrentUser({
          ...currentUser,
          isVerified: true,
          phone: fullPhone,
          email: leadPayload.email
        });
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handleDownloadPdf = () => {
    const content = `
UNIKHOJ VERIFIED 100+ NEPAL & GLOBAL SCHOLARSHIPS DIRECTORY (2026-2027)
Official Nepali Student Admission Edition
Verification Pass: ${generatedPassId || 'SCH-PASS-NP-84729'}
Issued to: ${studentName || 'Verified Nepali Student'} (${phoneCountry} ${phoneNumber})
Email: ${studentEmail} | Target Degree: ${targetCourse}
Date: ${new Date().toLocaleDateString('en-GB')}
=============================================================

TOP EMBASSY & CENTRAL GOVERNMENT SCHEMES:
1. Embassy of India COMPEX Scheme (350+ Seats) - Full Tuition + Stipend + Living + Airfare
2. ICCR Golden Jubilee Scheme (200 Seats) - Full Tuition + Monthly Allowance
3. SAARC Silver Jubilee Scheme - 100% Tuition Concessions for Postgrad / Masters

ALL ${VERIFIED_50_SCHOLARSHIPS.length} VERIFIED SCHOLARSHIPS FOR NEPALI STUDENTS:
${VERIFIED_50_SCHOLARSHIPS.map((s, idx) => `${idx + 1}. ${s.name}\n   - Degree: ${s.degree}\n   - Coverage: ${s.coverage}\n   - Quota: ${s.quota}\n`).join('\n')}

=============================================================
For 1-on-1 Free Admission Guidance:
WhatsApp Helpline: +977 980-5007407 | Email: unikhoj.hq@gmail.com
UniKhoj: One Dream | One Journey | One Khoj
    `.trim();

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `UniKhoj_100_Plus_Scholarships_Guide_2026.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const filteredScholarships = VERIFIED_50_SCHOLARSHIPS.filter(s =>
    s.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
    s.degree.toLowerCase().includes(searchFilter.toLowerCase()) ||
    s.coverage.toLowerCase().includes(searchFilter.toLowerCase())
  );

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      data-testid="scholarship-lead-capture-modal"
      onClick={onClose}
      className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in zoom-in-95 duration-200"
    >
      <div 
        className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sleek Header Banner */}
        <div className="bg-gradient-to-r from-[#0B2545] via-[#102A4C] to-[#1E3A8A] px-4 py-2.5 text-white relative shrink-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-orange-500 text-white">
              <Users className="w-3 h-3" />
              <span>100+ VERIFIED SCHOLARSHIPS</span>
            </div>

            <button
              type="button"
              data-testid="close-scholarship-lead-modal-btn"
              onClick={onClose}
              className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h2 className="text-base sm:text-lg font-extrabold font-display leading-tight text-white">
            Unlock &amp; Download 100+ Scholarships PDF (2026)
          </h2>
          <p className="text-[11px] opacity-90 text-slate-200 mt-0.5 truncate">
            Instant access to Nepal, COMPEX, ICCR &amp; 100+ global university grants.
          </p>
        </div>

        {/* Modal Body */}
        <div className="px-4 py-3 flex-1 overflow-y-auto space-y-2.5">
          {!isUnlocked ? (
            /* STEP 1: Student Lead Capture Form (Compact Zero-Scroll 2-Column Layout) */
            <form onSubmit={handleVerifyNumber} className="space-y-2" data-testid="scholarship-lead-form">
              {/* Compact 1-line amber info banner */}
              <div className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200/90 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                <p className="text-[11px] text-slate-700 leading-tight truncate">
                  <strong>Instant Unlock:</strong> Guide opens immediately &amp; alerts counseling desk.
                </p>
              </div>

              {formError && (
                <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold">
                  {formError}
                </div>
              )}

              {/* 1. Student Full Name */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  Student Full Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    data-testid="lead-name-input"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="e.g. Aarav Adhikari"
                    className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 text-xs focus:border-blue-600 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* 2-Column Row: Phone / WhatsApp & Email Address */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                    Phone / WhatsApp <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex gap-1">
                    <select
                      value={phoneCountry}
                      onChange={(e) => setPhoneCountry(e.target.value)}
                      className="h-9 px-1.5 rounded-lg border border-slate-200 text-[11px] font-bold bg-slate-50 text-slate-800 shrink-0"
                    >
                      <option value="+977">+977</option>
                      <option value="+91">+91</option>
                    </select>

                    <input
                      type="tel"
                      inputMode="numeric"
                      required
                      data-testid="lead-phone-input"
                      maxLength={NEPAL_CORE_DIGITS_LENGTH}
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(sanitizeNepalCoreDigits(e.target.value))}
                      placeholder="98XXXXXXXX"
                      className="w-full min-w-0 h-9 px-2.5 rounded-lg border border-slate-200 text-xs focus:border-blue-600 focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      data-testid="lead-email-input"
                      value={studentEmail}
                      onChange={(e) => setStudentEmail(e.target.value)}
                      placeholder="student@gmail.com"
                      className="w-full h-9 pl-8 pr-2.5 rounded-lg border border-slate-200 text-xs focus:border-blue-600 focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {/* 4. Target Course / Degree */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  Target Course / Degree <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <GraduationCap className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    data-testid="lead-course-input"
                    value={targetCourse}
                    onChange={(e) => setTargetCourse(e.target.value)}
                    placeholder="e.g. B.Tech CSE, MBBS, B.Sc Nursing, BBA, MBA"
                    className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 text-xs focus:border-blue-600 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Sticky Bottom Submit Button */}
              <div className="sticky bottom-0 bg-white pt-2 pb-1 border-t border-slate-100">
                <button
                  type="submit"
                  data-testid="submit-unlock-50-scholarships-btn"
                  disabled={isVerifying}
                  className="w-full h-10 px-4 rounded-xl text-white font-extrabold text-xs sm:text-sm bg-[#F97316] hover:bg-[#EA580C] shadow-md shadow-orange-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  {isVerifying ? (
                    <span>Unlocking PDF...</span>
                  ) : (
                    <>
                      <span>Unlock &amp; Download PDF</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            /* STEP 2: Unlocked Access & Download */
            <div className="space-y-4 animate-fadeIn" data-testid="scholarship-unlocked-view">
              {/* Unlocked Banner */}
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 block">
                      Lead Sent to unikhoj.hq@gmail.com • Pass: {generatedPassId}
                    </span>
                    <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">
                      100+ Scholarships PDF Unlocked for {studentName}!
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="download-unlocked-pdf-btn"
                  onClick={handleDownloadPdf}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Download PDF Now</span>
                </button>
              </div>

              {/* Search within 100+ Scholarships */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Browse All Verified Scholarships ({filteredScholarships.length})
                  </h4>
                  <span className="text-[11px] text-emerald-700 font-bold">
                    ✓ Full &amp; Partial Waivers Included
                  </span>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    placeholder="Search by college, B.Tech, Nursing, MBA, or coverage..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:border-blue-600 focus:outline-hidden"
                  />
                </div>

                {/* Scholarships Scroll List */}
                <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {filteredScholarships.map((s, idx) => (
                    <div key={s.id} className="p-3 hover:bg-slate-50 transition-colors flex items-start justify-between gap-3 text-xs">
                      <div>
                        <div className="font-bold text-slate-900 flex items-center gap-2">
                          <span className="text-[10px] w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-mono font-bold">
                            {idx + 1}
                          </span>
                          <span>{s.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Target: <strong className="text-slate-700">{s.degree}</strong> • Quota: {s.quota}
                        </div>
                      </div>

                      <span className="px-2 py-1 rounded-lg bg-orange-50 text-orange-800 border border-orange-200 text-[10px] font-bold text-right shrink-0">
                        {s.coverage}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 border-t border-slate-200 py-3 px-5 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>Official UniKhoj Student Welfare Initiative</span>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-700 font-bold hover:underline cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
