import React, { useState, useEffect } from 'react';
import { 
  X, 
  ChevronLeft, 
  ChevronRight, 
  ArrowRight, 
  Flame, 
  Award, 
  Building, 
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Users
} from 'lucide-react';
import { useUniKhoj, NavigationTab } from '../context/UniKhojContext.tsx';

export interface StorySlide {
  title: string;
  text: string;
  highlight?: string;
  ctaText: string;
  actionTab: NavigationTab;
}

export interface StoryItem {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  iconBg: string;
  imageUrl: string;
  author: string;
  slides: StorySlide[];
}

export const STORIES_DATA: StoryItem[] = [
  {
    id: 'story-adm-2026',
    title: 'Admissions 2026',
    subtitle: 'Direct SAARC Quota',
    tag: 'LIVE',
    iconBg: 'from-orange-500 to-amber-500',
    imageUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1000&q=80',
    author: 'Kathmandu Central Helpdesk',
    slides: [
      {
        title: '2026 Direct SAARC Admission Quotas',
        highlight: 'No Indian Entrance Needed for Selected Quotas',
        text: 'Top NAAC A++ Indian universities have opened dedicated seats for Nepali students based directly on Class 12 (NEB) & Diploma percentages.',
        ctaText: 'Explore Verified Universities',
        actionTab: 'universities'
      },
      {
        title: 'Tribhuvan University (TU) Equivalence',
        highlight: '100% TU Recognition Guaranteed',
        text: 'Every institution listed on UniKhoj holds UGC & AICTE approval, ensuring effortless degree equivalence at Curriculum Development Centre (CDC), TU Kirtipur.',
        ctaText: 'Compare Universities',
        actionTab: 'compare'
      }
    ]
  },
  {
    id: 'story-pkg-highest',
    title: '₹1.7 Cr Placement',
    subtitle: 'Global & Domestic Records',
    tag: 'RECORDS',
    iconBg: 'from-emerald-500 to-teal-600',
    imageUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1000&q=80',
    author: 'Delhi Placement Cell',
    slides: [
      {
        title: 'Top International Offers Break Records',
        highlight: 'Highest Package: ₹1.70 Crore (US Offer)',
        text: 'Chandigarh University, VIT Vellore, and Manipal reported record international packages of ₹1.7 Cr, ₹1.02 Cr, and ₹85 LPA for engineering and MCA graduates.',
        ctaText: 'Check Top Placement Colleges',
        actionTab: 'universities'
      },
      {
        title: 'Domestic Highest Offers at ₹54+ LPA',
        highlight: 'Domestic CTC: ₹54.75 LPA',
        text: 'Companies like Amazon, Microsoft, Intel, and JP Morgan Chase recruited directly from on-campus recruitment drives open to international students.',
        ctaText: 'Compare Placement Stats',
        actionTab: 'compare'
      }
    ]
  },
  {
    id: 'story-50-schol',
    title: '50+ Scholarships',
    subtitle: 'COMPEX, ICCR & SAARC',
    tag: 'SCHOLARSHIPS',
    iconBg: 'from-blue-600 to-indigo-600',
    imageUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1000&q=80',
    author: 'Scholarship Directorate',
    slides: [
      {
        title: '50+ Verified Scholarships Directory',
        highlight: '100% Tuition & Living Allowances',
        text: 'Access complete eligibility guidelines for Embassy of India COMPEX, ICCR Golden Jubilee, and institutional SAARC merit fee concessions up to 100%.',
        ctaText: 'View Scholarships Directory',
        actionTab: 'scholarships'
      }
    ]
  },
  {
    id: 'story-seniors',
    title: 'Connect with Seniors',
    subtitle: 'Real Students in India',
    tag: 'STUDENT CONNECT',
    iconBg: 'from-purple-500 to-indigo-500',
    imageUrl: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=1000&q=80',
    author: 'Nepali Student Council',
    slides: [
      {
        title: 'Chat with Nepali Seniors Before Applying',
        highlight: 'Direct WhatsApp Connection',
        text: 'Ask real students from Pokhara, Kathmandu, Chitwan, and Biratnagar studying in Bangalore, Punjab, Delhi, and Tamil Nadu about hostel food, academics, and exams.',
        ctaText: 'Connect with Seniors Now',
        actionTab: 'connect'
      }
    ]
  },
  {
    id: 'story-diploma-poly',
    title: 'Diploma & Polytechnic',
    subtitle: 'Direct After 10th & 12th',
    tag: 'DIPLOMA',
    iconBg: 'from-amber-500 to-rose-500',
    imageUrl: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=1000&q=80',
    author: 'Polytechnic Board Desk',
    slides: [
      {
        title: 'Diploma, MCA & Lateral Entry Programs',
        highlight: 'Fast Track Professional Careers',
        text: 'Affordable 3-year Polytechnic Diplomas with 100% job placements. Direct 2nd-year B.Tech lateral entry options for Diploma holders.',
        ctaText: 'Browse Diploma & Degree Streams',
        actionTab: 'universities'
      }
    ]
  }
];

interface StoryViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialStoryIndex?: number;
}

export const StoryViewerModal: React.FC<StoryViewerModalProps> = ({
  isOpen,
  onClose,
  initialStoryIndex = 0
}) => {
  const { setActiveTab } = useUniKhoj();
  const [activeStoryIdx, setActiveStoryIdx] = useState(initialStoryIndex);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setActiveStoryIdx(initialStoryIndex);
      setActiveSlideIdx(0);
      setProgress(0);
    }
  }, [isOpen, initialStoryIndex]);

  const currentStory = STORIES_DATA[activeStoryIdx] || STORIES_DATA[0];
  const currentSlide = currentStory.slides[activeSlideIdx] || currentStory.slides[0];

  // Story progression timer (5 seconds per slide)
  useEffect(() => {
    if (!isOpen || isPaused) return;

    const intervalTime = 50; // update progress every 50ms
    const totalDuration = 5000;
    const increment = (intervalTime / totalDuration) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          handleNextSlide();
          return 0;
        }
        return prev + increment;
      });
    }, intervalTime);

    return () => clearInterval(timer);
  }, [isOpen, isPaused, activeStoryIdx, activeSlideIdx]);

  const handleNextSlide = () => {
    setProgress(0);
    if (activeSlideIdx < currentStory.slides.length - 1) {
      setActiveSlideIdx(prev => prev + 1);
    } else if (activeStoryIdx < STORIES_DATA.length - 1) {
      setActiveStoryIdx(prev => prev + 1);
      setActiveSlideIdx(0);
    } else {
      onClose();
    }
  };

  const handlePrevSlide = () => {
    setProgress(0);
    if (activeSlideIdx > 0) {
      setActiveSlideIdx(prev => prev - 1);
    } else if (activeStoryIdx > 0) {
      setActiveStoryIdx(prev => prev - 1);
      const prevStory = STORIES_DATA[activeStoryIdx - 1];
      setActiveSlideIdx(prevStory.slides.length - 1);
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-0 sm:p-4 select-none animate-fadeIn"
      onClick={onClose}
    >
      <div 
        className="relative w-full sm:max-w-md h-full sm:h-[85vh] sm:rounded-3xl overflow-hidden bg-slate-950 flex flex-col justify-between shadow-2xl border border-white/10"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={() => setIsPaused(true)}
        onMouseUp={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {/* Background Image with Dark Vignette */}
        <div className="absolute inset-0 z-0">
          {currentStory.imageUrl?.trim() ? (
            <img 
              src={currentStory.imageUrl} 
              alt="" 
              className="w-full h-full object-cover opacity-50 filter contrast-105"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-slate-950/80" />
        </div>

        {/* Top Header: Multi-Slide Progress Bars & Story Author */}
        <div className="relative z-20 p-4 space-y-3 bg-gradient-to-b from-black/80 to-transparent">
          {/* Progress Bars (Insta / WhatsApp / FB style) */}
          <div className="flex items-center gap-1.5">
            {currentStory.slides.map((_, idx) => (
              <div 
                key={idx} 
                className="flex-1 h-1.5 bg-white/25 rounded-full overflow-hidden"
              >
                <div 
                  className={`h-full bg-white transition-all duration-75 ${
                    idx < activeSlideIdx 
                      ? 'w-full' 
                      : idx === activeSlideIdx 
                        ? 'w-full origin-left' 
                        : 'w-0'
                  }`}
                  style={idx === activeSlideIdx ? { width: `${progress}%` } : undefined}
                />
              </div>
            ))}
          </div>

          {/* Author Badge & Close Icon */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#F97316] to-pink-500 p-0.5">
                <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center text-white font-black text-xs">
                  US
                </div>
              </div>
              <div className="text-left">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-xs text-white">UniKhoj Live Update</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 fill-blue-400" />
                </div>
                <span className="text-[10px] text-slate-300 block">{currentStory.author}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-white/70 px-2 py-0.5 rounded-full bg-white/10">
                {activeStoryIdx + 1} / {STORIES_DATA.length}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-full bg-white/20 hover:bg-white/40 text-white transition-colors cursor-pointer"
                title="Close Story"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Stories Horizontal Category Chips in Viewer */}
        <div className="relative z-20 px-4 flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          {STORIES_DATA.map((st, i) => (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                setActiveStoryIdx(i);
                setActiveSlideIdx(0);
                setProgress(0);
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 transition-all ${
                i === activeStoryIdx
                  ? 'bg-orange-500 text-white shadow-sm ring-1 ring-white/50'
                  : 'bg-black/40 text-white/70 hover:bg-black/60'
              }`}
            >
              {st.title}
            </button>
          ))}
        </div>

        {/* Tap Left / Right Zones */}
        <div className="absolute inset-y-20 inset-x-0 z-10 flex">
          <div 
            className="w-1/2 h-full cursor-pointer flex items-center justify-start pl-2 opacity-0 hover:opacity-40 transition-opacity"
            onClick={handlePrevSlide}
            title="Previous (or tap left)"
          >
            <div className="p-2 rounded-full bg-black/60 text-white">
              <ChevronLeft className="w-5 h-5" />
            </div>
          </div>
          <div 
            className="w-1/2 h-full cursor-pointer flex items-center justify-end pr-2 opacity-0 hover:opacity-40 transition-opacity"
            onClick={handleNextSlide}
            title="Next (or tap right)"
          >
            <div className="p-2 rounded-full bg-black/60 text-white">
              <ChevronRight className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Bottom Story Content & Call-To-Action */}
        <div className="relative z-20 p-5 space-y-3 bg-gradient-to-t from-slate-950 via-slate-950/90 to-transparent">
          {currentSlide.highlight && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-orange-500 text-white shadow-md">
              <Flame className="w-3.5 h-3.5" />
              <span>{currentSlide.highlight}</span>
            </div>
          )}

          <h2 className="text-lg sm:text-xl font-black font-display leading-tight text-white drop-shadow-sm">
            {currentSlide.title}
          </h2>

          <p className="text-xs text-slate-200 leading-relaxed drop-shadow-xs">
            {currentSlide.text}
          </p>

          {/* Action Button */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab(currentSlide.actionTab);
                onClose();
              }}
              className="w-full py-3 px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 transition-all cursor-pointer active:scale-95"
            >
              <span>{currentSlide.ctaText}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
