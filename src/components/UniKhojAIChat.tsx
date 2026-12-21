import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  X,
  Send,
  Sparkles,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  Calculator,
  GraduationCap,
  ShieldCheck,
  Receipt
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import {
  TUITION_MIN_INR,
  TUITION_MAX_INR,
  TUITION_STEP_INR,
  SAARC_WAIVER_OPTIONS,
  HOSTEL_MESS_OPTIONS,
  COURSE_DURATION_OPTIONS,
  calculateSaarcFeeBreakdown,
  formatINR
} from '../utils/saarcFeeCalculator.ts';

interface UniKhojAIChatProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAuth: () => void;
  onNavigate?: (tab: string) => void;
}

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  timestamp: string;
  isStreaming?: boolean;
  sourceLinks?: { label: string; url: string }[];
  quickOptions?: string[];
  actionRequired?: 'handoff' | 'meeting_requested' | 'unimatch_form';
}

type ActiveToolTab = 'chat' | 'calculator';

const INITIAL_WELCOME_TEXT = `Namaste! 👋 I am the **UniKhoj AI Counselor** for Nepali (+2 / NEB) students:

• **Indian Universities:** Explore **VIT, SRM, Manipal, Chandigarh Univ, LPU, Sharda, DIT & SRU**.
• **SAARC Scholarships:** **20%–50% tuition waivers** on your NEB GPA + **COMPEX/ICCR** grants.
• **NOC & Expected Fees:** Online **MoEST NOC (noc.moest.gov.np)** & fee estimates in **INR/NPR**.

What is your **+2 GPA** and **target course**?`;

const STARTER_CHIPS = [
  'Top B.Tech Colleges',
  'SAARC Scholarships',
  'NOC Requirements',
  'Expected Fees in INR'
];

export const UniKhojAIChat: React.FC<UniKhojAIChatProps> = ({
  isOpen,
  onClose
}) => {
  const { currentUser, submitLeadInquiry, websiteContent } = useUniKhoj();

  const resolvedWelcomeText =
    typeof websiteContent?.aiWelcomeMessage === 'string' && websiteContent.aiWelcomeMessage.trim()
      ? websiteContent.aiWelcomeMessage.trim()
      : INITIAL_WELCOME_TEXT;
  const isAiAssistantEnabled = websiteContent?.aiAssistantEnabled !== false;
  const isFeeCalculatorEnabled = websiteContent?.aiFeeCalculatorEnabled !== false;

  const [activeTool, setActiveTool] = useState<ActiveToolTab>('chat');

  useEffect(() => {
    if (!isFeeCalculatorEnabled && activeTool === 'calculator') {
      setActiveTool('chat');
    }
  }, [isFeeCalculatorEnabled, activeTool]);

  const [sessionId] = useState<string>(() => {
    const saved = localStorage.getItem('unikhoj_ai_session_id');
    if (saved) return saved;
    const fresh = 'sess-' + Math.random().toString(36).substring(2, 10) + '-' + Date.now();
    localStorage.setItem('unikhoj_ai_session_id', fresh);
    return fresh;
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'msg-welcome',
      sender: 'bot',
      text: resolvedWelcomeText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      quickOptions: STARTER_CHIPS
    }
  ]);

  // Keep welcome greeting synced with backend updates before any user reply
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && (prev[0].id === 'msg-welcome' || prev[0].id.startsWith('msg-reset-'))) {
        if (prev[0].text !== resolvedWelcomeText) {
          return [{ ...prev[0], text: resolvedWelcomeText }];
        }
      }
      return prev;
    });
  }, [resolvedWelcomeText]);

  const [inputText, setInputText] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [isStreamingReply, setIsStreamingReply] = useState(false);

  // ------------------------------------------------------------------------
  // TAB 2 STATE: Interactive SAARC Scholarship & INR / NPR Fee Calculator
  // ------------------------------------------------------------------------
  const [calcTuitionINR, setCalcTuitionINR] = useState<number>(160000);
  const [calcHostelINR, setCalcHostelINR] = useState<number>(85000);
  const [calcScholarshipPct, setCalcScholarshipPct] = useState<number>(35);
  const [calcDurationYears, setCalcDurationYears] = useState<number>(4);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && activeTool === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isThinking, isStreamingReply, activeTool]);

  // Lock background page scroll while full-screen modal is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Computed Strict INR Fee Calculator Values
  const feeBreakdown = useMemo(
    () =>
      calculateSaarcFeeBreakdown({
        tuitionINR: calcTuitionINR,
        hostelINR: calcHostelINR,
        scholarshipPct: calcScholarshipPct,
        durationYears: calcDurationYears
      }),
    [calcTuitionINR, calcHostelINR, calcScholarshipPct, calcDurationYears]
  );

  const selectedDurationOption = useMemo(
    () =>
      COURSE_DURATION_OPTIONS.find((opt) => opt.value === calcDurationYears) ||
      COURSE_DURATION_OPTIONS[2],
    [calcDurationYears]
  );

  if (!isOpen) return null;

  const animateStreamedWords = async (
    botMsgId: string,
    fullReply: string,
    sourceLinks?: { label: string; url: string }[],
    quickOptions?: string[],
    actionRequired?: ChatMessage['actionRequired']
  ) => {
    const tokens = fullReply.split(/(?<=\s)/);
    let currentText = '';
    const step = Math.max(2, Math.ceil(tokens.length / 18));

    setIsThinking(false);
    setIsStreamingReply(true);

    setMessages((prev) => [
      ...prev,
      {
        id: botMsgId,
        sender: 'bot',
        text: '',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isStreaming: true
      }
    ]);

    for (let i = 0; i < tokens.length; i += step) {
      currentText += tokens.slice(i, i + step).join('');
      const snapshot = currentText;
      setMessages((prev) =>
        prev.map((m) => (m.id === botMsgId ? { ...m, text: snapshot } : m))
      );
      await new Promise((r) => setTimeout(r, 22));
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.id === botMsgId
          ? {
              ...m,
              text: fullReply,
              isStreaming: false,
              sourceLinks,
              quickOptions: quickOptions || STARTER_CHIPS,
              actionRequired
            }
          : m
      )
    );
    setIsStreamingReply(false);
  };

  const handleSendMessage = async (rawText?: string) => {
    const text = (rawText !== undefined ? rawText : inputText).trim();
    if (!text || isThinking || isStreamingReply) return;

    setActiveTool('chat');

    const userMsg: ChatMessage = {
      id: 'msg-u-' + Date.now(),
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    if (rawText === undefined) setInputText('');
    setIsThinking(true);

    const botMsgId = 'msg-b-' + Date.now();

    try {
      const recentHistory = messages
        .filter((m) => m.id !== 'msg-welcome' && !m.id.startsWith('msg-reset-') && !m.isStreaming && m.text.trim())
        .slice(-10)
        .map((m) => ({ role: m.sender === 'user' ? 'user' : 'model', text: m.text }));

      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          message: text,
          history: recentHistory,
          studentProfile: currentUser
            ? {
                name: currentUser.name,
                phone: currentUser.phone,
                email: currentUser.email,
                qualification: currentUser.qualification
              }
            : undefined
        })
      });

      const data = await response.json().catch(() => null);

      if (response.ok && data?.success && data?.reply) {
        await animateStreamedWords(
          botMsgId,
          data.reply,
          data.sourceLinks,
          data.quickOptions || STARTER_CHIPS,
          data.actionRequired
        );

        if (
          (data.actionRequired === 'handoff' || data.actionRequired === 'meeting_requested') &&
          data.state
        ) {
          const st = data.state;
          submitLeadInquiry({
            studentName: st.studentName || currentUser?.name || 'AI Chat Student',
            email: currentUser?.email || 'aichat@unikhoj.com',
            phone: st.phone || currentUser?.phone || '+977-Pending',
            inquiryCategory:
              data.actionRequired === 'meeting_requested'
                ? 'Student Guidance'
                : 'General Counseling',
            interestedUniversity: st.preferredUniversity || 'Open / Recommended by AI',
            course: st.course || 'General Higher Education',
            message: `[UniKhoj AI Counselor] Topic: ${st.discussionTopic || 'Admission/Scholarship'}. Last Msg: ${text}`,
            sourcePage: 'UniKhoj AI Counselor',
            consentStatus: true
          }).catch(() => {});
        }
      } else {
        const apiError = data?.error || 'Unable to connect to the UniKhoj AI Counselor right now. Please try again in a moment.';
        throw new Error(apiError);
      }
    } catch (err: any) {
      const cleanErr =
        err instanceof Error && err.message && !/failed to fetch/i.test(err.message)
          ? err.message
          : 'Connection error. Please try again in a moment.';
      const errorReply = `${cleanErr}\n\n• Need immediate help? [Chat with a UniKhoj Counselor on WhatsApp](https://wa.me/9779805007407)`;

      await animateStreamedWords(botMsgId, errorReply, undefined, STARTER_CHIPS);
    } finally {
      setIsThinking(false);
      setIsStreamingReply(false);
    }
  };

  const handleResetChat = () => {
    void fetch('/api/ai/chat/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId })
    }).catch(() => {});

    setMessages([
      {
        id: 'msg-reset-' + Date.now(),
        sender: 'bot',
        text: resolvedWelcomeText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        quickOptions: STARTER_CHIPS
      }
    ]);
  };

  const renderBoldSegments = (str: string, keyPrefix: string) => {
    const segments = str.split(/(\*\*.*?\*\*)/g);
    return segments.map((seg, i) => {
      if (seg.startsWith('**') && seg.endsWith('**')) {
        return (
          <strong key={`${keyPrefix}-${i}`} className="font-bold text-slate-900">
            {seg.slice(2, -2)}
          </strong>
        );
      }
      return seg;
    });
  };

  const formatMessageText = (text: string, isUser = false) => {
    return text.split('\n').map((rawLine, idx) => {
      const line = rawLine.trim();
      if (!line) {
        return <div key={idx} className="h-1.5" />;
      }

      const isBullet =
        line.startsWith('• ') ||
        line.startsWith('- ') ||
        line.startsWith('* ');
      const cleanLine = isBullet ? line.slice(2).trim() : line;

      const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
      const parts: React.ReactNode[] = [];
      let lastIndex = 0;
      let match;

      while ((match = linkRegex.exec(cleanLine)) !== null) {
        if (match.index > lastIndex) {
          parts.push(
            isUser
              ? cleanLine.slice(lastIndex, match.index)
              : renderBoldSegments(cleanLine.slice(lastIndex, match.index), `${idx}-pre-${lastIndex}`)
          );
        }
        parts.push(
          <a
            key={`${idx}-link-${match.index}`}
            href={match[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-amber-600 underline hover:text-amber-700"
          >
            <span>{match[1]}</span>
            <ExternalLink className="w-3 h-3 inline" />
          </a>
        );
        lastIndex = linkRegex.lastIndex;
      }

      if (lastIndex < cleanLine.length) {
        parts.push(
          isUser
            ? cleanLine.slice(lastIndex)
            : renderBoldSegments(cleanLine.slice(lastIndex), `${idx}-rem`)
        );
      }

      if (isBullet && !isUser) {
        return (
          <div key={idx} className="flex items-start gap-2 pl-0.5 py-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
            <span className="flex-1 leading-relaxed">{parts.length > 0 ? parts : cleanLine}</span>
          </div>
        );
      }

      return (
        <p key={idx} className="leading-relaxed">
          {parts.length > 0 ? parts : cleanLine}
        </p>
      );
    });
  };

  const latestBotMessage = [...messages].reverse().find((m) => m.sender === 'bot');
  const activeStarterChips =
    latestBotMessage?.quickOptions && latestBotMessage.quickOptions.length > 0
      ? latestBotMessage.quickOptions.slice(0, 4)
      : STARTER_CHIPS;

  return (
    <div
      data-testid="unikhoj-ai-chat-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="UniKhoj AI Counselor Full-Screen Modal"
      className="fixed inset-0 z-50 w-screen h-dvh bg-white flex flex-col overflow-hidden animate-fadeIn"
    >
      <div
        data-testid="unikhoj-ai-chat-window"
        className="w-screen h-dvh bg-white flex flex-col overflow-hidden"
      >
        {/* =================================================================== */}
        {/* STICKY TOP HEADER (UniKhoj AI Counselor, LIVE AI, Fee Calculator, X) */}
        {/* =================================================================== */}
        <header
          data-testid="ai-chat-sticky-header"
          className="sticky top-0 z-20 shrink-0 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 shadow-2xs"
        >
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center shrink-0 shadow-xs">
                  <GraduationCap className="w-5 h-5 text-white" />
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-nowrap">
                    <h2 className="font-bold text-[13px] sm:text-base tracking-tight text-slate-900 whitespace-nowrap">
                      UniKhoj AI Counselor
                    </h2>
                    <span
                      data-testid="ai-live-badge"
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      LIVE AI
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-500 leading-tight mt-0.5">
                    Indian Universities, SAARC Waivers &amp; Expected INR Fees
                  </p>
                </div>
              </div>

              {/* Mobile Action Controls */}
              <div className="flex sm:hidden items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleResetChat}
                  title="Reset Conversation"
                  className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  data-testid="close-ai-chat-btn-mobile"
                  onClick={onClose}
                  title="Close AI Counselor"
                  aria-label="Close AI Counselor"
                  className="p-2 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Mode Switcher Tabs + Desktop Close X Button */}
            <div className="flex items-center justify-between sm:justify-end gap-2">
              <div
                className={`${
                  isFeeCalculatorEnabled ? 'grid grid-cols-2 sm:flex' : 'flex'
                } items-center gap-1.5 bg-slate-100 p-1 rounded-xl w-full sm:w-auto`}
              >
                <button
                  type="button"
                  data-testid="ai-tab-chat"
                  onClick={() => setActiveTool('chat')}
                  className={`flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    activeTool === 'chat'
                      ? 'bg-amber-500 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>AI Chat</span>
                </button>

                {isFeeCalculatorEnabled && (
                  <button
                    type="button"
                    data-testid="ai-tab-calculator"
                    onClick={() => setActiveTool('calculator')}
                    className={`flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      activeTool === 'calculator'
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    }`}
                  >
                    <Calculator className="w-3.5 h-3.5 shrink-0" />
                    <span>Fee Calculator</span>
                  </button>
                )}
              </div>

              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleResetChat}
                  title="Reset Conversation"
                  className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  data-testid="close-ai-chat-btn"
                  onClick={onClose}
                  title="Close AI Counselor"
                  aria-label="Close AI Counselor"
                  className="h-9 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* =================================================================== */}
        {/* TAB 1: LIVE CONVERSATIONAL AI CHAT                                  */}
        {/* =================================================================== */}
        {activeTool === 'chat' && (
          <>
            {/* Scrollable Chat Thread */}
            <div
              data-testid="ai-chat-messages-container"
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-slate-50/50 px-4 sm:px-6 py-4"
            >
              <div className="max-w-3xl mx-auto space-y-4">
                {/* Trust Banner */}
                <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-amber-50/90 border border-amber-200/80 text-[11px] sm:text-xs text-amber-900">
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-medium truncate">
                      Verified Indian Universities • SAARC Waivers • MoEST NOC • INR &amp; NPR Fees
                    </span>
                  </div>
                  <span className="hidden sm:inline font-semibold text-emerald-700 shrink-0">
                    Zero Consultancy Fee
                  </span>
                </div>

                {messages.map((msg) => {
                  const isUser = msg.sender === 'user';
                  return (
                    <div
                      key={msg.id}
                      data-testid={`ai-chat-msg-${msg.sender}`}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[92%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-xs sm:text-sm shadow-2xs ${
                          isUser
                            ? 'bg-amber-500 text-white rounded-br-xs font-medium'
                            : 'bg-white text-slate-800 border border-slate-200/90 rounded-bl-xs'
                        }`}
                      >
                        <div className="space-y-1">
                          {formatMessageText(msg.text, isUser)}
                        </div>

                        {/* Verified Source Citations */}
                        {msg.sourceLinks && msg.sourceLinks.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                            {msg.sourceLinks.map((src, i) => (
                              <a
                                key={i}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/80 hover:bg-emerald-100 transition-colors"
                              >
                                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                <span className="truncate max-w-[180px]">{src.label}</span>
                                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>

                      <span className="text-[10px] text-slate-400 mt-1 px-1">
                        {msg.timestamp}
                      </span>
                    </div>
                  );
                })}

                {/* Dynamic "Thinking..." Loading State */}
                {isThinking && (
                  <div
                    data-testid="ai-thinking-indicator"
                    className="flex items-start gap-2.5"
                  >
                    <div className="bg-white border border-amber-200 rounded-2xl rounded-bl-xs px-4 py-3 shadow-2xs inline-flex items-center gap-2.5">
                      <div className="flex gap-1">
                        <span className="w-2 h-2 bg-amber-500 rounded-full animate-bounce" />
                        <span className="w-2 h-2 bg-amber-500 rounded-full animate-bounce [animation-delay:0.15s]" />
                        <span className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce [animation-delay:0.3s]" />
                      </div>
                      <span className="text-xs font-semibold text-slate-700">
                        Thinking...
                      </span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* =================================================================== */}
            {/* STICKY BOTTOM INPUT BAR (Keyboard-Safe on Mobile & Desktop)         */}
            {/* =================================================================== */}
            <footer
              data-testid="ai-chat-sticky-footer"
              className="sticky bottom-0 z-20 shrink-0 bg-white border-t border-slate-200 px-4 sm:px-6 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            >
              {!isAiAssistantEnabled ? (
                <div
                  data-testid="ai-chat-paused-banner"
                  className="max-w-3xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950"
                >
                  <span>
                    UniKhoj AI chat is temporarily paused by the counselor team. Reach our Birgunj Head Office desk directly for immediate admission guidance.
                  </span>
                  <a
                    href="https://wa.me/9779805007407"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                  >
                    <span>WhatsApp Desk (+977 9805007407)</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto space-y-2.5">
                  {!isThinking && !isStreamingReply && (
                    <div
                      data-testid="ai-starter-chips"
                      className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
                    >
                      {activeStarterChips.map((chip, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSendMessage(chip)}
                          className="text-xs font-semibold px-3 py-1.5 rounded-full bg-slate-50 hover:bg-amber-50 text-slate-700 hover:text-amber-800 border border-slate-200 hover:border-amber-300 transition-colors whitespace-nowrap cursor-pointer shrink-0"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendMessage();
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      ref={inputRef}
                      type="text"
                      data-testid="ai-chat-input"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      placeholder="Ask about Indian universities, SAARC scholarships, NOC, or fees in INR/NPR..."
                      className="flex-1 h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
                    />
                    <button
                      type="submit"
                      data-testid="ai-chat-send-btn"
                      disabled={!inputText.trim() || isThinking || isStreamingReply}
                      className="h-11 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs shrink-0"
                      aria-label="Send message"
                    >
                      <Send className="w-4 h-4" />
                      <span className="hidden sm:inline">Send</span>
                    </button>
                  </form>
                </div>
              )}
            </footer>
          </>
        )}

        {/* =================================================================== */}
        {/* TAB 2: STRICT INR SAARC SCHOLARSHIP & FEE CALCULATOR                */}
        {/* =================================================================== */}
        {activeTool === 'calculator' && (
          <div
            data-testid="ai-fee-calculator-view"
            className="flex-1 min-h-0 overflow-y-auto bg-slate-50/70 px-4 sm:px-6 py-4 sm:py-6"
          >
            <div className="max-w-2xl mx-auto bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/90 shadow-2xs space-y-5">
              {/* Header (Strictly INR — Zero NPR Conversion Badge) */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 block">
                    NEPALI STUDENT SAARC QUOTA FEE ESTIMATOR (INR)
                  </span>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 mt-0.5">
                    SAARC Scholarship &amp; Expected Fee Calculator
                  </h3>
                </div>
                <span
                  data-testid="fee-calc-currency-badge"
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-bold"
                >
                  <span>Indian Rupees (₹)</span>
                </span>
              </div>

              {/* Controls: Tuition Slider, Waiver Pills, Hostel & Course Duration Dropdowns */}
              <div className="space-y-4">
                {/* 1. Annual Tuition Fee Slider (₹50,000 to ₹5,00,000) */}
                <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="fee-calc-tuition-slider"
                      className="text-xs font-bold text-slate-700"
                    >
                      Annual Tuition Fee (INR):
                    </label>
                    <span
                      data-testid="fee-calc-tuition-display"
                      className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums"
                    >
                      {formatINR(calcTuitionINR)} / yr
                    </span>
                  </div>

                  <input
                    id="fee-calc-tuition-slider"
                    data-testid="fee-calc-tuition-slider"
                    type="range"
                    min={TUITION_MIN_INR}
                    max={TUITION_MAX_INR}
                    step={TUITION_STEP_INR}
                    value={calcTuitionINR}
                    onChange={(e) => setCalcTuitionINR(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />

                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 tabular-nums">
                    <span>₹50,000</span>
                    <span>₹2,50,000</span>
                    <span>₹5,00,000</span>
                  </div>
                </div>

                {/* 2. SAARC / NEB Merit Waiver Quick-Select Pills */}
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-bold mb-2">
                    <span className="text-slate-700 whitespace-nowrap">SAARC / NEB Merit Waiver (%):</span>
                    <span
                      data-testid="fee-calc-waiver-display"
                      className="text-emerald-700 font-extrabold whitespace-nowrap shrink-0 tabular-nums"
                    >
                      {calcScholarshipPct}% Waiver (-{feeBreakdown.annualSavingsFormatted}/yr)
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {SAARC_WAIVER_OPTIONS.map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        data-testid={`fee-calc-waiver-pill-${pct}`}
                        onClick={() => setCalcScholarshipPct(pct)}
                        className={`h-9 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                          calcScholarshipPct === pct
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Hostel + Mess & Course Duration Dropdowns */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-0.5">
                  <div>
                    <label
                      htmlFor="fee-calc-hostel-select"
                      className="text-xs font-bold text-slate-700 block mb-1.5"
                    >
                      Hostel + 3-Time Mess / Yr (INR)
                    </label>
                    <select
                      id="fee-calc-hostel-select"
                      data-testid="fee-calc-hostel-select"
                      value={calcHostelINR}
                      onChange={(e) => setCalcHostelINR(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 bg-slate-50 focus:bg-white focus:outline-none focus:border-amber-500 transition-colors cursor-pointer"
                    >
                      {HOSTEL_MESS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="fee-calc-duration-select"
                      className="text-xs font-bold text-slate-700 block mb-1.5"
                    >
                      Course Duration &amp; Degree Programs
                    </label>
                    <select
                      id="fee-calc-duration-select"
                      data-testid="fee-calc-duration-select"
                      value={calcDurationYears}
                      onChange={(e) => setCalcDurationYears(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 bg-slate-50 focus:bg-white focus:outline-none focus:border-amber-500 transition-colors cursor-pointer"
                    >
                      {COURSE_DURATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* 4. Professional Financial Receipt / Cost Breakdown & Emerald Total Summary */}
              <div
                data-testid="fee-calculator-receipt-card"
                className="rounded-xl border border-slate-200 bg-slate-50/60 overflow-hidden"
              >
                {/* Receipt Header */}
                <div className="px-4 py-2.5 bg-slate-100/80 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Receipt className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span>Annual Fee Breakdown Statement</span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {selectedDurationOption.label}
                  </span>
                </div>

                {/* Itemized Annual Rows */}
                <div className="p-4 space-y-2.5 bg-white">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>Gross Annual Tuition Fee:</span>
                    <span className="font-semibold text-slate-800 tabular-nums">
                      {feeBreakdown.grossAnnualTuitionFormatted} / yr
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-emerald-700">
                    <span>SAARC / NEB Merit Waiver ({calcScholarshipPct}%):</span>
                    <span className="font-bold tabular-nums">
                      - {feeBreakdown.annualSavingsFormatted} / yr
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs sm:text-[13px] pt-2 border-t border-dashed border-slate-200">
                    <span className="font-bold text-slate-800">
                      Net Annual Tuition (After Waiver):
                    </span>
                    <span
                      data-testid="fee-calc-net-tuition"
                      className="font-extrabold text-emerald-700 tabular-nums"
                    >
                      {feeBreakdown.netAnnualTuitionFormatted} / yr
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>Hostel + 3-Time Mess (Annual):</span>
                    <span className="font-semibold text-slate-800 tabular-nums">
                      {feeBreakdown.hostelAnnualFormatted} / yr
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs sm:text-sm pt-2.5 border-t border-slate-200">
                    <span className="font-bold text-slate-900">
                      Total Annual Cost (Tuition + Hostel/Mess):
                    </span>
                    <span
                      data-testid="fee-calc-total-annual"
                      className="font-extrabold text-slate-900 tabular-nums"
                    >
                      {feeBreakdown.totalAnnualWithHostelFormatted} / yr
                    </span>
                  </div>
                </div>
              </div>

              {/* Prominent Emerald-Accented Total Degree Package Summary Card */}
              <div
                data-testid="fee-calc-total-package-card"
                className="p-4 sm:p-5 rounded-xl bg-emerald-50/75 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 block">
                    COMPLETE {calcDurationYears}-YEAR DEGREE ESTIMATE
                  </span>
                  <h4 className="text-sm sm:text-base font-bold text-slate-900">
                    Estimated Total Degree Package
                  </h4>
                  <p className="text-[11px] text-slate-600">
                    Includes {calcDurationYears} years of net tuition + selected hostel/mess tier
                  </p>
                </div>

                <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 border-t sm:border-t-0 border-emerald-200/70 pt-2.5 sm:pt-0 shrink-0">
                  <div
                    data-testid="fee-calc-total-package"
                    className="text-lg sm:text-xl font-extrabold text-emerald-800 tabular-nums tracking-tight"
                  >
                    {feeBreakdown.totalDegreeCostFormatted}
                  </div>
                  <span
                    data-testid="fee-calc-total-saved"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-bold tabular-nums shadow-2xs"
                  >
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    <span>Total Scholarship Saved: {feeBreakdown.totalScholarshipSavedFormatted}</span>
                  </span>
                </div>
              </div>

              {/* Seamless CTA Button */}
              <div className="flex justify-end pt-0.5">
                <button
                  type="button"
                  data-testid="fee-calc-ask-ai-btn"
                  onClick={() => {
                    setActiveTool('chat');
                    handleSendMessage(
                      `Which Indian universities offer a ${calcScholarshipPct}% SAARC scholarship for a ${calcDurationYears}-year program with net tuition around ${feeBreakdown.netAnnualTuitionFormatted}/yr?`
                    );
                  }}
                  className="w-full sm:w-auto h-10 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Ask AI Counselor for Matching Colleges</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
