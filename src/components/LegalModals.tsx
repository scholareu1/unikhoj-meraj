import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  Phone,
  Mail,
  Building,
  CheckCircle2,
  MessageCircle,
  ArrowLeft,
  ArrowUpRight
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import { BUSINESS_CONFIG, getWhatsAppUrl, cleanPhoneDigits } from '../config/business.ts';
import { SocialLinksRow } from './SocialLinksRow.tsx';
import {
  sanitizeNepalPhoneInput,
  getNepalPhoneMaxLength
} from '../utils/phoneValidation.ts';

export type LegalModalType = 
  | 'about' 
  | 'contact' 
  | 'privacy' 
  | 'terms' 
  | 'disclaimer' 
  | 'doc-policy' 
  | null;

interface LegalModalProps {
  type: LegalModalType;
  onClose: () => void;
}

/**
 * Full-page dedicated "About UniKhoj" view matching the exact desktop container width
 * and layout structure of UniMatch and Universities pages (no modal backdrop or popup close button).
 */
export const AboutView: React.FC = () => {
  const { whatsappConfig, navigateToHome, setActiveTab } = useUniKhoj();
  const directWhatsappUrl = 'https://wa.me/9779805007407';
  const directTelUrl = `tel:+${cleanPhoneDigits(whatsappConfig.existingStudentPhone, '9779805007407')}`;

  const highlights = [
    {
      title: 'Transparent fee & course comparisons',
      detail: 'Compare tuition, hostel, and mess fees side by side in INR and NPR with clear SAARC scholarship brackets.'
    },
    {
      title: 'Verified scholarship guidance',
      detail: 'Browse active government, embassy (COMPEX, ICCR), and university merit waivers with live deadline tracking.'
    },
    {
      title: 'Direct student-to-student insights',
      detail: 'Ask real questions about campus life, hostels, and academics instead of relying on sales pitches.'
    },
    {
      title: 'End-to-end admission support',
      detail: 'Step-by-step help with shortlisting, document checks, MoEST NOC, and TU equivalence—with zero hidden fees.'
    }
  ];

  return (
    <div
      data-testid="about-full-page-view"
      className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-8 w-full space-y-5 animate-fadeIn"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          data-testid="about-back-home-btn"
          onClick={navigateToHome}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0B2545] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </button>
        <span className="text-xs text-slate-400">Birgunj, Nepal</span>
      </div>

      {/* Main Surface */}
      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-200">
        {/* 1. Compact Brand Overview */}
        <div className="p-5 sm:p-7 space-y-3">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0B2545] text-balance">
            About UniKhoj
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
            UniKhoj is a straightforward university discovery and admission platform built for students who want real facts before choosing a college. Compare verified tuition and hostel costs, check genuine scholarship options, hear from students on campus, and apply without confusion or hidden consultancy fees.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-3 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('universities')}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#0B2545] hover:bg-[#1E3A8A] text-white transition-colors cursor-pointer"
            >
              <span>Browse Universities</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('unimatch')}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 transition-colors cursor-pointer"
            >
              <span>Try UniMatch</span>
            </button>
          </div>
        </div>

        {/* 2. Concrete Factual Highlights */}
        <div className="p-5 sm:p-7">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
            {highlights.map((item) => (
              <div key={item.title} className="space-y-1">
                <h2 className="text-sm font-semibold text-[#0B2545]">
                  {item.title}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Direct Contact Block */}
        <div
          data-testid="about-support-desks-section"
          className="p-5 sm:p-7 space-y-4 bg-slate-50/60 rounded-b-xl"
        >
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-[#0B2545]">
              Direct Contact
            </h2>
            <p className="text-xs text-slate-500">
              Reach our admissions and support desk directly—no forms required.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <a
              href={`mailto:${whatsappConfig.officialEmail}`}
              data-testid="about-email-link"
              className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-white border border-slate-200 hover:border-[#00A896]/60 transition-colors no-underline group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Mail className="w-4 h-4 text-slate-500 group-hover:text-[#00A896] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-500">Direct Email</div>
                  <div className="font-semibold text-[#0B2545] truncate">
                    {whatsappConfig.officialEmail}
                  </div>
                </div>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#00A896] shrink-0" />
            </a>

            <a
              href={directWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="about-whatsapp-link"
              className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-white border border-slate-200 hover:border-[#16a34a]/60 transition-colors no-underline group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <MessageCircle className="w-4 h-4 text-[#16a34a] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-500">WhatsApp / Phone</div>
                  <div className="font-semibold text-[#0B2545] tabular-nums">
                    +977 980-5007407
                  </div>
                </div>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#16a34a] shrink-0" />
            </a>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200/80">
            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>Main Road, Birgunj 44300, Nepal</span>
              <span aria-hidden="true">·</span>
              <a href={directTelUrl} className="text-slate-700 hover:text-[#0B2545] font-medium no-underline inline-flex items-center gap-1">
                <Phone className="w-3 h-3" />
                <span>Call +977 980-5007407</span>
              </a>
            </div>

            <SocialLinksRow variant="light" label="Official UniKhoj social media links" />
          </div>
        </div>
      </div>
    </div>
  );
};

export const LegalModal: React.FC<LegalModalProps> = ({ type, onClose }) => {
  const { whatsappConfig } = useUniKhoj();
  if (!type) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div 
        className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 p-6 sm:p-8 space-y-5 max-h-[88vh] overflow-y-auto animate-scaleUp text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-orange-100 text-orange-600">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <h2 className="text-xl font-bold text-[#0B2545] font-display">
              {type === 'about' && 'About UniKhoj'}
              {type === 'contact' && 'Contact UniKhoj Desk'}
              {type === 'privacy' && 'Privacy & Data Protection Policy'}
              {type === 'terms' && 'Terms and Conditions of Use'}
              {type === 'disclaimer' && 'Platform Disclaimer & Regulatory Status'}
              {type === 'doc-policy' && 'Student Document Handling & Security Policy'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content based on type */}
        <div className="text-xs sm:text-sm text-slate-600 space-y-4 leading-relaxed">
          {type === 'about' && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">
                UniKhoj helps students discover and compare universities transparently, explore genuine scholarship options, connect with real students, and apply without confusion or hidden fees.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200 text-xs">
                <a
                  href={`mailto:${whatsappConfig.officialEmail}`}
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-[#00A896]/60 text-slate-800 no-underline"
                >
                  <Mail className="w-4 h-4 text-slate-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500">Email</div>
                    <div className="font-semibold truncate">{whatsappConfig.officialEmail}</div>
                  </div>
                </a>

                <a
                  href="https://wa.me/9779805007407"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-[#16a34a]/60 text-slate-800 no-underline"
                >
                  <MessageCircle className="w-4 h-4 text-[#16a34a] shrink-0" />
                  <div>
                    <div className="text-[11px] text-slate-500">WhatsApp</div>
                    <div className="font-semibold tabular-nums">+977 980-5007407</div>
                  </div>
                </a>
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs text-slate-500">Official channels</span>
                <SocialLinksRow variant="light" />
              </div>
            </div>
          )}

          {type === 'contact' && (
            <ContactModalContent onClose={onClose} />
          )}

          {type === 'privacy' && (
            <>
              <p>
                UniKhoj is committed to safeguarding the privacy and personal records of students and parents from Nepal. We collect necessary information—such as academic percentages, preferred degree, email address, and mobile number—solely to deliver accurate eligibility evaluations and admission guidance.
              </p>
              <h4 className="font-bold text-slate-900">1. Information We Collect</h4>
              <p>
                Student registration information (Name, Email, Phone number, Permanent address in Nepal), academic transcripts for eligibility assessment, and communication records with our counselors.
              </p>
              <h4 className="font-bold text-slate-900">2. No Public Disclosure of Contacts</h4>
              <p>
                In accordance with our community safety charter, private email addresses and phone numbers are never made public in our Connect With Students (CWS) Q&A feed or mentor directories.
              </p>
              <h4 className="font-bold text-slate-900">3. Data Retention and Deletion</h4>
              <p>
                You may request complete deletion of your account and uploaded documents at any time by contacting{' '}
                <a href="mailto:unikhoj.hq@gmail.com" className="text-blue-700 font-semibold hover:underline">
                  unikhoj.hq@gmail.com
                </a>.
              </p>
            </>
          )}

          {type === 'terms' && (
            <>
              <p>
                By using UniKhoj, you agree to our platform terms. UniKhoj provides university discovery, comparative fee breakdowns, scholarship directories, and educational advisory services.
              </p>
              <h4 className="font-bold text-slate-900">Accuracy of Information</h4>
              <p>
                While UniKhoj routinely audits official university bulletins and scholarship portals, university management reserves the right to alter tuition fees, seat quotas, and admission cutoffs. Students are advised to verify details against their official university admission letter.
              </p>
              <h4 className="font-bold text-slate-900">Community Conduct</h4>
              <p>
                Users participating in the Connect With Students (CWS) forum must adhere to respectful communication standards. Harassment, unauthorized commercial advertising, or impersonation will lead to immediate termination of platform privileges.
              </p>
            </>
          )}

          {type === 'disclaimer' && (
            <>
              <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 space-y-2">
                <h4 className="font-bold">Official Regulatory Disclaimer</h4>
                <p>
                  UniKhoj operates as an educational technology, course discovery, and informational platform. UniKhoj does not claim to be a licensed educational consultancy until requisite statutory registration in the respective jurisdiction is finalized.
                </p>
              </div>
              <p>
                <strong>No Guaranteed Admission:</strong> Submitting an inquiry on UniKhoj facilitates pre-admission review and document counseling. It is strictly distinct from an official enrollment or admission confirmed by an Indian university registrar.
              </p>
              <p>
                <strong>No Guaranteed Scholarships or Employment:</strong> UniKhoj displays verified public criteria for Indian Embassy (COMPEX/ICCR) and university merit waivers. Meeting stated criteria does not guarantee award selection, which remains the sole prerogative of the awarding institution or government body.
              </p>
            </>
          )}

          {type === 'doc-policy' && (
            <>
              <p>
                To provide pre-admission eligibility checks and ensure SAARC fee waiver qualifications, UniKhoj allows students to upload digital copies of their SEE marksheets, Class 12 transcripts, and Nepali citizenship certificates.
              </p>
              <h4 className="font-bold text-slate-900">Document Security Safeguards:</h4>
              <ul className="list-disc list-inside space-y-1">
                <li>Uploaded files are stored in private storage containers with role-based staff access restrictions.</li>
                <li>Documents are never shared with external advertisers or unauthorized third parties.</li>
                <li>Transcripts are shared strictly with the authorized admissions office of the university chosen by the student, and only after explicit student consent.</li>
                <li>Watermarked copies may be generated during pre-check verification to prevent unauthorized duplication.</li>
              </ul>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-100 pt-3 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#0B2545] text-white text-xs font-bold hover:bg-[#1E3A8A] transition-colors cursor-pointer"
          >
            Acknowledge & Close
          </button>
        </div>
      </div>
    </div>
  );
};

const ContactModalContent: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { submitLeadInquiry } = useUniKhoj();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('University Admission');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error' | 'duplicate'; text: string; leadId?: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) return;

    setIsSubmitting(true);
    setStatusMsg(null);

    const result = await submitLeadInquiry({
      studentName: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      cityNepal: city.trim(),
      inquiryCategory: category,
      message: message.trim(),
      sourcePage: 'Contact Desk Modal',
      consentStatus: true
    });

    setIsSubmitting(false);

    if (result.success) {
      setStatusMsg({
        type: 'success',
        text: `Your inquiry has been registered with Reference ID ${result.leadId}. A counselor from our Birgunj Head Office will reach you shortly.`,
        leadId: result.leadId
      });
      setName('');
      setPhone('');
      setEmail('');
      setMessage('');
    } else if (result.duplicate) {
      setStatusMsg({
        type: 'duplicate',
        text: `You submitted an identical inquiry recently. Your existing Reference is ${result.leadId}.`,
        leadId: result.leadId
      });
    } else {
      setStatusMsg({
        type: 'error',
        text: result.error || 'Failed to submit inquiry. Please try again or message our WhatsApp.'
      });
    }
  };

  const whatsappHref = getWhatsAppUrl({
    topic: category,
    studentName: name,
    studentCity: city
  });

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-blue-900 to-[#0B2545] p-4 rounded-2xl text-white space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-orange-400">Official Education Desks</span>
          <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/30 font-semibold">Active & Bilingual</span>
        </div>
        <p className="text-xs text-slate-200 leading-relaxed">
          Reach our counselors across Birgunj, Kathmandu, and New Delhi for university shortlisting, tuition fee calculations in NPR/INR, and embassy scholarship guidance.
        </p>
      </div>

      {/* Offices Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        {BUSINESS_CONFIG.desks.map(d => (
          <div key={d.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 flex flex-col justify-between">
            <div>
              <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                <span>{d.name}</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">{d.location}</div>
            </div>
            <div className="pt-2 border-t border-slate-200/60 text-[11px] space-y-0.5">
              <div className="font-semibold text-slate-800">Phone: <a href={`tel:${d.phone}`} className="text-blue-600 hover:underline">{d.phone}</a></div>
              <div className="text-slate-500 text-[10px]">{d.hours}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Interactive Contact Form */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Mail className="w-4 h-4 text-orange-600" />
            <span>Send Direct Student Inquiry to Counselors</span>
          </h3>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 cursor-pointer"
          >
            <span>WhatsApp Quick Connect</span>
            <span>&rarr;</span>
          </a>
        </div>

        {statusMsg && (
          <div className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
            statusMsg.type === 'success' 
              ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' 
              : statusMsg.type === 'duplicate'
              ? 'bg-amber-50 text-amber-900 border border-amber-200'
              : 'bg-rose-50 text-rose-900 border border-rose-200'
          }`}>
            <CheckCircle2 className={`w-4 h-4 mt-0.5 shrink-0 ${statusMsg.type === 'success' ? 'text-emerald-600' : 'text-amber-600'}`} />
            <div className="space-y-1">
              <div className="font-bold">{statusMsg.text}</div>
              {statusMsg.leadId && (
                <div className="text-[11px] opacity-80">Reference code: <strong>{statusMsg.leadId}</strong> (saved to database & notification dispatched to {BUSINESS_CONFIG.leadNotificationEmail})</div>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Student Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Suman Karki"
                className="w-full p-2.5 rounded-xl border border-slate-200 text-xs focus:border-blue-600 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Mobile / WhatsApp Phone *
              </label>
              <input
                type="tel"
                inputMode="tel"
                required
                maxLength={getNepalPhoneMaxLength(phone)}
                value={phone}
                onChange={(e) => setPhone(sanitizeNepalPhoneInput(e.target.value))}
                placeholder="98XXXXXXXX or +97798XXXXXXXX"
                className="w-full p-2.5 rounded-xl border border-slate-200 text-xs focus:border-blue-600 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. student@gmail.com"
                className="w-full p-2.5 rounded-xl border border-slate-200 text-xs focus:border-blue-600 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Home City in Nepal
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Birgunj / Kathmandu / Pokhara"
                className="w-full p-2.5 rounded-xl border border-slate-200 text-xs focus:border-blue-600 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Topic
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 text-xs bg-white focus:border-blue-600 focus:outline-hidden"
              >
                <option value="University Admission">University Admission 2026</option>
                <option value="Scholarship Assistance">Scholarship Assistance (COMPEX/ICCR)</option>
                <option value="UniMatch Profile Guidance">UniMatch Profile Guidance</option>
                <option value="Hostel & Living Guidance">Hostel & Living Expense Advice</option>
                <option value="General Contact">General Contact</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              Your Questions / Preferred Courses & Universities
            </label>
            <textarea
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell our counselors your current grade, stream (Science/Mgmt), target degree (e.g. B.Tech, BCA, MBBS), or preferred university..."
              className="w-full p-2.5 rounded-xl border border-slate-200 text-xs focus:border-blue-600 focus:outline-hidden"
            />
          </div>

          <div className="flex items-start gap-2 pt-1 text-[11px] text-slate-600">
            <input
              type="checkbox"
              id="legal-consent"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-orange-600"
            />
            <label htmlFor="legal-consent" className="cursor-pointer">
              I consent to receive personalized admission updates and notifications on WhatsApp/Phone.
            </label>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !consent || !name.trim() || !phone.trim()}
            className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? (
              <span>Saving Lead & Notifying Counselors...</span>
            ) : (
              <span>Submit Inquiry to Birgunj Head Office & Desks</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

