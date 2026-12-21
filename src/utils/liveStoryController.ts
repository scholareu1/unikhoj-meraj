import type { StoryItem, StorySlide } from '../types/index.ts';

export const STORY_HOLD_THRESHOLD_MS = 180;
export const STORY_TAP_MAX_MOVE_PX = 12;
export const DEFAULT_STORY_DURATION_SECONDS = 5;
export const MIN_STORY_DURATION_SECONDS = 2;
export const MAX_STORY_DURATION_SECONDS = 30;

export type PointerReleaseAction = 'advance' | 'resume_only';
export type StoryTapZone = 'prev' | 'center' | 'next';
export type StoryGestureAction = 'prev' | 'next' | 'none' | 'resume_only';

/**
 * Classifies a pointer release as either a quick tap (< threshold -> advance)
 * or a press-and-hold release (>= threshold -> resume without skipping).
 */
export function classifyStoryPointerRelease(
  pressDurationMs: number,
  thresholdMs: number = STORY_HOLD_THRESHOLD_MS
): PointerReleaseAction {
  const safeDuration = Number.isFinite(pressDurationMs) ? Math.max(0, pressDurationMs) : 0;
  return safeDuration < thresholdMs ? 'advance' : 'resume_only';
}

/**
 * Maps a horizontal tap position inside the story viewer into Instagram-style zones:
 * - Left zone (0%–30%): previous story / restart first story
 * - Center zone (30%–70%): neutral (no navigation)
 * - Right zone (70%–100%): next story / close on last story
 */
export function classifyStoryTapZone(
  relativeX: number,
  containerWidth: number
): StoryTapZone {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) return 'center';
  const clampedX = Math.min(Math.max(0, relativeX), containerWidth);
  const ratio = clampedX / containerWidth;
  if (ratio <= 0.3) return 'prev';
  if (ratio >= 0.7) return 'next';
  return 'center';
}

/**
 * Unified Instagram-style gesture classifier for story pointer release:
 * - If hold-to-pause activated OR press duration >= threshold: resume playback only (never navigate)
 * - If finger/pointer moved significantly (> maxMovePx): ignore tap (no navigation)
 * - Otherwise quick tap triggers left (prev), right (next), or center (none).
 */
export function classifyStoryPointerGesture(params: {
  isHoldActive: boolean;
  pressDurationMs: number;
  movedDistancePx: number;
  relativeX: number;
  containerWidth: number;
  holdThresholdMs?: number;
  maxMovePx?: number;
}): StoryGestureAction {
  const thresholdMs = params.holdThresholdMs ?? STORY_HOLD_THRESHOLD_MS;
  const maxMovePx = params.maxMovePx ?? STORY_TAP_MAX_MOVE_PX;
  const safeDuration = Number.isFinite(params.pressDurationMs)
    ? Math.max(0, params.pressDurationMs)
    : 0;
  const safeMove = Number.isFinite(params.movedDistancePx)
    ? Math.max(0, params.movedDistancePx)
    : 0;

  if (params.isHoldActive || safeDuration >= thresholdMs) {
    return 'resume_only';
  }
  if (safeMove > maxMovePx) {
    return 'none';
  }

  const zone = classifyStoryTapZone(params.relativeX, params.containerWidth);
  if (zone === 'prev') return 'prev';
  if (zone === 'next') return 'next';
  return 'none';
}

/**
 * Computes the next story index or whether the viewer should close.
 * Quick right-edge tap and auto-advance both advance story-by-story and close cleanly on the final story.
 */
export function resolveNextStoryStep(
  currentIndex: number,
  totalStories: number
): { nextIndex: number; shouldClose: boolean } {
  if (!Number.isFinite(totalStories) || totalStories <= 0) {
    return { nextIndex: 0, shouldClose: true };
  }
  const clamped = Math.min(Math.max(0, Math.floor(currentIndex)), totalStories - 1);
  if (clamped >= totalStories - 1) {
    return { nextIndex: clamped, shouldClose: true };
  }
  return { nextIndex: clamped + 1, shouldClose: false };
}

/**
 * Computes the previous story index or restarts the current story when already on the first slide.
 */
export function resolvePreviousStoryStep(
  currentIndex: number,
  totalStories: number
): { nextIndex: number; shouldRestart: boolean } {
  if (!Number.isFinite(totalStories) || totalStories <= 0) {
    return { nextIndex: 0, shouldRestart: true };
  }
  const clamped = Math.min(Math.max(0, Math.floor(currentIndex)), totalStories - 1);
  if (clamped <= 0) {
    return { nextIndex: 0, shouldRestart: true };
  }
  return { nextIndex: clamped - 1, shouldRestart: false };
}

/**
 * Resolves a story's playback duration in milliseconds, clamped to sensible bounds.
 */
export function getStoryDurationMs(story?: Pick<StoryItem, 'durationSeconds' | 'slides'> | null): number {
  const rawSeconds =
    typeof story?.durationSeconds === 'number' && Number.isFinite(story.durationSeconds)
      ? story.durationSeconds
      : typeof story?.slides?.[0]?.durationSeconds === 'number' &&
          Number.isFinite(story.slides[0].durationSeconds)
        ? story.slides[0].durationSeconds
        : DEFAULT_STORY_DURATION_SECONDS;

  const clampedSeconds = Math.min(
    MAX_STORY_DURATION_SECONDS,
    Math.max(MIN_STORY_DURATION_SECONDS, rawSeconds)
  );
  return Math.round(clampedSeconds * 1000);
}

/**
 * Computes exact progress percentage [0, 100] from accumulated elapsed milliseconds.
 */
export function computeStoryProgressPercent(elapsedMs: number, durationMs: number): number {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return 100;
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
  return Math.min(100, Math.max(0, (elapsedMs / durationMs) * 100));
}

/**
 * Computes the visual fill percentage [0, 100] for a top segmented progress bar item.
 */
export function getSegmentFillPercent(
  segmentIndex: number,
  activeStoryIndex: number,
  activeProgressPercent: number
): number {
  if (segmentIndex < activeStoryIndex) return 100;
  if (segmentIndex > activeStoryIndex) return 0;
  return Math.min(100, Math.max(0, activeProgressPercent));
}

/**
 * Normalizes a story payload from backend or Admin CMS into a consistent StoryItem.
 */
export function normalizeStoryItem(input: Partial<StoryItem> & Record<string, any>): StoryItem {
  const nowIso = new Date().toISOString();
  const rawDuration = Number(input.durationSeconds ?? input.slides?.[0]?.durationSeconds ?? DEFAULT_STORY_DURATION_SECONDS);
  const durationSeconds = Number.isFinite(rawDuration)
    ? Math.min(MAX_STORY_DURATION_SECONDS, Math.max(MIN_STORY_DURATION_SECONDS, Math.round(rawDuration)))
    : DEFAULT_STORY_DURATION_SECONDS;

  const title = String(input.title || input.headline || 'UniKhoj Live Update').trim();
  const subtitle = String(input.subtitle || input.highlight || 'Live Campus Update').trim();
  const imageUrl = String(input.imageUrl || input.slides?.[0]?.imageUrl || '').trim();
  const tag = String(input.tag || input.badge || 'LIVE').trim().toUpperCase() || 'LIVE';
  const author = String(input.author || 'UniKhoj Desk').trim() || 'UniKhoj Desk';
  const iconBg = String(input.iconBg || input.color || 'from-orange-500 to-amber-600').trim();

  const rawSlides: StorySlide[] =
    Array.isArray(input.slides) && input.slides.length > 0
      ? input.slides.map((s: any) => ({
          title: String(s?.title || title).trim(),
          text: String(s?.text || input.description || subtitle).trim(),
          highlight: s?.highlight ? String(s.highlight).trim() : undefined,
          ctaText: String(s?.ctaText || input.ctaText || '').trim(),
          ctaLink: s?.ctaLink ? String(s.ctaLink).trim() : input.ctaLink ? String(input.ctaLink).trim() : undefined,
          imageUrl: String(s?.imageUrl || imageUrl).trim() || undefined,
          actionTab: s?.actionTab ? String(s.actionTab).trim() : undefined,
          actionAuth: Boolean(s?.actionAuth),
          durationSeconds
        }))
      : [
          {
            title: String(input.headline || title).trim(),
            text: String(input.description || subtitle).trim(),
            highlight: subtitle || undefined,
            ctaText: String(input.ctaText || '').trim(),
            ctaLink: input.ctaLink ? String(input.ctaLink).trim() : undefined,
            imageUrl: imageUrl || undefined,
            actionTab: input.actionTab ? String(input.actionTab).trim() : 'universities',
            durationSeconds
          }
        ];

  return {
    id: String(input.id || `story-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
    title,
    subtitle,
    tag,
    badge: tag,
    iconBg,
    imageUrl: imageUrl || undefined,
    isUniKhojLogo: Boolean(input.isUniKhojLogo),
    author,
    durationSeconds,
    isActive: input.isActive !== false,
    order: typeof input.order === 'number' ? input.order : undefined,
    headline: rawSlides[0]?.title || title,
    description: rawSlides[0]?.text || subtitle,
    ctaText: rawSlides[0]?.ctaText || undefined,
    ctaLink: rawSlides[0]?.ctaLink || undefined,
    createdAt: typeof input.createdAt === 'string' && input.createdAt ? input.createdAt : nowIso,
    updatedAt: nowIso,
    slides: rawSlides
  };
}
