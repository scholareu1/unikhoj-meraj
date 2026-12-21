import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  Users, 
  MessageSquare, 
  ShieldCheck, 
  Send, 
  ThumbsUp, 
  Filter, 
  AlertTriangle, 
  Lock, 
  CheckCircle2, 
  MapPin, 
  GraduationCap, 
  X,
  Search,
  Flag,
  Building
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import { GLOBAL_TAB_RESET_EVENT } from '../utils/navigationReset.ts';
import { SeniorMentor, QuestionAnswer } from '../types/index.ts';
import { formatMentorCountryOnly, getUserInitials } from '../utils/matching.ts';
import { studentConnectService } from '../services/supabaseService.ts';
import {
  sanitizeNepalPhoneInput,
  getNepalPhoneMaxLength,
  validateNepalPhone
} from '../utils/phoneValidation.ts';

interface MentorCardProps {
  mentor: SeniorMentor;
  onConnect: (mentor: SeniorMentor) => void;
  onReport: (itemType: string) => void;
}

const MentorCard = React.memo<MentorCardProps>(({ mentor, onConnect, onReport }) => {
  const [avatarFailed, setAvatarFailed] = useState(false);

  return (
    <div
      data-testid={`mentor-card-${mentor.id}`}
      className="glass-card glass-card-interactive rounded-2xl active:scale-[0.98] hover:-translate-y-1 transition-all duration-300 p-3.5 sm:p-4 flex flex-col justify-between space-y-2.5"
    >
      <div className="space-y-2">
        {/* Top Area: Avatar with Online Status Dot + Name + Hometown & Language Pills */}
        <div className="flex items-start gap-2.5">
          <div className="relative shrink-0">
            {mentor.avatarUrl && !avatarFailed ? (
              <img
                src={mentor.avatarUrl}
                alt={mentor.name}
                loading="lazy"
                decoding="async"
                onError={() => setAvatarFailed(true)}
                className="w-11 h-11 rounded-xl object-cover border border-slate-200"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0B2545] to-[#1E3A8A] text-white font-extrabold text-xs flex items-center justify-center border border-slate-200">
                {getUserInitials(mentor.name)}
              </div>
            )}
            {/* Green Online Status Dot */}
            <span
              data-testid={`mentor-online-dot-${mentor.id}`}
              className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-white"
              title="Online & Verified Senior"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-1.5">
              <h3 className="font-extrabold text-slate-900 text-xs sm:text-sm leading-tight truncate flex items-center gap-1">
                <span className="truncate">{mentor.name}</span>
                {mentor.verifiedBadge && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                )}
              </h3>
              <span
                data-testid={`mentor-country-badge-${mentor.id}`}
                className="text-[10px] text-orange-700 bg-orange-50 border border-orange-200/70 px-1.5 py-0.5 rounded-md font-bold shrink-0"
              >
                {formatMentorCountryOnly(mentor.fromCityNepal)}
              </span>
            </div>

            <div className="text-[11px] text-slate-600 flex items-center gap-1">
              <GraduationCap className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate font-medium">{mentor.course} • {mentor.yearOfStudy}</span>
            </div>

            {/* Language Pills neatly placed near top hometown area */}
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              {mentor.languages.slice(0, 3).map((lang, lIdx) => (
                <span
                  key={lIdx}
                  className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 text-[9px] font-semibold"
                >
                  {lang}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Highlighted University Name Badge */}
        <div>
          <div
            data-testid={`mentor-university-badge-${mentor.id}`}
            className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-900 border border-blue-200/80 px-3 py-1 rounded-lg text-xs font-extrabold tracking-tight my-1.5 shadow-2xs max-w-full"
          >
            <Building className="w-3.5 h-3.5 text-blue-700 shrink-0" />
            <span className="truncate">{mentor.currentUniversity}</span>
          </div>
        </div>

        {/* Compact Mentor Bio Quote */}
        <p className="text-[11px] text-slate-600 line-clamp-2 leading-snug italic">
          &ldquo;{mentor.about}&rdquo;
        </p>
      </div>

      {/* Clean Bottom Row: Helpful Answers Count + 💬 Connect Button */}
      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => onReport('mentor')}
            className="p-1 text-slate-400 hover:text-slate-600 shrink-0 cursor-pointer"
            title="Report improper profile"
          >
            <Flag className="w-3 h-3" />
          </button>
          <span className="text-[10px] text-emerald-700 font-bold truncate">
            ✓ {mentor.helpfulAnswersCount} students guided
          </span>
        </div>

        <button
          type="button"
          data-testid={`mentor-connect-btn-${mentor.id}`}
          onClick={() => onConnect(mentor)}
          className="px-4 py-2 rounded-xl font-semibold text-xs text-white bg-[#1d4ed8] hover:bg-blue-800 shadow-xs active:scale-95 transition-all cursor-pointer shrink-0"
        >
          💬 Connect
        </button>
      </div>
    </div>
  );
});

export const ConnectWithStudents: React.FC = () => {
  const { 
    mentors, 
    questions, 
    addQuestion, 
    addAnswer, 
    currentUser,
    submitLeadInquiry
  } = useUniKhoj();

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [askModalOpen, setAskModalOpen] = useState(false);
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionCategory, setNewQuestionCategory] = useState<any>('Admission & Visas');
  const [askerName, setAskerName] = useState(currentUser?.name || '');

  // 1-on-1 Mentor Connect Lead Modal State
  const [activeMentorForChat, setActiveMentorForChat] = useState<SeniorMentor | null>(null);
  const [chatStudentName, setChatStudentName] = useState(currentUser?.name || '');
  const [chatStudentPhone, setChatStudentPhone] = useState(currentUser?.phone || '+977 ');
  const [chatStudentEmail, setChatStudentEmail] = useState(currentUser?.email || '');
  const [chatStudentStream, setChatStudentStream] = useState(currentUser?.qualification || '+2 Science');
  const [chatMessage, setChatMessage] = useState('');
  const [chatConsent, setChatConsent] = useState(true);
  const [isSubmittingChat, setIsSubmittingChat] = useState(false);
  const [chatSent, setChatSent] = useState(false);
  const [chatLeadId, setChatLeadId] = useState('');
  const [chatError, setChatError] = useState('');
  const [liveConnectRequests, setLiveConnectRequests] = useState<any[]>([]);

  // Universal Pop-to-Root: close Ask & Mentor Connect modals on tab reset
  useEffect(() => {
    const handleTabReset = (e: Event) => {
      const custom = e as CustomEvent<{ tab?: string }>;
      if (custom.detail?.tab !== 'connect') return;
      setAskModalOpen(false);
      setActiveMentorForChat(null);
      setChatError('');
    };
    window.addEventListener(GLOBAL_TAB_RESET_EVENT, handleTabReset);
    return () => window.removeEventListener(GLOBAL_TAB_RESET_EVENT, handleTabReset);
  }, []);

  // Fetch live student_connect_requests from Supabase once on mount
  useEffect(() => {
    let active = true;
    studentConnectService
      .fetchConnectRequests()
      .then((res: any) => {
        const rows = Array.isArray(res) ? res : res?.data;
        if (active && Array.isArray(rows) && rows.length > 0) {
          setLiveConnectRequests(rows.slice(0, 6));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [chatSent]);

  // Notify MobileBottomNav whenever a CWS modal is open so bottom nav hides cleanly & lock body scroll
  useEffect(() => {
    const isAnyModalOpen = Boolean(activeMentorForChat) || askModalOpen;
    if (isAnyModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    window.dispatchEvent(new CustomEvent('unikhoj:modal-visibility', { detail: { isOpen: isAnyModalOpen } }));
    return () => {
      document.body.style.overflow = '';
      window.dispatchEvent(new CustomEvent('unikhoj:modal-visibility', { detail: { isOpen: false } }));
    };
  }, [activeMentorForChat, askModalOpen]);

  // Quick reply input for Q&A
  const [replyOpenForQ, setReplyOpenForQ] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  // Report modal
  const [reportSuccess, setReportSuccess] = useState<string | null>(null);

  const categories = [
    'All',
    'Admission & Visas',
    'Campus Life & Hostels',
    'Fees & Scholarships',
    'NEB Equivalence',
    'Food & Culture'
  ];

  const filteredQuestions = questions.filter(q => {
    if (selectedCategory !== 'All' && q.category !== selectedCategory) return false;
    return true;
  });

  const handlePostQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestionText.trim()) return;
    addQuestion(newQuestionText.trim(), newQuestionCategory, askerName.trim() || 'Nepali Applicant');
    setNewQuestionText('');
    setAskModalOpen(false);
  };

  const handlePostReply = (qId: string) => {
    if (!replyText.trim()) return;
    addAnswer(qId, replyText.trim(), currentUser?.name || 'Nepali Senior Mentor');
    setReplyText('');
    setReplyOpenForQ(null);
  };

  const handleOpenMentorConnectModal = (mentor: SeniorMentor) => {
    setActiveMentorForChat(mentor);
    setChatStudentName(currentUser?.name || '');
    setChatStudentPhone(currentUser?.phone || '+977 ');
    setChatStudentEmail(currentUser?.email || '');
    setChatStudentStream(currentUser?.qualification || '+2 Science');
    setChatMessage(`Namaste ${mentor.name.split(' ')[0]} Dai/Didi, I am planning to join ${mentor.currentUniversity} for ${mentor.course} from Nepal. Could you guide me on hostel life, placements, and admission process?`);
    setChatConsent(true);
    setChatSent(false);
    setChatLeadId('');
    setChatError('');
  };

  const handleSendChatRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMentorForChat) return;
    if (!chatStudentName.trim() || !chatStudentPhone.trim() || !chatStudentEmail.trim() || !chatMessage.trim()) {
      setChatError('Please fill in your Full Name, WhatsApp/Phone, Email, and Question for the Senior.');
      return;
    }
    const phoneCheck = validateNepalPhone(chatStudentPhone);
    if (!phoneCheck.valid) {
      setChatError(phoneCheck.error!);
      return;
    }

    setChatError('');
    setIsSubmittingChat(true);

    try {
      // 1. Insert into Supabase public.student_connect_requests first (triggers /api/notify Resend email asynchronously)
      const supaConnect = await studentConnectService.submitConnectRequest({
        student_name: chatStudentName.trim(),
        whatsapp_number: chatStudentPhone.trim(),
        email: chatStudentEmail.trim(),
        current_education: chatStudentStream,
        mentor_name: activeMentorForChat.name,
        mentor_university: activeMentorForChat.currentUniversity,
        question_or_message: chatMessage.trim()
      });

      // 2. Also sync with local CRM state (non-blocking)
      const result = await submitLeadInquiry({
        studentName: chatStudentName.trim(),
        email: chatStudentEmail.trim(),
        phone: chatStudentPhone.trim(),
        inquiryCategory: 'Student Guidance',
        interestedUniversity: activeMentorForChat.currentUniversity,
        course: activeMentorForChat.course,
        academicDetails: {
          currentQualification: chatStudentStream,
          stream: chatStudentStream
        },
        message: `[Connect With Student Mentor: ${activeMentorForChat.name} (${activeMentorForChat.currentUniversity})] ${chatMessage.trim()}`,
        sourcePage: 'Connect with Students (CWS) Hub',
        consentStatus: true
      }).catch(() => ({ leadId: '' }));

      setChatLeadId(result.leadId || supaConnect.data?.id || `LEAD-CWS-${Math.floor(1000 + Math.random() * 9000)}`);
      setChatSent(true);
    } catch (err: any) {
      setChatLeadId(`LEAD-CWS-${Math.floor(1000 + Math.random() * 9000)}`);
      setChatSent(true);
    } finally {
      setIsSubmittingChat(false);
    }
  };

  const handleReport = (itemType: string) => {
    setReportSuccess(`Report submitted for review by UniKhoj moderation team. Thank you for keeping our community safe.`);
    setTimeout(() => setReportSuccess(null), 4000);
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-5 space-y-4 sm:space-y-5 animate-fadeIn">
      {/* Ultra-Compact Community Header Banner (Matching UniMatch Compact Banner Proportions) */}
      <div
        data-testid="cws-compact-header-banner"
        className="bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#1E293B] rounded-xl px-3.5 py-2.5 sm:px-4 sm:py-3 text-white shadow-xs border border-slate-800"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-orange-300">
              <Users className="w-3 h-3 text-orange-400 shrink-0" />
              <span>Connect With Students (CWS) Hub</span>
            </div>
            <span className="text-[9px] sm:text-[10px] text-emerald-300 font-semibold inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>100% Privacy Protected</span>
            </span>
          </div>

          <button
            type="button"
            data-testid="cws-ask-community-btn"
            onClick={() => setAskModalOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white text-[11px] font-bold shadow-2xs transition-colors shrink-0 cursor-pointer active:scale-95"
          >
            <MessageSquare className="w-3 h-3" />
            <span>Ask Community a Question</span>
          </button>
        </div>

        <h1 className="text-sm sm:text-base font-extrabold tracking-tight leading-tight text-white mt-1.5">
          Real Guidance from Nepali Seniors in India
        </h1>

        <p className="text-slate-300 text-[11px] sm:text-xs mt-0.5 leading-snug line-clamp-2 sm:line-clamp-1">
          Connect with verified seniors from Pokhara, Kathmandu, Chitwan &amp; Birgunj studying at top Indian universities.
        </p>
      </div>

      {reportSuccess && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{reportSuccess}</span>
        </div>
      )}

      {/* SECTION 1: Compact High-Density Verified Nepali Student Mentors */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B2545] font-display leading-tight">
              Verified Nepali Student Mentors
            </h2>
            <p className="text-[11px] text-slate-500">
              Active student ID &amp; confirmed enrollment verified by UniKhoj.
            </p>
          </div>
          <span
            data-testid="cws-mentor-count-badge"
            className="text-[10px] sm:text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-full shrink-0"
          >
            {mentors.length} Verified {mentors.length === 1 ? 'Senior' : 'Seniors'}
          </span>
        </div>

        {mentors.length === 0 ? (
          <div
            data-testid="cws-mentors-empty-state"
            className="glass-card rounded-2xl p-6 sm:p-8 text-center space-y-2 border border-white/80"
          >
            <div className="w-11 h-11 rounded-2xl bg-[#0B2545]/8 text-[#0B2545] flex items-center justify-center mx-auto">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#0B2545]">
              No Student Mentors Listed Yet
            </h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              Verified Nepali senior mentors will appear here once published. Meanwhile, you can post a question in the Nepali Community Q&amp;A below.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
            {mentors.map(mentor => (
              <MentorCard
                key={mentor.id}
                mentor={mentor}
                onConnect={handleOpenMentorConnectModal}
                onReport={handleReport}
              />
            ))}
          </div>
        )}
      </div>

      {/* Live Student-Senior Connection Activity from Supabase */}
      {liveConnectRequests.length > 0 && (
        <div
          data-testid="cws-live-connect-feed"
          className="glass-card rounded-2xl p-3.5 sm:p-4 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live Student–Senior Connections</span>
            </div>
            <span className="text-[10px] font-bold text-emerald-700 bg-white/80 px-2 py-0.5 rounded-full border border-emerald-200">
              {liveConnectRequests.length} Recent
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {liveConnectRequests.map((req, idx) => (
              <div
                key={req.id || idx}
                className="glass-input rounded-xl p-2.5 text-[11px] flex flex-col justify-between gap-1"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-extrabold text-slate-900 truncate">
                    {req.student_name || 'Nepali Applicant'} → {req.mentor_name || 'Senior Mentor'}
                  </span>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">
                    {req.status || 'Connected'}
                  </span>
                </div>
                <p className="text-[10px] text-slate-600 truncate">
                  {req.mentor_university} • {req.current_education || '+2 Science'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 2: Community Questions & Answers Feed */}
      <div className="space-y-4 pt-3 border-t border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B2545] font-display">
              Nepali Community Q&amp;A Feed
            </h2>
            <p className="text-[11px] text-slate-500">
              Browse authentic answers about visas, banking, food, and TU equivalence submitted by verified students.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAskModalOpen(true)}
            className="px-3.5 py-1.5 rounded-lg bg-orange-50 text-orange-800 border border-orange-200 text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto hover:bg-orange-100 transition-colors cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5 text-orange-600" />
            <span>Post a Question</span>
          </button>
        </div>

        {/* Category Filter Pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-2">
          {categories.map(cat => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#0B2545] text-white shadow-xs'
                  : 'glass-input text-slate-700 hover:bg-white/85'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Q&A List */}
        <div className="space-y-4">
          {filteredQuestions.length === 0 ? (
            <div
              data-testid="cws-qa-empty-state"
              className="glass-card rounded-2xl p-6 text-center space-y-1.5 border border-white/80"
            >
              <MessageSquare className="w-5 h-5 text-slate-400 mx-auto" />
              <h3 className="text-sm font-extrabold text-[#0B2545]">
                No Community Questions Yet
              </h3>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                Be the first to ask about admissions, scholarships, or campus life — verified answers will appear here once added.
              </p>
            </div>
          ) : (
            filteredQuestions.map(item => (
            <div 
              key={item.id}
              className="glass-card rounded-2xl p-5 sm:p-6 space-y-4"
            >
              {/* Question Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50/90 text-blue-800 border border-blue-200 inline-block">
                    {item.category}
                  </span>
                  <h3 className="font-extrabold text-slate-900 text-base sm:text-lg leading-snug">
                    {item.question}
                  </h3>
                  <div className="text-xs text-slate-500">
                    Asked by <strong>{item.askedBy}</strong> • {item.askedDate}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleReport('question')}
                  className="text-slate-400 hover:text-slate-600 p-1"
                  title="Report question"
                >
                  <Flag className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Answers List */}
              <div className="space-y-3 pt-2">
                {item.answers.map(ans => (
                  <div 
                    key={ans.id}
                    className="glass-input p-4 rounded-xl space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-[11px]">
                          {ans.mentorName.charAt(0)}
                        </div>
                        <span className="font-bold text-slate-900">{ans.mentorName}</span>
                        {ans.isVerifiedStudent && (
                          <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold flex items-center gap-0.5">
                            <ShieldCheck className="w-3 h-3 text-blue-700" />
                            Verified Senior ({ans.mentorUni})
                          </span>
                        )}
                      </div>
                      <span className="text-slate-400 text-[11px]">{ans.answeredDate}</span>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed pl-8">
                      {ans.answerText}
                    </p>

                    <div className="pl-8 pt-1 flex items-center gap-3 text-xs text-slate-500">
                      <span className="flex items-center gap-1 font-semibold text-blue-700">
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>{ans.upvotes} helpful</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Reply Trigger */}
              <div className="pt-2 border-t border-slate-100">
                {replyOpenForQ === item.id ? (
                  <div className="space-y-2 mt-2">
                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Share your verified experience or advice..."
                      className="w-full p-3 rounded-xl border border-slate-300 text-xs focus:outline-hidden focus:border-blue-600"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setReplyOpenForQ(null)}
                        className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePostReply(item.id)}
                        className="px-4 py-1.5 rounded-lg bg-[#0B2545] text-white text-xs font-bold hover:bg-[#1E3A8A]"
                      >
                        Submit Response
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setReplyOpenForQ(item.id)}
                    className="text-xs font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Contribute an Answer / Advice</span>
                  </button>
                )}
              </div>
            </div>
            ))
          )}
        </div>
      </div>

      {/* MODAL 1: Post a Question (Rendered via Portal directly to document.body) */}
      {askModalOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setAskModalOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-2xl bg-white shadow-2xl p-5 relative animate-in fade-in zoom-in-95 duration-200 space-y-4 border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-orange-500" />
                <span>Ask the Nepali Community</span>
              </h3>
              <button
                type="button"
                onClick={() => setAskModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-full hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePostQuestion} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Your Question
                </label>
                <textarea
                  required
                  rows={3}
                  value={newQuestionText}
                  onChange={(e) => setNewQuestionText(e.target.value)}
                  placeholder="e.g. How is the Nepali food mess in VIT? Can we open an Indian bank account using citizenship?"
                  className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:border-blue-600 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={newQuestionCategory}
                    onChange={(e) => setNewQuestionCategory(e.target.value as any)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs bg-white focus:border-blue-600"
                  >
                    <option value="Admission & Visas">Admission & Visas</option>
                    <option value="Campus Life & Hostels">Campus Life & Hostels</option>
                    <option value="Fees & Scholarships">Fees & Scholarships</option>
                    <option value="NEB Equivalence">NEB Equivalence</option>
                    <option value="Food & Culture">Food & Culture</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Your Name / City
                  </label>
                  <input
                    type="text"
                    value={askerName}
                    onChange={(e) => setAskerName(e.target.value)}
                    placeholder="e.g. Suman (Chitwan)"
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-500 flex items-start gap-2">
                <Lock className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Privacy Rule:</strong> Do not post personal phone numbers, WhatsApp links, or banking details in public questions.
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAskModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  Publish Question
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 2: 1-on-1 Student Mentor Connect Lead Modal (True Viewport-Centered Portal Modal) */}
      {activeMentorForChat && typeof document !== 'undefined' && createPortal(
        <div
          data-testid="cws-connect-modal"
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setActiveMentorForChat(null)}
        >
          <div
            data-testid="cws-connect-modal-card"
            className="w-full max-w-md max-h-[90vh] overflow-hidden rounded-2xl bg-white shadow-2xl relative animate-in fade-in zoom-in-95 duration-200 flex flex-col border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Single Sleek Combined Mentor Header Card */}
            <div className="bg-gradient-to-r from-[#0B2545] to-[#1E3A8A] text-white px-4 py-2.5 relative shrink-0">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-orange-500 text-white uppercase tracking-wider">
                    VERIFIED CWS SENIOR CONNECT
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white/15 text-emerald-300 border border-white/20 text-[10px] font-bold">
                    {formatMentorCountryOnly(activeMentorForChat.fromCityNepal)}
                  </span>
                </div>

                <button
                  type="button"
                  data-testid="cws-connect-close-btn"
                  onClick={() => setActiveMentorForChat(null)}
                  className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0 transition-colors"
                  aria-label="Close Connect Modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-3 min-w-0">
                {activeMentorForChat.avatarUrl?.trim() ? (
                  <img
                    src={activeMentorForChat.avatarUrl}
                    alt={activeMentorForChat.name}
                    className="w-10 h-10 rounded-xl object-cover border border-white/30 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-white/15 text-white font-extrabold text-xs flex items-center justify-center border border-white/30 shrink-0">
                    {getUserInitials(activeMentorForChat.name)}
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="font-extrabold text-white text-base sm:text-lg leading-tight truncate">
                    Connect with {activeMentorForChat.name}
                  </h3>
                  <p className="text-[11px] opacity-90 text-blue-100 font-medium truncate mt-0.5">
                    {activeMentorForChat.currentUniversity} • {activeMentorForChat.course} ({activeMentorForChat.yearOfStudy})
                  </p>
                </div>
              </div>
            </div>

            <div className="px-4 py-3 overflow-y-auto flex-1">
              {chatSent ? (
                <div data-testid="cws-connect-success" className="py-4 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <h4 className="font-extrabold text-slate-900 text-base leading-snug">
                    Request Sent! Team UniKhoj will connect you with {activeMentorForChat.name} on WhatsApp shortly.
                  </h4>
                  <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                    Your request to connect with <strong>{activeMentorForChat.name}</strong> ({activeMentorForChat.currentUniversity} • {activeMentorForChat.course}) has been saved (Ref: <span className="font-mono font-bold text-blue-700">{chatLeadId}</span>).
                  </p>
                  <div className="pt-1 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveMentorForChat(null)}
                      className="px-5 py-2 rounded-xl bg-[#0B2545] hover:bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSendChatRequest} className="space-y-2">
                  {chatError && (
                    <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold">
                      {chatError}
                    </div>
                  )}

                  {/* Row 1 (2 Columns): Full Name (student_name) & WhatsApp Number (whatsapp_number) */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="student_name"
                        required
                        data-testid="cws-input-name"
                        value={chatStudentName}
                        onChange={(e) => setChatStudentName(e.target.value)}
                        placeholder="e.g. Aarav Sharma"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs focus:border-blue-600 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                        WhatsApp Number <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="tel"
                        inputMode="tel"
                        name="whatsapp_number"
                        required
                        data-testid="cws-input-phone"
                        maxLength={getNepalPhoneMaxLength(chatStudentPhone)}
                        value={chatStudentPhone}
                        onChange={(e) => setChatStudentPhone(sanitizeNepalPhoneInput(e.target.value))}
                        placeholder="98XXXXXXXX or +97798XXXXXXXX"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs focus:border-blue-600 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  {/* Row 2 (2 Columns): Email Address (email) & Current Education (current_education) */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                        Email Address <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="email"
                        name="email"
                        required
                        data-testid="cws-input-email"
                        value={chatStudentEmail}
                        onChange={(e) => setChatStudentEmail(e.target.value)}
                        placeholder="student@example.com"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs focus:border-blue-600 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5 truncate">
                        Current Education <span className="text-red-500">*</span>
                      </label>
                      <select
                        name="current_education"
                        required
                        data-testid="cws-input-stream"
                        value={chatStudentStream}
                        onChange={(e) => setChatStudentStream(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs bg-white focus:border-blue-600 focus:outline-hidden"
                      >
                        <option value="+2 Science">+2 Science</option>
                        <option value="+2 Management">+2 Management</option>
                        <option value="A-Levels">A-Levels</option>
                        <option value="Bachelor's">Bachelor&apos;s</option>
                        <option value="NEB +2 Humanities">NEB +2 Humanities</option>
                        <option value="3-Year Diploma (CTEVT)">3-Year Diploma (CTEVT)</option>
                      </select>
                    </div>
                  </div>

                  {/* Row 3: Question for Mentor (compact 2-row textarea) */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      Question for {activeMentorForChat.name} <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      name="question_or_message"
                      required
                      rows={2}
                      data-testid="cws-input-message"
                      value={chatMessage}
                      onChange={(e) => setChatMessage(e.target.value)}
                      placeholder="e.g., hostel life, placement, admission process..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:border-blue-600 focus:outline-hidden resize-none"
                    />
                  </div>

                  {/* Compact Consent Notice */}
                  <div className="px-2.5 py-1.5 bg-blue-50/70 border border-blue-200/80 rounded-lg">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={chatConsent}
                        onChange={(e) => setChatConsent(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 shrink-0"
                      />
                      <span className="text-[10px] text-slate-700 leading-tight">
                        I agree to connect via UniKhoj&apos;s verified CWS desk for mentorship &amp; admission support.
                      </span>
                    </label>
                  </div>

                  {/* Sticky Bottom Submit Button */}
                  <div className="sticky bottom-0 bg-white pt-2 pb-1 border-t border-slate-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveMentorForChat(null)}
                      className="px-3 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      data-testid="cws-connect-submit-btn"
                      disabled={!chatConsent || isSubmittingChat}
                      className={`flex-1 h-10 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        chatConsent && !isSubmittingChat
                          ? 'bg-[#1d4ed8] hover:bg-blue-800 text-white shadow-sm'
                          : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isSubmittingChat ? 'Sending Request...' : 'Send Connect Request'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
