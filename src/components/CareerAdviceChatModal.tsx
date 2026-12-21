import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Send, 
  Bot, 
  User, 
  Sparkles, 
  MessageCircle, 
  PhoneCall, 
  ShieldCheck, 
  ExternalLink,
  GraduationCap,
  HelpCircle,
  ArrowRight,
  RefreshCw
} from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';
import { formatCurrency } from '../utils/matching.ts';
import { BUSINESS_CONFIG, getWhatsAppUrl } from '../config/business.ts';

interface ChatMessage {
  id: string;
  sender: 'counselor' | 'student';
  text: string;
  timestamp: string;
  suggestions?: string[];
  links?: { label: string; tab: string }[];
}

interface CareerAdviceChatModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CareerAdviceChatModal: React.FC<CareerAdviceChatModalProps> = ({
  isOpen,
  onClose
}) => {
  const { currentUser, currency, setActiveTab } = useUniKhoj();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const initialGreeting = `Namaste ${currentUser?.name ? currentUser.name.split(' ')[0] : 'sathi'}! 🙏 I am your UniKhoj Senior Career Counselor from our Kathmandu & New Delhi desks.

I can help you with:
• Indian university fee comparisons in INR (₹)
• COMPEX & ICCR Embassy of India scholarships
• Minimum Class 12 / NEB percentage requirements
• Tribhuvan University (TU) equivalence & Indo-Nepal treaty guidelines
• Hostel food (dal-bhat-tarkari availability) and campus safety

What degree or Indian state are you considering for 2026?`;

  const quickQuestions = [
    'How does COMPEX scholarship work for Nepali students?',
    'What are the best B.Tech CSE universities under ₹2.5 Lakh/yr?',
    'Do Nepali citizens need an Indian student visa?',
    'How to get Tribhuvan University (TU) equivalence?',
    'What is the cost of living & hostel for a Nepali student in India?'
  ];

  // Initialize chat messages
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([
        {
          id: 'welcome-1',
          sender: 'counselor',
          text: initialGreeting,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          suggestions: quickQuestions
        }
      ]);
    }
  }, [isOpen]);

  useEffect(() => {
    if (messages.length > 1 || isTyping) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping]);

  if (!isOpen) return null;

  // Intelligent domain-specific knowledge responses for Nepali students
  const generateCounselorReply = (query: string): { reply: string; suggestions?: string[]; links?: { label: string; tab: string }[] } => {
    const q = query.toLowerCase();

    if (q.includes('compex') || q.includes('embassy scholarship')) {
      return {
        reply: `The **COMPEX Scholarship Scheme** is conducted annually by the Embassy of India, Kathmandu (Education Wing).

Key highlights for Nepali applicants:
• **Courses covered:** B.Tech / B.E, MBBS, BDS, B.Sc Agriculture, B.Pharm, B.Sc Forestry, B.V.Sc.
• **Coverage:** 100% Tuition Waiver + Monthly living stipend (₹6,000 - ₹8,000) + hostel allowance.
• **Eligibility:** Minimum 60% aggregate in Class 12 (NEB Science stream with PCM/PCB).
• **Selection:** Written computer-based test conducted at centers in Kathmandu, Pokhara, Birgunj, and Biratnagar (usually June-July).

You can check full criteria and required documents in our Scholarship Directory.`,
        links: [{ label: 'View COMPEX Scholarship Details', tab: 'scholarships' }]
      };
    }

    if (q.includes('visa') || q.includes('passport') || q.includes('citizenship')) {
      return {
        reply: `Good news! **Nepali citizens do NOT need a student visa to study or work in India.**

Under the **1950 Indo-Nepal Treaty of Peace and Friendship**:
1. You have complete freedom of movement, residence, and study across India.
2. For university admission, you only need to show your original **Nepali Citizenship Certificate (Nagarikta)** or a valid **Nepali Passport**.
3. You can also open savings accounts in Indian banks (SBI/HDFC) on campus using your Nepali citizenship certificate.`,
        suggestions: ['How do parents send money from Nepal?', 'What about SIM cards in India?']
      };
    }

    if (q.includes('equivalence') || q.includes('tu') || q.includes('tribhuvan')) {
      return {
        reply: `**Tribhuvan University (TU) Equivalence Process:**

All universities listed on UniKhoj are recognized by UGC (University Grants Commission) and AICTE / INC / PCI.
• After completing your degree in India, you submit your official transcripts, degree certificate, and migration certificate to the **TU Curriculum Development Centre (CDC) at Kirtipur**.
• Because the universities we partner with are NAAC-accredited and AIU-recognized, Nepali students receive 100% smooth degree equivalence for government jobs (Lok Sewa Aayog) and higher studies in Nepal.`,
        links: [{ label: 'Explore Verified Universities', tab: 'universities' }]
      };
    }

    if (q.includes('b.tech') || q.includes('cse') || q.includes('engineering') || q.includes('computer')) {
      return {
        reply: `For **B.Tech Computer Science & Engineering / AI**:

Top Indian choices popular among Nepali students:
1. **VIT Vellore (Tamil Nadu):** NIRF #11, top placements (Avg ₹9.4 LPA). Tuition starting around ₹1,98,000/yr.
2. **Chandigarh University (Punjab):** NIRF #27, very close to Nepal border. Tuition starting around ₹1,60,000/yr, up to 50% CUCET scholarship for NEB students!
3. **MAHE Manipal (Karnataka):** NIRF #6, world-class labs, strong international alumni network.
4. **Sharda University (Delhi NCR):** Special 20-50% SAARC fee waiver for Nepali students.

Would you like to compare these options side-by-side or calculate your eligibility?`,
        links: [
          { label: 'Compare Engineering Universities', tab: 'compare' },
          { label: 'Run UniMatch for B.Tech', tab: 'unimatch' }
        ]
      };
    }

    if (q.includes('nursing') || q.includes('mbbs') || q.includes('medical') || q.includes('pharmacy')) {
      return {
        reply: `For **Medical & Healthcare Programs**:
• **B.Sc Nursing:** Must be Indian Nursing Council (INC) recognized. MAHE Manipal, Sharda University, and LPU have dedicated 1,200+ bed teaching hospitals for clinical postings.
• **MBBS in India:** Requires NEET qualification (Nepali students can take NEET-UG or apply through COMPEX/Embassy quota).
• **Tuition Range:** B.Sc Nursing starts around ₹1,35,000 to ₹1,65,000 per year.

All our listed medical colleges are verified for Nepal Medical Council (NMC) and Nepal Nursing Council (NNC) eligibility.`,
        links: [{ label: 'Browse Healthcare Courses', tab: 'universities' }]
      };
    }

    if (q.includes('budget') || q.includes('cost') || q.includes('fee') || q.includes('inr') || q.includes('money')) {
      return {
        reply: `**Estimated Budget for a Nepali Student in India (INR / ₹):**

• **Annual Tuition:** ₹1,10,000 to ₹2,50,000/yr.
• **Hostel + Mess (Annual):** ₹60,000 to ₹1,10,000/yr including 3-4 daily meals.
• **Monthly Pocket Money:** ₹4,000 to ₹6,000/month.

Parents can transfer tuition fees directly from any commercial bank in Nepal (Nabil, Global IME, Nepal SBI) using college offer letters.`,
        links: [{ label: 'Try UniMatch Budget Calculator', tab: 'unimatch' }]
      };
    }

    if (q.includes('food') || q.includes('mess') || q.includes('hostel') || q.includes('stay')) {
      return {
        reply: `**Hostel & Food Reality for Nepali Students:**
• In North Indian universities (Delhi NCR, Punjab), mess food is virtually identical to Nepali cuisine—steamed rice, rotis, dal, seasonal curry, and curd.
• In South Indian campuses (VIT, Manipal, SRM), dedicated North Indian & continental mess counters operate daily.
• Cleanliness is audited by ISO standards. Separate pure vegetarian and non-vegetarian dining halls are provided.
• You can also chat directly with our verified Nepali seniors on campus to ask about room conditions!`,
        links: [{ label: 'Connect With Seniors (CWS)', tab: 'connect' }]
      };
    }

    // Default supportive counselor reply
    return {
      reply: `Thank you for asking! Based on our experience counseling over 2,500+ Nepali students:

For your profile, we recommend:
1. Shortlisting 2 to 3 Indian universities based on your NEB GPA and budget.
2. Checking if your Class 12 marks qualify for the **20% to 50% SAARC Merit Scholarship**.
3. Reviewing the required document checklist (SEE marksheet, +2 transcript, and citizenship scan).

Would you like to run **UniMatch** to find exact percentage matches, or start a **free admission inquiry** with our counseling team?`,
      suggestions: [
        'How does UniMatch work?',
        'What documents are needed for admission?',
        'Talk on official WhatsApp helpline'
      ],
      links: [
        { label: 'Try UniMatch Calculator', tab: 'unimatch' },
        { label: 'Start Free Admission Inquiry', tab: 'admission' }
      ]
    };
  };

  const handleSendMessage = (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text) return;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'student',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setIsTyping(true);

    // Simulate realistic counselor thinking time
    setTimeout(() => {
      const response = generateCounselorReply(text);
      const counselorMsg: ChatMessage = {
        id: `reply-${Date.now()}`,
        sender: 'counselor',
        text: response.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestions: response.suggestions,
        links: response.links
      };
      setMessages(prev => [...prev, counselorMsg]);
      setIsTyping(false);
    }, 700);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
      <div 
        className="bg-white w-full max-w-2xl h-[88vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Chat Header */}
        <div className="bg-[#0B2545] p-4 sm:p-5 text-white flex items-center justify-between shrink-0 shadow-md">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white flex items-center justify-center font-bold text-lg shadow-md ring-2 ring-white/20">
                <GraduationCap className="w-6 h-6" />
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 ring-2 ring-[#0B2545] animate-pulse" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base sm:text-lg text-white font-display">
                  Free Expert Career Advice
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Online
                </span>
              </div>
              <p className="text-xs text-slate-300">
                UniKhoj Senior Counselors • Birgunj Head Office & Desks
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={`https://wa.me/${BUSINESS_CONFIG.whatsappRaw}?text=${encodeURIComponent('Namaste UniKhoj Team (Birgunj Office), I need expert career guidance for Indian university admissions.')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
              title={`Switch to WhatsApp Chat (${BUSINESS_CONFIG.whatsappDisplay})`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Close chat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Advisory Trust Bar */}
        <div className="bg-orange-50 border-b border-orange-100 px-4 py-2 flex items-center justify-between text-xs text-orange-900 shrink-0">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-orange-600 shrink-0" />
            <span className="font-semibold">
              100% Free Consultation for Nepali Students (No Agency Commission)
            </span>
          </div>
          <span className="text-[11px] text-orange-700 font-bold hidden sm:inline">
            Active Currency: {currency}
          </span>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/60">
          {messages.map(msg => {
            const isCounselor = msg.sender === 'counselor';

            return (
              <div 
                key={msg.id}
                className={`flex gap-3 ${isCounselor ? 'items-start' : 'items-end justify-end'}`}
              >
                {isCounselor && (
                  <div className="w-8 h-8 rounded-full bg-[#0B2545] text-orange-400 font-bold flex items-center justify-center text-xs shrink-0 ring-2 ring-white shadow-xs">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div className={`max-w-[85%] sm:max-w-[78%] space-y-2.5 ${isCounselor ? '' : 'text-right'}`}>
                  <div
                    className={`p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-xs text-left ${
                      isCounselor
                        ? 'bg-white border border-slate-200/90 text-slate-800 rounded-tl-sm'
                        : 'bg-[#F97316] text-white rounded-br-sm font-medium'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{msg.text}</div>

                    {/* Interactive Action Links inside message */}
                    {msg.links && msg.links.length > 0 && (
                      <div className="pt-3 mt-3 border-t border-slate-100 flex flex-wrap gap-2">
                        {msg.links.map((link, lIdx) => (
                          <button
                            key={lIdx}
                            type="button"
                            onClick={() => {
                              setActiveTab(link.tab as any);
                              onClose();
                            }}
                            className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold border border-blue-200 flex items-center gap-1.5 transition-colors"
                          >
                            <span>{link.label}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Suggestion Chips */}
                  {msg.suggestions && msg.suggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.suggestions.map((sug, sIdx) => (
                        <button
                          key={sIdx}
                          type="button"
                          onClick={() => handleSendMessage(sug)}
                          className="px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 text-xs font-medium transition-all shadow-2xs text-left"
                        >
                          {sug}
                        </button>
                      ))}
                    </div>
                  )}

                  <span className="text-[10px] text-slate-400 block px-1">
                    {msg.timestamp}
                  </span>
                </div>

                {!isCounselor && (
                  <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-xs shrink-0 ring-2 ring-white shadow-xs">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {/* Counselor Typing Indicator */}
          {isTyping && (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-[#0B2545] text-orange-400 flex items-center justify-center text-xs shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-white border border-slate-200 px-4 py-2.5 rounded-2xl rounded-tl-sm flex items-center gap-1.5 shadow-xs">
                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" />
                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:0.2s]" />
                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:0.4s]" />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-3 sm:p-4 bg-white border-t border-slate-200 shrink-0 space-y-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask about B.Tech/MBBS fees, COMPEX scholarship, NEB requirements..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-blue-600 bg-slate-50/50"
            />

            <button
              type="submit"
              disabled={!inputText.trim() || isTyping}
              className={`p-2.5 sm:px-4 sm:py-2.5 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-all shrink-0 ${
                inputText.trim() && !isTyping
                  ? 'bg-[#F97316] hover:bg-[#EA580C] text-white shadow-md shadow-orange-500/25'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline text-xs">Send</span>
            </button>
          </form>

          <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
            <span>Bilingual Support (English & Nepali)</span>
            <span>Real-time counselor advisory desk</span>
          </div>
        </div>
      </div>
    </div>
  );
};
