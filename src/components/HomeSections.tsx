import React, { useState } from 'react';
import { 
  ArrowRight, 
  Star, 
  ShieldCheck, 
  ChevronRight,
  MessageCircle,
  Phone,
  Mail,
  Pencil,
  RotateCcw,
  CheckCircle2,
  X
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import { 
  getNewStudentWhatsAppUrl, 
  cleanPhoneDigits,
  DEFAULT_NEW_STUDENT_PHONE,
  DEFAULT_EXISTING_STUDENT_PHONE,
  DEFAULT_OFFICIAL_EMAIL
} from '../config/business.ts';
import { SocialLinksRow } from './SocialLinksRow.tsx';

export const HowItWorksSection: React.FC = () => {
  const { setActiveTab } = useUniKhoj();

  const steps = [
    {
      num: '01',
      title: 'Discover & Smart Match',
      desc: 'Browse verified Indian universities or use UniMatch to analyze your Class 12 NEB percentage and annual budget in INR.',
      badge: 'Step 1'
    },
    {
      num: '02',
      title: 'Compare & Connect with Seniors',
      desc: 'Evaluate side-by-side fee matrices and chat with verified Nepali seniors studying at the campus regarding hostel food, life, and teachers.',
      badge: 'Step 2'
    },
    {
      num: '03',
      title: 'Get Free Admission & Visa Guidance',
      desc: 'Submit your pre-admission inquiry with your document checklist. Receive counselor support for provisional offers and TU equivalence.',
      badge: 'Step 3'
    }
  ];

  return (
    <section className="py-6 sm:py-10 bg-white border-y border-slate-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-5 sm:space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-1.5">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 uppercase tracking-wider">
            Clear, Transparent Process
          </span>
          <h2 className="text-lg sm:text-2xl font-extrabold text-[#0B2545] font-display">
            How UniKhoj Works in Three Simple Steps
          </h2>
          <p className="text-[11px] sm:text-sm text-slate-600">
            From your hometown in Nepal to your first day in an Indian university lecture hall—we walk beside you every step of the way.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5">
          {steps.map((st) => (
            <div 
              key={st.num}
              className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-orange-300 transition-all space-y-2 sm:space-y-3 relative group"
            >
              <div className="flex items-center justify-between">
                <span className="text-2xl font-extrabold font-display text-orange-500">
                  {st.num}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200">
                  {st.badge}
                </span>
              </div>

              <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-blue-900 transition-colors">
                {st.title}
              </h3>

              <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
                {st.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={() => setActiveTab('unimatch')}
            className="px-5 py-2 sm:px-6 sm:py-2.5 rounded-xl bg-[#0B2545] hover:bg-[#1E3A8A] text-white text-xs sm:text-sm font-bold shadow-md inline-flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <span>Start with UniMatch Smart Finder</span>
            <ArrowRight className="w-3.5 h-3.5 text-orange-400" />
          </button>
        </div>
      </div>
    </section>
  );
};

export const PopularCoursesSection: React.FC<{ onSelectCourse: (stream: string) => void }> = ({ onSelectCourse }) => {
  const { setActiveTab } = useUniKhoj();

  const courses = [
    { name: 'B.Tech in Computer Science & AI', count: '14+ Universities', stream: 'Engineering & Tech', icon: '💻' },
    { name: 'B.Sc Nursing (INC Approved)', count: '9+ Universities', stream: 'Medicine & Health', icon: '🩺' },
    { name: 'Bachelor of Business Administration (BBA)', count: '18+ Universities', stream: 'Management', icon: '📈' },
    { name: 'Bachelor of Computer Applications (BCA)', count: '12+ Universities', stream: 'Engineering & Tech', icon: '⚡' },
    { name: 'Bachelor of Pharmacy (B.Pharm)', count: '8+ Universities', stream: 'Medicine & Health', icon: '💊' },
    { name: 'B.A. LL.B. (5-Year Integrated Law)', count: '6+ Universities', stream: 'Law & Humanities', icon: '⚖️' }
  ];

  return (
    <section className="py-5 sm:py-9 bg-slate-50">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-[10px] sm:text-xs font-bold text-orange-600 uppercase tracking-wider">
              Trending for 2026 Admissions
            </span>
            <h2 className="text-base sm:text-2xl font-extrabold text-[#0B2545] font-display mt-0.5">
              Popular Programs for Nepali Students
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('universities')}
            className="text-[11px] sm:text-xs font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1 self-start sm:self-auto cursor-pointer"
          >
            <span>View All Degrees</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
          {courses.map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                onSelectCourse(item.stream);
                setActiveTab('universities');
              }}
              className="p-3.5 rounded-2xl bg-white border border-slate-200 hover:border-orange-400 hover:shadow-md transition-all text-left flex flex-col justify-between space-y-2.5 group cursor-pointer"
            >
              <span className="text-xl">{item.icon}</span>
              <div>
                <h3 className="font-bold text-slate-900 text-xs leading-snug group-hover:text-orange-600 transition-colors">
                  {item.name}
                </h3>
                <span className="text-[10px] text-slate-500 block mt-1">
                  {item.count}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

export const AboutAndSupportSection: React.FC = () => {
  const { isAdmin, whatsappConfig, updateWhatsappConfig, resetWhatsappConfig } = useUniKhoj();
  const [isEditingNumbers, setIsEditingNumbers] = useState(false);
  const [newStudentInput, setNewStudentInput] = useState(whatsappConfig.newStudentPhone);
  const [existingStudentInput, setExistingStudentInput] = useState(whatsappConfig.existingStudentPhone);
  const [emailInput, setEmailInput] = useState(whatsappConfig.officialEmail);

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
  const directTelUrl = `tel:+${cleanPhoneDigits(whatsappConfig.existingStudentPhone, '9779805007407')}`;

  const highlights = [
    {
      title: 'Transparent fee & course comparisons',
      desc: 'Compare annual tuition, hostel, and mess costs side by side in INR and NPR before you commit.'
    },
    {
      title: 'Verified scholarship guidance',
      desc: 'Track real government, embassy (COMPEX, ICCR), and university merit waivers with live deadlines.'
    },
    {
      title: 'Direct student-to-student insights',
      desc: 'Hear directly from seniors on campus about hostels, academics, and settling into a new city.'
    },
    {
      title: 'End-to-end admission support',
      desc: 'From shortlisting and document checks to MoEST NOC and TU equivalence—with zero hidden fees.'
    }
  ];

  return (
    <section
      id="about-student-support"
      data-testid="home-about-section"
      className="py-8 sm:py-10 bg-white border-t border-slate-200"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Compact Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="text-lg sm:text-xl font-bold text-[#0B2545] tracking-tight">
              About UniKhoj
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              UniKhoj helps students discover and compare universities transparently, check genuine scholarship options, connect with real students, and apply without confusion or hidden fees.
            </p>
          </div>

          {isAdmin && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openEditor}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-slate-600" />
                <span>Edit Contacts</span>
              </button>
              <button
                type="button"
                onClick={resetWhatsappConfig}
                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                title="Reset contact details to default"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          )}
        </div>

        {/* Admin Inline Editor */}
        {isAdmin && isEditingNumbers && (
          <form onSubmit={handleSaveNumbers} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">
                Edit Official Contact Details
              </span>
              <button
                type="button"
                onClick={() => setIsEditingNumbers(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-white cursor-pointer"
                aria-label="Close contact editor"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Admission WhatsApp *</label>
                <input
                  type="text"
                  required
                  value={newStudentInput}
                  onChange={(e) => setNewStudentInput(e.target.value)}
                  placeholder={DEFAULT_NEW_STUDENT_PHONE}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Support Phone *</label>
                <input
                  type="text"
                  required
                  value={existingStudentInput}
                  onChange={(e) => setExistingStudentInput(e.target.value)}
                  placeholder={DEFAULT_EXISTING_STUDENT_PHONE}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Official Email *</label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder={DEFAULT_OFFICIAL_EMAIL}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingNumbers(false)}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#0B2545] hover:bg-[#1E3A8A] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>
          </form>
        )}

        {/* 4 Concrete Highlights — clean hairline grid, no nested heavy cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4 pt-5 border-t border-slate-200">
          {highlights.map((item) => (
            <div key={item.title} className="space-y-1">
              <h3 className="text-xs font-semibold text-[#0B2545]">
                {item.title}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Direct Contact Strip + Official 6 Social Logos */}
        <div className="pt-5 border-t border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs">
            <a
              href={`mailto:${whatsappConfig.officialEmail}`}
              data-testid="home-about-email-link"
              className="inline-flex items-center gap-2 text-slate-800 hover:text-[#00A896] font-medium transition-colors no-underline"
            >
              <Mail className="w-4 h-4 text-slate-400 shrink-0" />
              <span>{whatsappConfig.officialEmail}</span>
            </a>

            <a
              href={newStudentWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="home-about-whatsapp-link"
              className="inline-flex items-center gap-2 text-slate-800 hover:text-[#16a34a] font-medium transition-colors no-underline"
            >
              <MessageCircle className="w-4 h-4 text-[#16a34a] shrink-0" />
              <span>WhatsApp: {whatsappConfig.newStudentPhone}</span>
            </a>

            <a
              href={directTelUrl}
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-[#0B2545] font-medium transition-colors no-underline"
            >
              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Call</span>
            </a>

            <span className="text-slate-400">Birgunj, Nepal</span>
          </div>

          <SocialLinksRow variant="light" label="UniKhoj official social profiles" />
        </div>
      </div>
    </section>
  );
};

export const TestimonialsSection: React.FC = () => {
  const testimonials = [
    {
      name: 'Prajwol Khadka',
      from: 'Pokhara, Kaski',
      studyAt: 'MAHE Manipal — B.Tech CSE (3rd Year)',
      quote: 'UniKhoj saved our family from paying arbitrary consultancy commission fees. They showed us the real fee structure in INR, guided us through the SAARC waiver, and even connected me with seniors from Pokhara before I flew!',
      rating: 5,
      avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&q=80'
    },
    {
      name: 'Samikshya Adhikari',
      from: 'Bharatpur, Chitwan',
      studyAt: 'Sharda University — B.Sc Nursing (Final Year)',
      quote: 'Being a girl travelling outside Nepal for the first time, my parents were nervous about hostel security and food. UniKhoj helped us check hostel photos, connected us with the Nepali student association, and verified clinical hospital shifts.',
      rating: 5,
      avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&q=80'
    },
    {
      name: 'Rabin Shrestha',
      from: 'Birgunj, Parsa',
      studyAt: 'Chandigarh University — BBA (2nd Year)',
      quote: 'UniMatch accurately calculated my CUCET scholarship bracket. My tuition was reduced by 40% based on my NEB 81% result. UniKhoj is truly a trustworthy digital platform for all Nepali brothers and sisters.',
      rating: 5,
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&q=80'
    }
  ];

  return (
    <section className="py-10 sm:py-14 bg-white border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
            Student Stories
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B2545] font-display">
            Loved by Nepali Students Across India
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Read authentic experiences from students who used UniKhoj to find their right university and scholarships.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {testimonials.map((t, idx) => (
            <div 
              key={idx}
              className="p-5 rounded-3xl bg-slate-50/70 border border-slate-200 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2.5">
                <div className="flex text-amber-400 gap-0.5">
                  {Array.from({ length: t.rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <p className="text-xs sm:text-sm text-slate-700 italic leading-relaxed">
                  "{t.quote}"
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200/80 flex items-center gap-3">
                <img
                  src={t.avatar}
                  alt={t.name}
                  loading="lazy"
                  decoding="async"
                  className="w-10 h-10 rounded-full object-cover border border-slate-300"
                />
                <div>
                  <h4 className="font-bold text-slate-900 text-xs sm:text-sm">{t.name}</h4>
                  <div className="text-[11px] text-orange-600 font-semibold">{t.from}</div>
                  <div className="text-[10px] text-slate-500">{t.studyAt}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
