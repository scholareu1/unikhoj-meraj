import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  ArrowRight, 
  Flame, 
  Award, 
  Building, 
  ShieldCheck,
  CheckCircle2,
  LogIn,
  UserCheck,
  Plus,
  Pencil,
  Trash2
} from 'lucide-react';
import { useUniKhoj, NavigationTab } from '../context/UniKhojContext.tsx';
import { UniKhojLogo } from './UniKhojLogo.tsx';
import { StoryItem, StorySlide } from '../types/index.ts';
import { INITIAL_STORIES } from '../data/stories.ts';
import { StoryEditModal } from './admin/modals/StoryEditModal.tsx';

export const STORIES_DATA = INITIAL_STORIES;

export const GrowwStoriesBar: React.FC<{ onOpenAuth: () => void }> = ({ onOpenAuth }) => {
  const { 
    setActiveTab, 
    stories = INITIAL_STORIES, 
    isAdmin, 
    addStory, 
    updateStory, 
    deleteStory 
  } = useUniKhoj();

  const [activeStory, setActiveStory] = useState<StoryItem | null>(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Admin CMS Modal state
  const [editingStory, setEditingStory] = useState<StoryItem | null | undefined>(undefined);

  // Auto-progress timer for stories
  useEffect(() => {
    if (!activeStory || isPaused) return;

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          if (activeSlideIndex < activeStory.slides.length - 1) {
            setActiveSlideIndex((i) => i + 1);
            return 0;
          } else {
            // Find next story
            const currentIdx = stories.findIndex((s) => s.id === activeStory.id);
            if (currentIdx < stories.length - 1) {
              setActiveStory(stories[currentIdx + 1]);
              setActiveSlideIndex(0);
              return 0;
            } else {
              setActiveStory(null);
              return 0;
            }
          }
        }
        return prev + 2.5; // ~4 seconds per slide
      });
    }, 100);

    return () => clearInterval(interval);
  }, [activeStory, activeSlideIndex, isPaused, stories]);

  const handleOpenStory = (story: StoryItem) => {
    setActiveStory(story);
    setActiveSlideIndex(0);
    setProgress(0);
  };

  const handleCloseStory = () => {
    setActiveStory(null);
    setProgress(0);
  };

  const handleNextSlide = () => {
    if (!activeStory) return;
    if (activeSlideIndex < activeStory.slides.length - 1) {
      setActiveSlideIndex(activeSlideIndex + 1);
      setProgress(0);
    } else {
      const currentIdx = stories.findIndex((s) => s.id === activeStory.id);
      if (currentIdx < stories.length - 1) {
        setActiveStory(stories[currentIdx + 1]);
        setActiveSlideIndex(0);
        setProgress(0);
      } else {
        handleCloseStory();
      }
    }
  };

  const handlePrevSlide = () => {
    if (!activeStory) return;
    if (activeSlideIndex > 0) {
      setActiveSlideIndex(activeSlideIndex - 1);
      setProgress(0);
    } else {
      const currentIdx = stories.findIndex((s) => s.id === activeStory.id);
      if (currentIdx > 0) {
        setActiveStory(stories[currentIdx - 1]);
        setActiveSlideIndex(0);
        setProgress(0);
      }
    }
  };

  const currentSlide = activeStory ? activeStory.slides[activeSlideIndex] : null;

  return (
    <div className="w-full bg-white border-b border-slate-200/70 py-1.5 sm:py-2 px-3 sm:px-6">
      <div className="max-w-7xl mx-auto">
        {/* Header Label - Ultra Compact */}
        <div className="flex items-center justify-between mb-1 sm:mb-1.5">
          <div className="flex items-center gap-1.5">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500"></span>
            </span>
            <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-slate-900">
              LIVE UPDATES & STORIES
            </span>
            <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600 font-bold hidden sm:inline border border-slate-200">
              Groww-style Story System
            </span>
            {isAdmin && (
              <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-orange-100 text-orange-700 font-bold border border-orange-200">
                Admin Editable
              </span>
            )}
          </div>
          <span className="text-[10px] sm:text-[11px] text-slate-400 font-medium">Tap to watch updates</span>
        </div>

        {/* Horizontal Scroll Story Bubbles */}
        <div className="flex items-center gap-3 sm:gap-4 overflow-x-auto no-scrollbar scrollbar-hide py-1.5 px-0.5 snap-x">
          {/* Admin [+ Add Story] Bubble */}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setEditingStory(null)}
              className="flex flex-col items-center gap-1.5 shrink-0 focus:outline-hidden group cursor-pointer snap-start"
              title="Add New Story"
            >
              <div className="p-[2px] rounded-full border-2 border-dashed border-orange-500 hover:scale-105 transition-all">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-orange-50 text-orange-600 flex flex-col items-center justify-center font-bold">
                  <Plus className="w-5 h-5" />
                </div>
              </div>
              <div className="min-w-[80px] max-w-[88px] text-center">
                <span className="text-[11px] font-bold text-orange-700 block leading-tight">
                  + Add Story
                </span>
                <span className="text-[9px] text-orange-500 block leading-tight">
                  Admin CMS
                </span>
              </div>
            </button>
          )}

          {stories.map((story) => {
            const isUrgent = story.tag === 'URGENT' || story.tag === 'LOGIN';
            return (
              <div
                key={story.id}
                className="relative flex flex-col items-center shrink-0 group"
              >
                <button
                  type="button"
                  onClick={() => handleOpenStory(story)}
                  className="flex flex-col items-center gap-1.5 focus:outline-hidden cursor-pointer snap-start"
                >
                  {/* Gradient Ring Avatar */}
                  <div className={`relative p-[2px] rounded-full transition-transform duration-300 group-hover:scale-105 ${
                    isUrgent 
                      ? 'bg-gradient-to-tr from-amber-500 via-orange-500 to-indigo-600 shadow-sm ring-2 ring-orange-400/30' 
                      : 'bg-gradient-to-tr from-blue-600 via-indigo-500 to-amber-500 shadow-2xs'
                  }`}>
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden border-2 border-white bg-slate-900 relative flex items-center justify-center">
                      {story.isUniKhojLogo || !story.imageUrl?.trim() ? (
                        <div className="w-full h-full bg-[#0B2545] flex flex-col items-center justify-center p-1.5 text-white">
                          <div className="w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center">
                            <svg viewBox="0 0 48 48" fill="none" className="w-full h-full">
                              <path d="M24 6L6 17L24 28L42 17L24 6Z" fill="#F97316" />
                              <path d="M12 21V33C12 37.4 17.4 41 24 41C30.6 41 36 37.4 36 33V21L24 28.5L12 21Z" fill="#FFFFFF" fillOpacity="0.9" />
                              <path d="M42 17V31C42 32.7 40.7 34 39 34C37.3 34 36 32.7 36 31V21" stroke="#EA580C" strokeWidth="2.5" strokeLinecap="round" />
                              <circle cx="24" cy="28.5" r="3.5" fill="#0B2545" />
                            </svg>
                          </div>
                        </div>
                      ) : (
                        <img
                          src={story.imageUrl}
                          alt={story.title}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                        />
                      )}
                      <div className="absolute inset-0 bg-black/15" />
                      <span className="absolute bottom-0 inset-x-0 bg-black/80 text-[7.5px] sm:text-[8px] text-white font-black text-center py-0.5 px-0.5 uppercase tracking-wider leading-none">
                        {story.tag}
                      </span>
                    </div>
                  </div>

                  {/* Clean 2-line Labels */}
                  <div className="min-w-[80px] max-w-[88px] text-center space-y-0.5">
                    <span className="text-[11px] sm:text-xs font-bold text-slate-800 block leading-tight group-hover:text-orange-600 transition-colors">
                      {story.title}
                    </span>
                    <span className="text-[9px] sm:text-[10px] text-slate-500 block leading-tight">
                      {story.subtitle}
                    </span>
                  </div>
                </button>

                {/* Inline Admin Quick Edit / Delete */}
                {isAdmin && (
                  <div className="absolute -top-1 -right-1 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-10 bg-white rounded-full shadow-md p-0.5 border border-slate-200">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingStory(story);
                      }}
                      className="p-1 rounded-full text-slate-700 hover:text-blue-600 hover:bg-blue-50"
                      title="Edit Story"
                    >
                      <Pencil className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(`Delete story "${story.title}"?`)) {
                          deleteStory(story.id);
                        }
                      }}
                      className="p-1 rounded-full text-slate-700 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete Story"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Full-Screen Story Modal Overlay */}
      {activeStory && currentSlide && (
        <div 
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-fadeIn"
          onMouseDown={() => setIsPaused(true)}
          onMouseUp={() => setIsPaused(false)}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
        >
          <div className="relative w-full max-w-md h-[90vh] sm:h-[780px] max-h-[820px] bg-slate-950 rounded-3xl overflow-hidden shadow-2xl flex flex-col justify-between text-white border border-white/10 animate-scaleUp">
            {/* Background Image or Gradient */}
            <div className="absolute inset-0 z-0">
              {activeStory.imageUrl ? (
                <img
                  src={activeStory.imageUrl}
                  alt=""
                  className="w-full h-full object-cover opacity-45 scale-105 transition-transform duration-700"
                />
              ) : (
                <div className={`w-full h-full bg-gradient-to-br ${activeStory.iconBg} opacity-80`} />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/75" />
            </div>

            {/* Top Controls: Progress Bars & Author Details */}
            <div className="relative z-10 p-4 space-y-3">
              {/* Progress Bar Segments */}
              <div className="flex items-center gap-1.5 w-full">
                {activeStory.slides.map((_, idx) => (
                  <div key={idx} className="flex-1 h-1 bg-white/20 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-orange-500 rounded-full transition-all duration-100 ease-linear"
                      style={{
                        width: idx < activeSlideIndex ? '100%' : idx === activeSlideIndex ? `${progress}%` : '0%'
                      }}
                    />
                  </div>
                ))}
              </div>

              {/* Author & Header with Admin Edit / Delete Button */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-orange-500 bg-white/10 flex items-center justify-center">
                    <span className="text-xs font-bold text-orange-400">US</span>
                  </div>
                  <div>
                    <div className="text-xs font-black tracking-wide flex items-center gap-1.5">
                      <span>{activeStory.title}</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-orange-500 text-white font-bold">
                        {activeStory.tag}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-300 font-medium">
                      {activeStory.author}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const toEdit = activeStory;
                          handleCloseStory();
                          setEditingStory(toEdit);
                        }}
                        className="px-2 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                        title="Edit Story"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete story "${activeStory.title}"?`)) {
                            deleteStory(activeStory.id);
                            handleCloseStory();
                          }
                        }}
                        className="p-1 rounded-lg bg-rose-500/30 hover:bg-rose-500 text-rose-200 hover:text-white text-[10px] cursor-pointer"
                        title="Delete Story"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleCloseStory}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Clickable Invisible Left/Right Nav Zones */}
            <div className="absolute inset-x-0 top-20 bottom-36 z-10 flex">
              <div 
                className="w-1/2 h-full cursor-pointer" 
                onClick={handlePrevSlide}
                title="Previous slide"
              />
              <div 
                className="w-1/2 h-full cursor-pointer" 
                onClick={handleNextSlide}
                title="Next slide"
              />
            </div>

            {/* Slide Body Content */}
            <div className="relative z-10 p-5 sm:p-6 space-y-4">
              {currentSlide.highlight && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500 text-white text-xs font-black shadow-lg">
                  <Sparkles className="w-3.5 h-3.5 text-white" />
                  <span>{currentSlide.highlight}</span>
                </div>
              )}

              <h2 className="text-xl sm:text-2xl font-black font-display leading-tight text-white drop-shadow-md">
                {currentSlide.title}
              </h2>

              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed drop-shadow-sm font-medium">
                {currentSlide.text}
              </p>

              {/* Call-to-Action Action Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    handleCloseStory();
                    if (currentSlide.actionAuth) {
                      onOpenAuth();
                    } else if (currentSlide.actionTab) {
                      setActiveTab(currentSlide.actionTab as NavigationTab);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#F97316] hover:bg-[#EA580C] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-xl shadow-orange-500/30 transition-all cursor-pointer active:scale-95"
                >
                  <span>{currentSlide.ctaText}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin CMS Story Modal */}
      <StoryEditModal
        isOpen={editingStory !== undefined}
        onClose={() => setEditingStory(undefined)}
        story={editingStory || null}
        onSave={(story) => {
          if (editingStory) {
            updateStory(story);
          } else {
            addStory(story);
          }
        }}
        onDelete={(id) => deleteStory(id)}
      />
    </div>
  );
};
