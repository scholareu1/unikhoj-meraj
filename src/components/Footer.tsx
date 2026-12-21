import React, { useState } from 'react';
import { UniKhojLogo } from './UniKhojLogo.tsx';
import { useUniKhoj, NavigationTab } from '../context/UniKhojContext.tsx';
import { LegalModalType } from './LegalModals.tsx';
import { 
  getNewStudentWhatsAppUrl, 
  getExistingStudentWhatsAppUrl, 
  cleanPhoneDigits,
  DEFAULT_NEW_STUDENT_PHONE,
  DEFAULT_EXISTING_STUDENT_PHONE,
  DEFAULT_OFFICIAL_EMAIL
} from '../config/business.ts';
import { Phone, Mail, MessageCircle, MapPin, ArrowRight, Pencil, RotateCcw, CheckCircle2, X } from 'lucide-react';
import { SocialLinksRow } from './SocialLinksRow.tsx';

interface FooterProps {
  onOpenLegal: (type: LegalModalType) => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenLegal }) => {
  const { 
    handleNavTabClick,
    navigateToHome, 
    isAdmin, 
    whatsappConfig, 
    updateWhatsappConfig, 
    resetWhatsappConfig 
  } = useUniKhoj();

  const [isEditingNumbers, setIsEditingNumbers] = useState(false);
  const [newStudentInput, setNewStudentInput] = useState(whatsappConfig.newStudentPhone);
  const [existingStudentInput, setExistingStudentInput] = useState(whatsappConfig.existingStudentPhone);
  const [emailInput, setEmailInput] = useState(whatsappConfig.officialEmail);

  const handleNav = (tab: NavigationTab) => {
    handleNavTabClick(tab);
  };

  const openEditor = () => {
    setNewStudentInput(whatsappConfig.newStudentPhone);
    setExistingStudentInput(whatsappConfig.existingStudentPhone);
    setEmailInput(whatsappConfig.officialEmail);
    setIsEditingNumbers(true);
  };

  const handleSaveNumbers = (e: React.FormEvent) => {
    e.preventDefault();
    updateWhatsappConfig({
      newStudentPhone: newStudentInput,
      existingStudentPhone: existingStudentInput,
      officialEmail: emailInput
    });
    setIsEditingNumbers(false);
  };

  const newStudentWaUrl = getNewStudentWhatsAppUrl(whatsappConfig.newStudentPhone);
  const existingStudentWaUrl = getExistingStudentWhatsAppUrl(whatsappConfig.existingStudentPhone);
  const existingStudentTelUrl = `tel:+${cleanPhoneDigits(whatsappConfig.existingStudentPhone, '9779805007407')}`;

  return (
    <footer className="mt-auto w-full max-w-full m-0 bg-[#0B2545] text-slate-300 pt-8 pb-24 sm:pb-8 border-t border-slate-800 overflow-x-hidden [overflow-anchor:none]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        
        {/* Top Highlight Banner: Birgunj Head Office & New Student Admission Desk */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-950/80 via-slate-900 to-slate-900 border border-blue-900/60 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 w-fit">
              <MapPin className="w-3.5 h-3.5 text-[#00A896] shrink-0" />
              <span>Birgunj Head Office, Nepal</span>
            </span>
            <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
            <div className="text-xs font-medium text-slate-400">
              Direct WhatsApp response during office hours
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={openEditor}
                  className="px-3 py-2 rounded-xl bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 border border-orange-500/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Helplines</span>
                </button>
                <button
                  type="button"
                  onClick={resetWhatsappConfig}
                  className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-rose-950 text-slate-300 border border-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  title="Reset WhatsApp numbers"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <a
              href={newStudentWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white text-xs sm:text-sm font-extrabold shadow-lg shadow-emerald-950/40 transition-all hover:scale-[1.02] active:scale-95 cursor-pointer no-underline"
            >
              <MessageCircle className="w-4 h-4 fill-current shrink-0" />
              <span>New Student Admission Desk ({whatsappConfig.newStudentPhone})</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>
        </div>

        {/* Admin CMS Inline Editor in Footer */}
        {isAdmin && isEditingNumbers && (
          <form onSubmit={handleSaveNumbers} className="p-4 rounded-2xl bg-slate-900 border border-orange-500/50 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-orange-400 uppercase tracking-wider">
                Admin CMS • Edit Footer &amp; Platform WhatsApp Numbers
              </span>
              <button
                type="button"
                onClick={() => setIsEditingNumbers(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-300 mb-1">New Student Admission Desk *</label>
                <input
                  type="text"
                  required
                  value={newStudentInput}
                  onChange={(e) => setNewStudentInput(e.target.value)}
                  placeholder={DEFAULT_NEW_STUDENT_PHONE}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Existing Student Support Desk *</label>
                <input
                  type="text"
                  required
                  value={existingStudentInput}
                  onChange={(e) => setExistingStudentInput(e.target.value)}
                  placeholder={DEFAULT_EXISTING_STUDENT_PHONE}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Official Email *</label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder={DEFAULT_OFFICIAL_EMAIL}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs font-bold"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingNumbers(false)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Save Numbers</span>
              </button>
            </div>
          </form>
        )}

        {/* Main Footer Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          
          {/* 1. Brand, Mission & Separated Student Helplines */}
          <div className="lg:col-span-2 space-y-4">
            <UniKhojLogo size="lg" showTagline={true} theme="dark" onNavigateHome={navigateToHome} />
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-lg">
              UniKhoj is the trusted education guidance platform for Nepali students planning higher education in India. 100% verified fees in INR, official embassy scholarship guidance (COMPEX &amp; ICCR), and senior Nepali student mentorship.
            </p>

            {/* Clearly Separated Helplines: New Student vs Existing Student + Official Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
              {/* Card A: New Student Admission Desk */}
              <a
                href={newStudentWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-slate-800/90 hover:bg-slate-800 p-3.5 rounded-xl border border-emerald-500/40 hover:border-emerald-400 transition-all flex items-start gap-2.5 group cursor-pointer no-underline"
                title="Direct WhatsApp for New Student Admissions & Scholarships"
              >
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 group-hover:bg-emerald-500 group-hover:text-white transition-colors mt-0.5">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-emerald-400 block text-[10px] uppercase font-black tracking-wider">
                    New Student Admission Desk
                  </span>
                  <span className="font-extrabold text-white text-xs sm:text-sm block mt-0.5">
                    {whatsappConfig.newStudentPhone}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5 leading-snug">
                    Direct WhatsApp for 2026 admissions &amp; scholarships
                  </span>
                </div>
              </a>

              {/* Card B: Existing UniKhoj Student Support Desk */}
              <div className="bg-slate-800/90 p-3.5 rounded-xl border border-blue-500/40 hover:border-blue-400 transition-all flex flex-col justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-blue-400 block text-[10px] uppercase font-black tracking-wider">
                      Existing UniKhoj Student Support Desk
                    </span>
                    <span className="font-extrabold text-white text-xs sm:text-sm block mt-0.5">
                      {whatsappConfig.existingStudentPhone}
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5 leading-snug">
                      Border transit, hostel, fee receipt &amp; TU equivalence support
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <a
                    href={existingStudentWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-1 px-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-white text-[10px] font-bold text-center transition-colors no-underline"
                  >
                    WhatsApp Support
                  </a>
                  <a
                    href={existingStudentTelUrl}
                    className="py-1 px-2 rounded-lg bg-blue-500/20 hover:bg-blue-500 text-blue-300 hover:text-white text-[10px] font-bold text-center transition-colors no-underline"
                  >
                    Call Helpline
                  </a>
                </div>
              </div>
            </div>

            {/* Official Email */}
            <div className="pt-1">
              <a
                href={`mailto:${whatsappConfig.officialEmail}`}
                data-testid="footer-official-email-link"
                className="inline-flex items-center gap-2.5 bg-slate-800/80 hover:bg-slate-800 px-3.5 py-2 rounded-lg border border-slate-700/80 hover:border-[#00A896]/60 transition-colors text-xs group no-underline"
              >
                <Mail className="w-4 h-4 text-[#00A896] shrink-0" />
                <span>
                  <span className="text-slate-400 mr-1.5">Email:</span>
                  <span className="font-semibold text-white group-hover:text-[#2DD4BF] transition-colors">
                    {whatsappConfig.officialEmail}
                  </span>
                </span>
              </a>
            </div>
          </div>

          {/* 2 & 3. Compact 2-Column Mobile Footer Links (Explore + About & Legal side-by-side on mobile) */}
          <div className="lg:col-span-2 grid grid-cols-2 gap-4 pt-1">
            {/* Explore */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Explore
              </h4>
              <ul className="space-y-2 text-xs">
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('universities')}
                    className="hover:text-orange-400 transition-colors cursor-pointer text-left"
                  >
                    Explore Universities
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('compare')}
                    className="hover:text-orange-400 transition-colors cursor-pointer text-left"
                  >
                    Compare Universities
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('scholarships')}
                    className="hover:text-orange-400 transition-colors cursor-pointer text-left"
                  >
                    Explore Scholarships
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('unimatch')}
                    className="text-orange-400 font-semibold hover:text-orange-300 transition-colors cursor-pointer text-left"
                  >
                    Try with Match (UniMatch)
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('connect')}
                    className="hover:text-orange-400 transition-colors cursor-pointer text-left"
                  >
                    Connect with Students
                  </button>
                </li>
              </ul>
            </div>

            {/* About & Legal */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                About &amp; Legal
              </h4>
              <ul className="space-y-2 text-xs">
                <li>
                  <button
                    type="button"
                    onClick={() => handleNav('about')}
                    className="hover:text-white transition-colors cursor-pointer font-semibold text-orange-300 text-left"
                  >
                    About UniKhoj &amp; Student Support
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('contact')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Contact Advisory Desks
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('disclaimer')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Regulatory Disclaimer
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('privacy')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('terms')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Terms &amp; Conditions
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Clean concise disclaimer */}
        <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-[11px] text-slate-400 leading-relaxed">
          <strong>Notice:</strong> UniKhoj is an educational guidance &amp; university discovery platform. All fee structures and scholarship criteria are verified from public registrar releases. University admission decisions remain under the sole jurisdiction of the respective institution.
        </div>

        {/* Bottom Bar with Official 6-Platform Social Media Row */}
        <div
          data-testid="footer-bottom-bar"
          className="pt-4 border-t border-slate-800/80 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-400"
        >
          <div className="text-center md:text-left">
            © {new Date().getFullYear()} UniKhoj · Built for Nepali students comparing universities across India and beyond.
          </div>

          <SocialLinksRow
            variant="dark"
            label="Follow UniKhoj on social media"
            className="justify-center md:justify-end"
          />
        </div>
      </div>
    </footer>
  );
};
