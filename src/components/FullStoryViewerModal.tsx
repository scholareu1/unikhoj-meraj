import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X, Sparkles, Pencil, Trash2, Plus } from 'lucide-react';
import { useUniKhoj, NavigationTab } from '../context/UniKhojContext.tsx';
import { StoryItem, StorySlide } from '../types/index.ts';
import { StoryEditModal } from './admin/modals/StoryEditModal.tsx';
import {
  STORY_HOLD_THRESHOLD_MS,
  STORY_TAP_MAX_MOVE_PX,
  classifyStoryPointerGesture,
  resolveNextStoryStep,
  resolvePreviousStoryStep,
  getStoryDurationMs,
  computeStoryProgressPercent,
  getSegmentFillPercent
} from '../utils/liveStoryController.ts';

interface FullStoryViewerModalProps {
  isOpen: boolean;
  initialStoryIndex?: number;
  onClose: () => void;
  onOpenAuth?: () => void;
}

export const FullStoryViewerModal: React.FC<FullStoryViewerModalProps> = ({
  isOpen,
  initialStoryIndex = 0,
  onClose,
  onOpenAuth
}) => {
  const {
    stories,
    refreshStories,
    setActiveTab,
    openOnlineAdmissionTracker,
    isAdmin,
    addStory,
    updateStory,
    deleteStory
  } = useUniKhoj();

  const liveStories: StoryItem[] = Array.isArray(stories) ? stories : [];

  const [activeStoryIndex, setActiveStoryIndex] = useState(initialStoryIndex);
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [editingStory, setEditingStory] = useState<StoryItem | null | undefined>(undefined);

  // Millisecond-accurate refs for rAF timer & unified tap-vs-hold gesture tracking
  const canvasRef = useRef<HTMLDivElement>(null);
  const elapsedMsRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const isHoldingRef = useRef<boolean>(false);
  const didTriggerHoldRef = useRef<boolean>(false);
  const holdTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<number | null>(null);
  const pressStartCoordsRef = useRef<{ x: number; y: number } | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const activeStoryIndexRef = useRef<number>(0);
  const totalStoriesRef = useRef<number>(liveStories.length);

  const clampedStoryIdx =
    liveStories.length > 0 ? Math.min(Math.max(0, activeStoryIndex), liveStories.length - 1) : 0;
  activeStoryIndexRef.current = clampedStoryIdx;
  totalStoriesRef.current = liveStories.length;

  const activeStory: StoryItem | undefined = liveStories[clampedStoryIdx];
  const currentSlide: StorySlide | undefined = activeStory
    ? activeStory.slides?.[0] || {
        title: activeStory.headline || activeStory.title,
        text: activeStory.description || activeStory.subtitle || '',
        ctaText: activeStory.ctaText || '',
        ctaLink: activeStory.ctaLink,
        actionTab: 'universities'
      }
    : undefined;

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const syncMediaPlayback = useCallback((paused: boolean) => {
    const container = canvasRef.current;
    if (!container) return;
    const mediaElements = container.querySelectorAll<HTMLMediaElement>('video, audio');
    mediaElements.forEach((media) => {
      try {
        if (paused) {
          if (!media.paused) media.pause();
        } else {
          void media.play()?.catch(() => {});
        }
      } catch {
        // ignore autoplay restrictions
      }
    });
  }, []);

  const cancelAnimationLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    lastFrameTimeRef.current = null;
  }, []);

  const resetProgressForStory = useCallback((nextIdx: number) => {
    elapsedMsRef.current = 0;
    lastFrameTimeRef.current = null;
    setActiveStoryIndex(nextIdx);
    setProgress(0);
  }, []);

  const advanceToNextStory = useCallback(() => {
    const { nextIndex, shouldClose } = resolveNextStoryStep(
      activeStoryIndexRef.current,
      totalStoriesRef.current
    );
    cancelAnimationLoop();
    if (shouldClose) {
      elapsedMsRef.current = 0;
      setProgress(0);
      onClose();
    } else {
      resetProgressForStory(nextIndex);
    }
  }, [cancelAnimationLoop, onClose, resetProgressForStory]);

  const goToPreviousStory = useCallback(() => {
    const { nextIndex, shouldRestart } = resolvePreviousStoryStep(
      activeStoryIndexRef.current,
      totalStoriesRef.current
    );
    if (shouldRestart) {
      elapsedMsRef.current = 0;
      lastFrameTimeRef.current = null;
      setProgress(0);
      return;
    }
    cancelAnimationLoop();
    resetProgressForStory(nextIndex);
  }, [cancelAnimationLoop, resetProgressForStory]);

  // Sync initial index & pull freshest live stories from backend whenever modal opens
  useEffect(() => {
    if (!isOpen) {
      clearHoldTimer();
      cancelAnimationLoop();
      isHoldingRef.current = false;
      didTriggerHoldRef.current = false;
      pressStartRef.current = null;
      pressStartCoordsRef.current = null;
      activePointerIdRef.current = null;
      setIsHolding(false);
      return;
    }

    void refreshStories();
    const maxIdx = Math.max(0, totalStoriesRef.current - 1);
    const validIndex = Math.min(Math.max(0, initialStoryIndex), maxIdx);
    resetProgressForStory(validIndex);
    clearHoldTimer();
    isHoldingRef.current = false;
    didTriggerHoldRef.current = false;
    pressStartRef.current = null;
    pressStartCoordsRef.current = null;
    activePointerIdRef.current = null;
    setIsHolding(false);

    return () => {
      clearHoldTimer();
    };
  }, [isOpen, initialStoryIndex, refreshStories, clearHoldTimer, cancelAnimationLoop, resetProgressForStory]);

  // Close cleanly if stories queue becomes empty while viewer is open
  useEffect(() => {
    if (isOpen && liveStories.length === 0) {
      cancelAnimationLoop();
      onClose();
    }
  }, [isOpen, liveStories.length, cancelAnimationLoop, onClose]);

  // Escape key closes modal cleanly
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingStory !== undefined) {
          setEditingStory(undefined);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, editingStory, onClose]);

  // High-precision requestAnimationFrame auto-advance loop with instant millisecond pause/resume
  useEffect(() => {
    if (!isOpen || !activeStory || editingStory !== undefined) {
      cancelAnimationLoop();
      return;
    }

    const durationMs = getStoryDurationMs(activeStory);
    let cancelled = false;

    const tick = (now: number) => {
      if (cancelled) return;

      if (isHoldingRef.current) {
        // Frozen while held: keep elapsedMsRef exact and do not advance lastFrameTimeRef
        lastFrameTimeRef.current = null;
        rafIdRef.current = requestAnimationFrame(tick);
        return;
      }

      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
      } else {
        const delta = Math.max(0, now - lastFrameTimeRef.current);
        lastFrameTimeRef.current = now;
        elapsedMsRef.current += delta;
      }

      const pct = computeStoryProgressPercent(elapsedMsRef.current, durationMs);
      setProgress(pct);

      if (elapsedMsRef.current >= durationMs) {
        advanceToNextStory();
        return;
      }

      rafIdRef.current = requestAnimationFrame(tick);
    };

    rafIdRef.current = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationLoop();
    };
  }, [isOpen, activeStory?.id, clampedStoryIdx, editingStory, cancelAnimationLoop, advanceToNextStory]);

  if (!isOpen || liveStories.length === 0 || !activeStory || !currentSlide) {
    return null;
  }

  // Unified Instagram-style full-screen hold-to-pause + edge quick-tap navigation
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only respond to primary mouse button or touch/pen contact
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    clearHoldTimer();
    activePointerIdRef.current = e.pointerId;
    pressStartRef.current = performance.now();
    pressStartCoordsRef.current = { x: e.clientX, y: e.clientY };
    didTriggerHoldRef.current = false;

    holdTimerRef.current = window.setTimeout(() => {
      if (activePointerIdRef.current !== e.pointerId) return;
      didTriggerHoldRef.current = true;
      isHoldingRef.current = true;
      lastFrameTimeRef.current = null;
      setIsHolding(true);
      syncMediaPlayback(true);
    }, STORY_HOLD_THRESHOLD_MS);
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId || pressStartRef.current === null) return;

    clearHoldTimer();
    const pressDurationMs = performance.now() - pressStartRef.current;
    const startCoords = pressStartCoordsRef.current;
    const movedDistancePx = startCoords
      ? Math.hypot(e.clientX - startCoords.x, e.clientY - startCoords.y)
      : 0;
    const rect = e.currentTarget.getBoundingClientRect();
    const relativeX = e.clientX - rect.left;
    const wasHoldActive = didTriggerHoldRef.current || isHoldingRef.current;

    activePointerIdRef.current = null;
    pressStartRef.current = null;
    pressStartCoordsRef.current = null;
    didTriggerHoldRef.current = false;
    isHoldingRef.current = false;
    lastFrameTimeRef.current = null;
    setIsHolding(false);
    syncMediaPlayback(false);

    const action = classifyStoryPointerGesture({
      isHoldActive: wasHoldActive,
      pressDurationMs,
      movedDistancePx,
      relativeX,
      containerWidth: rect.width,
      holdThresholdMs: STORY_HOLD_THRESHOLD_MS,
      maxMovePx: STORY_TAP_MAX_MOVE_PX
    });

    if (action === 'prev') {
      goToPreviousStory();
    } else if (action === 'next') {
      advanceToNextStory();
    }
    // For 'resume_only' (held past threshold) or 'none' (center tap / drag): resume smoothly without navigating
  };

  const handleCanvasPointerAbort = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    clearHoldTimer();
    activePointerIdRef.current = null;
    pressStartRef.current = null;
    pressStartCoordsRef.current = null;
    didTriggerHoldRef.current = false;
    isHoldingRef.current = false;
    lastFrameTimeRef.current = null;
    setIsHolding(false);
    syncMediaPlayback(false);
  };

  const stopInteractivePropagation = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const rawCtaText = (currentSlide.ctaText || activeStory.ctaText || '').trim();
  const formattedCta = rawCtaText
    ? rawCtaText.includes('->') || rawCtaText.includes('→')
      ? rawCtaText
      : `${rawCtaText} →`
    : '';

  const mediaUrl = (currentSlide.imageUrl || activeStory.imageUrl || '').trim();

  const modalNode = (
    <div
      data-testid="full-story-viewer-modal"
      data-active-story-index={clampedStoryIdx}
      data-active-story-id={activeStory.id}
      data-total-stories={liveStories.length}
      data-progress={Math.round(progress)}
      data-holding={isHolding ? 'true' : 'false'}
      className="fixed inset-0 z-[9999] bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 animate-in fade-in zoom-in-95 duration-200 select-none"
      onClick={onClose}
      onContextMenu={(e) => e.preventDefault()}
      role="dialog"
      aria-modal="true"
      aria-label="UniKhoj Live Stories Viewer"
    >
      <div
        ref={canvasRef}
        data-testid="story-viewer-canvas"
        className="relative w-full max-w-md mx-auto h-full max-h-[780px] bg-slate-900 rounded-3xl overflow-hidden shadow-2xl flex flex-col justify-between text-white border border-white/15 select-none touch-manipulation cursor-pointer"
        style={{ WebkitUserSelect: 'none', WebkitTouchCallout: 'none', touchAction: 'manipulation' }}
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={handleCanvasPointerDown}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerAbort}
        onPointerLeave={handleCanvasPointerAbort}
      >
        {/* Background Media & Ambient Gradient */}
        <div className="absolute inset-0 z-0 pointer-events-none select-none">
          {mediaUrl ? (
            <img
              src={mediaUrl}
              alt={activeStory.title}
              draggable={false}
              className="w-full h-full object-cover opacity-65 transition-opacity duration-300 select-none pointer-events-none"
            />
          ) : (
            <div
              className={`w-full h-full bg-gradient-to-br ${
                activeStory.iconBg || 'from-orange-600 to-indigo-800'
              } opacity-80`}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/55 to-slate-950/80" />
        </div>

        {/* Top Segmented Progress Bar & Minimalist Header */}
        <div className="relative z-30 p-3.5 sm:p-4 space-y-2.5">
          {/* Dynamic Segmented Progress Bar (1 segment per live backend story) */}
          <div
            data-testid="story-progress-bar"
            className="flex items-center gap-1.5 w-full"
            aria-label="Story progress segments"
          >
            {liveStories.map((st, idx) => (
              <div
                key={st.id}
                data-testid="story-progress-segment"
                data-segment-index={idx}
                className="flex-1 h-1 bg-white/30 rounded-full overflow-hidden"
              >
                <div
                  data-testid={`story-progress-fill-${idx}`}
                  className="h-full bg-white rounded-full will-change-[width]"
                  style={{
                    width: `${getSegmentFillPercent(idx, clampedStoryIdx, progress)}%`
                  }}
                />
              </div>
            ))}
          </div>

          {/* Header Row: Brand Avatar + Story Info + Admin Icons (admin only) + Close (X) */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 pointer-events-none">
              <div className="w-8 h-8 rounded-full p-[1.5px] bg-gradient-to-tr from-[#00A896] via-teal-400 to-amber-400 shrink-0 shadow-md">
                <div className="w-full h-full rounded-full bg-[#0B2545] flex items-center justify-center text-white font-black text-[11px]">
                  UK
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black tracking-wide flex items-center gap-1.5 leading-tight truncate">
                  <span data-testid="story-modal-active-title" className="truncate">
                    {activeStory.title}
                  </span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#00A896] text-white font-extrabold uppercase shrink-0">
                    {activeStory.tag || 'LIVE'}
                  </span>
                </div>
                <div className="text-[10px] text-slate-300 font-medium truncate">
                  {activeStory.author || 'UniKhoj Advisory'} • {clampedStoryIdx + 1} of {liveStories.length}
                </div>
              </div>
            </div>

            <div
              className="relative z-40 flex items-center gap-1.5 shrink-0"
              onPointerDown={stopInteractivePropagation}
              onPointerUp={stopInteractivePropagation}
              onPointerCancel={stopInteractivePropagation}
              onClick={stopInteractivePropagation}
            >
              {isAdmin && (
                <>
                  <button
                    type="button"
                    data-testid="story-modal-admin-add-btn"
                    onPointerDown={stopInteractivePropagation}
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingStory(null);
                    }}
                    className="p-1.5 rounded-full bg-emerald-500/30 hover:bg-emerald-500 text-emerald-200 hover:text-white text-xs transition-colors cursor-pointer"
                    title="Add New Story"
                    aria-label="Add New Story"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid="story-modal-admin-edit-btn"
                    onPointerDown={stopInteractivePropagation}
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingStory(activeStory);
                    }}
                    className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs transition-colors cursor-pointer"
                    title="Edit Current Story"
                    aria-label="Edit Story"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid="story-modal-admin-delete-btn"
                    onPointerDown={stopInteractivePropagation}
                    onClick={async (e) => {
                      e.stopPropagation();
                      await deleteStory(activeStory.id);
                      if (liveStories.length <= 1) {
                        onClose();
                      } else {
                        resetProgressForStory(Math.min(clampedStoryIdx, liveStories.length - 2));
                      }
                    }}
                    className="p-1.5 rounded-full bg-rose-500/30 hover:bg-rose-500 text-rose-200 hover:text-white text-xs transition-colors cursor-pointer"
                    title="Delete Story"
                    aria-label="Delete Story"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              {/* Close (X) Button */}
              <button
                type="button"
                data-testid="story-modal-close-btn"
                onPointerDown={stopInteractivePropagation}
                onPointerUp={stopInteractivePropagation}
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer border border-white/20"
                title="Close Stories"
                aria-label="Close stories viewer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Clean Minimalist Center Canvas (Tap anywhere to advance, Hold anywhere to pause) */}
        <div className="relative flex-1 z-10 pointer-events-none" />

        {/* Bottom Story Content & Optional CTA Button */}
        <div className="relative z-30 p-4 sm:p-6 space-y-3 bg-gradient-to-t from-slate-950 via-slate-950/90 to-transparent pointer-events-none">
          {currentSlide.highlight && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/90 text-white text-[11px] font-black shadow-lg">
              <Sparkles className="w-3.5 h-3.5 text-white shrink-0" />
              <span>{currentSlide.highlight}</span>
            </div>
          )}

          <h2
            data-testid="story-modal-slide-headline"
            className="text-xl sm:text-2xl font-black font-display leading-snug text-white drop-shadow-md"
          >
            {currentSlide.title}
          </h2>

          {currentSlide.text && (
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-medium drop-shadow-sm">
              {currentSlide.text}
            </p>
          )}

          {formattedCta && (
            <div
              className="relative z-40 pt-1 pointer-events-auto"
              onPointerDown={stopInteractivePropagation}
              onPointerUp={stopInteractivePropagation}
              onPointerCancel={stopInteractivePropagation}
              onClick={stopInteractivePropagation}
            >
              <button
                type="button"
                data-testid="story-modal-cta-btn"
                onPointerDown={stopInteractivePropagation}
                onPointerUp={stopInteractivePropagation}
                onPointerCancel={stopInteractivePropagation}
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                  const resolvedLink = (currentSlide.ctaLink || activeStory.ctaLink || '').trim();
                  if (currentSlide.actionAuth && onOpenAuth) {
                    onOpenAuth();
                  } else if (resolvedLink && /^https?:\/\//i.test(resolvedLink)) {
                    window.location.href = resolvedLink;
                  } else {
                    const normalizedPath = resolvedLink.replace(/^\//, '').toLowerCase();
                    const validTabs: NavigationTab[] = [
                      'home',
                      'universities',
                      'scholarships',
                      'connect',
                      'admission',
                      'compare',
                      'unimatch',
                      'dashboard',
                      'about'
                    ];
                    const targetTab = (
                      validTabs.includes(normalizedPath as NavigationTab)
                        ? normalizedPath
                        : currentSlide.actionTab || 'universities'
                    ) as NavigationTab;
                    if (targetTab === 'admission') {
                      openOnlineAdmissionTracker();
                    } else {
                      setActiveTab(targetTab);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }
                }}
                className="w-full py-3.5 px-5 rounded-2xl bg-[#F97316] hover:bg-[#EA580C] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl shadow-orange-500/30 transition-all cursor-pointer active:scale-[0.98]"
              >
                <span>{formattedCta}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Admin Story Edit / Add Modal */}
      {editingStory !== undefined && (
        <div
          onPointerDown={stopInteractivePropagation}
          onPointerUp={stopInteractivePropagation}
          onClick={stopInteractivePropagation}
        >
          <StoryEditModal
            isOpen={true}
            onClose={() => setEditingStory(undefined)}
            story={editingStory}
            onSave={async (saved) => {
              if (editingStory) {
                await updateStory(saved);
              } else {
                await addStory(saved);
                resetProgressForStory(0);
              }
              setEditingStory(undefined);
            }}
            onDelete={async (id) => {
              await deleteStory(id);
              setEditingStory(undefined);
              if (liveStories.length <= 1) {
                onClose();
              } else {
                resetProgressForStory(0);
              }
            }}
          />
        </div>
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
