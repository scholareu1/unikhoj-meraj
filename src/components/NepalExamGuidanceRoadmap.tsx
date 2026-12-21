import React, { useState } from 'react';
import {
  FileCheck2,
  ShieldCheck,
  Award,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Sparkles
} from 'lucide-react';

interface NepalExamGuidanceRoadmapProps {
  defaultExpanded?: boolean;
  selectedDegree?: string;
  compactMobile?: boolean;
}

export const NepalExamGuidanceRoadmap: React.FC<NepalExamGuidanceRoadmapProps> = ({
  defaultExpanded = false,
  selectedDegree,
  compactMobile = true
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  return (
    <section
      data-testid="nepal-exam-guidance-roadmap"
      aria-label="Nepal Exam and Admission Guidance Roadmap"
      className="glass-directory-plate rounded-2xl p-2.5 sm:p-4 overflow-hidden transition-all"
    >
      {/* Subtle diagonal upper-half glass sheen */}
      <div className="glass-directory-sheen" aria-hidden="true" />

      <div className="relative z-10 space-y-2.5 sm:space-y-3">
        {/* Compact Header Row with Quick Status Pills & Expandable Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4 text-[#0d9488]" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="text-xs sm:text-sm font-extrabold text-[#0B2545] tracking-tight">
                  🇳🇵 Nepal Exam &amp; Admission Guidance Roadmap
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold bg-emerald-500/15 text-emerald-800 border border-emerald-400/40">
                  <Sparkles className="w-2.5 h-2.5 text-emerald-600" />
                  <span>Direct Merit &amp; Council Verified</span>
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-slate-600 leading-tight mt-0.5">
                NEB (+2) direct merit rules, NEC/NMC/NPC/NNC council equivalence &amp; online MoEST NOC checklist
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="toggle-nepal-guidance-btn"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="glass-tactile-chip px-2.5 py-1 rounded-xl text-[10px] sm:text-xs font-bold text-[#0B2545] hover:text-[#0d9488] flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>{isExpanded ? 'Hide Details' : 'Show Extended Guidance'}</span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5 text-[#0d9488]" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-[#0d9488]" />
            )}
          </button>
        </div>

        {/* 3 Compact, Icon-Badged Frosted Mini-Cards (Always Scannable) */}
        <div
          className={`grid grid-cols-1 md:grid-cols-3 gap-2 sm:gap-2.5 ${
            compactMobile && !isExpanded ? 'hidden sm:grid' : 'grid'
          }`}
        >
          {/* Card 1: NEB (+2) & Entrance Exam Rule */}
          <div
            data-testid="guidance-pillar-exam"
            className="glass-search-mini-card rounded-xl p-2.5 sm:p-3 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="w-6 h-6 rounded-lg bg-teal-500/15 border border-teal-400/30 flex items-center justify-center text-[#0d9488] shrink-0">
                  <FileCheck2 className="w-3.5 h-3.5" />
                </span>
                <span className="text-[11px] sm:text-xs font-extrabold text-[#0B2545]">
                  1. NEB (+2) &amp; Entrance Rule
                </span>
              </div>
              <span className="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold bg-emerald-500/15 text-emerald-800 border border-emerald-400/35 shrink-0">
                No JEE/CUET Required*
              </span>
            </div>

            <p className="text-[10px] sm:text-[11px] text-slate-700 leading-snug">
              <strong>Direct SAARC Merit Quota:</strong> Private &amp; NAAC A+ Deemed Indian universities admit Nepali students directly on <strong>NEB (+2) GPA / Percentage</strong> for B.Tech, BBA, BCA, B.Pharm &amp; B.Sc Nursing.
            </p>

            <div className="flex flex-wrap gap-1 pt-0.5">
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-white/75 text-slate-800 border border-white">
                ✓ Direct Merit: B.Tech / BBA / BCA
              </span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/15 text-amber-900 border border-amber-400/30">
                ⚡ JEE / NEET: Only for IIT/NIT &amp; MBBS
              </span>
            </div>
          </div>

          {/* Card 2: Nepal Council Equivalence */}
          <div
            data-testid="guidance-pillar-council"
            className="glass-search-mini-card rounded-xl p-2.5 sm:p-3 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="w-6 h-6 rounded-lg bg-blue-500/15 border border-blue-400/30 flex items-center justify-center text-blue-700 shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </span>
                <span className="text-[11px] sm:text-xs font-extrabold text-[#0B2545]">
                  2. Nepal Council Equivalence
                </span>
              </div>
              <span className="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold bg-blue-500/15 text-blue-800 border border-blue-400/35 shrink-0">
                TU CDC Verified
              </span>
            </div>

            <p className="text-[10px] sm:text-[11px] text-slate-700 leading-snug">
              Every listed university is pre-screened for <strong>Tribhuvan University (TU) Equivalence</strong> and Nepal professional licensing exams:
            </p>

            {/* Compact Status Pills for NEC, NMC, NPC, NNC */}
            <div className="flex flex-wrap gap-1 pt-0.5">
              {[
                { code: 'NEC', desc: 'Engineering (AICTE)', active: selectedDegree?.includes('B.Tech') },
                { code: 'NMC', desc: 'Medical (NMC India)', active: selectedDegree?.includes('MBBS') },
                { code: 'NPC', desc: 'Pharmacy (PCI)', active: selectedDegree?.includes('Pharm') },
                { code: 'NNC', desc: 'Nursing (INC)', active: selectedDegree?.includes('Nursing') }
              ].map((pill) => (
                <span
                  key={pill.code}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold border ${
                    pill.active
                      ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                      : 'bg-white/80 text-[#0B2545] border-white/95'
                  }`}
                >
                  <CheckCircle2 className={`w-2.5 h-2.5 ${pill.active ? 'text-white' : 'text-emerald-600'}`} />
                  <span>{pill.code}: {pill.desc}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Card 3: MoEST NOC & Scholarship Waivers */}
          <div
            data-testid="guidance-pillar-noc"
            className="glass-search-mini-card rounded-xl p-2.5 sm:p-3 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="w-6 h-6 rounded-lg bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-700 shrink-0">
                  <Award className="w-3.5 h-3.5" />
                </span>
                <span className="text-[11px] sm:text-xs font-extrabold text-[#0B2545]">
                  3. MoEST NOC &amp; Waivers
                </span>
              </div>
              <span className="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold bg-amber-500/15 text-amber-900 border border-amber-400/35 shrink-0">
                20%–50% SAARC Waiver
              </span>
            </div>

            <p className="text-[10px] sm:text-[11px] text-slate-700 leading-snug">
              Apply online at <strong>noc.moest.gov.np</strong> with your Offer Letter, NEB +2 Transcript &amp; Citizenship for bank INR transfer &amp; council exam registration.
            </p>

            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-white/80 text-slate-800 border border-white">
                ✓ 1950 Treaty: No Visa Needed
              </span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/15 text-emerald-900 border border-emerald-400/30">
                ✓ COMPEX / ICCR / SAARC Quota
              </span>
            </div>
          </div>
        </div>

        {/* Mobile Collapsed Quick-Pill Bar (Visible on mobile when collapsed so it takes minimal height) */}
        {compactMobile && !isExpanded && (
          <div className="flex sm:hidden flex-wrap items-center gap-1.5 pt-0.5">
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-white/75 text-[#0B2545] border border-white/90">
              ✓ Direct NEB +2 Merit (No JEE/CUET)
            </span>
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-teal-500/15 text-teal-900 border border-teal-400/35">
              ✓ NEC • NMC • NPC • NNC • TU Verified
            </span>
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-500/15 text-amber-900 border border-amber-400/35">
              ✓ Online NOC (noc.moest.gov.np)
            </span>
          </div>
        )}

        {/* Extended Guidance Drawer (Toggled via "Show Extended Guidance" / "Hide Details") */}
        {isExpanded && (
          <div
            data-testid="nepal-guidance-extended-details"
            className="pt-2 border-t border-white/60 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[10px] sm:text-[11px] text-slate-700 animate-fadeIn"
          >
            <div className="p-2 rounded-xl bg-white/55 border border-white/85 space-y-0.5">
              <div className="font-extrabold text-[#0B2545]">Step 1: Provisional Offer Letter</div>
              <p className="leading-snug text-slate-600">
                Submit NEB Class 12 grades &amp; Citizenship to receive your verified SAARC fee waiver offer letter within 24–48 hrs.
              </p>
            </div>
            <div className="p-2 rounded-xl bg-white/55 border border-white/85 space-y-0.5">
              <div className="font-extrabold text-[#0B2545] flex items-center justify-between">
                <span>Step 2: Online MoEST NOC</span>
                <a
                  href="https://noc.moest.gov.np"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 text-[#0d9488] font-bold hover:underline"
                >
                  <span>noc.moest.gov.np</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
              <p className="leading-snug text-slate-600">
                Upload offer letter + transcript on the Ministry portal (NPR 2,000 fee) for official NOC &amp; Nepal Rastra Bank INR draft.
              </p>
            </div>
            <div className="p-2 rounded-xl bg-white/55 border border-white/85 space-y-0.5">
              <div className="font-extrabold text-[#0B2545]">Step 3: Campus Arrival &amp; Equivalence</div>
              <p className="leading-snug text-slate-600">
                Travel visa-free with original Citizenship/Passport. AIU + UGC/AICTE/INC/PCI approvals guarantee TU CDC equivalence.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
