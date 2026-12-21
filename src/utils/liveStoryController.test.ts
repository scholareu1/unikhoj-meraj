import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STORY_HOLD_THRESHOLD_MS,
  classifyStoryPointerRelease,
  classifyStoryTapZone,
  classifyStoryPointerGesture,
  resolveNextStoryStep,
  resolvePreviousStoryStep,
  getStoryDurationMs,
  computeStoryProgressPercent,
  getSegmentFillPercent,
  normalizeStoryItem
} from './liveStoryController';

test('classifyStoryPointerRelease treats quick taps (< threshold) as advance and holds as resume_only', () => {
  assert.equal(classifyStoryPointerRelease(0), 'advance');
  assert.equal(classifyStoryPointerRelease(45), 'advance');
  assert.equal(classifyStoryPointerRelease(STORY_HOLD_THRESHOLD_MS - 1), 'advance');
  assert.equal(classifyStoryPointerRelease(STORY_HOLD_THRESHOLD_MS), 'resume_only');
  assert.equal(classifyStoryPointerRelease(250), 'resume_only');
  assert.equal(classifyStoryPointerRelease(3500), 'resume_only');
});

test('classifyStoryTapZone partitions viewer into Left (0-30%), Center (30-70%), Right (70-100%)', () => {
  assert.equal(classifyStoryTapZone(0, 400), 'prev');
  assert.equal(classifyStoryTapZone(120, 400), 'prev'); // exactly 30%
  assert.equal(classifyStoryTapZone(121, 400), 'center');
  assert.equal(classifyStoryTapZone(200, 400), 'center');
  assert.equal(classifyStoryTapZone(279, 400), 'center');
  assert.equal(classifyStoryTapZone(280, 400), 'next'); // exactly 70%
  assert.equal(classifyStoryTapZone(399, 400), 'next');
});

test('classifyStoryPointerGesture enforces hold-to-pause anywhere including edges and quick-tap zones', () => {
  // Hold on left edge -> resume_only (NEVER navigates prev)
  assert.equal(
    classifyStoryPointerGesture({
      isHoldActive: true,
      pressDurationMs: 420,
      movedDistancePx: 2,
      relativeX: 20,
      containerWidth: 400
    }),
    'resume_only'
  );
  // Hold on right edge -> resume_only (NEVER navigates next)
  assert.equal(
    classifyStoryPointerGesture({
      isHoldActive: true,
      pressDurationMs: 300,
      movedDistancePx: 1,
      relativeX: 380,
      containerWidth: 400
    }),
    'resume_only'
  );
  // Quick tap left edge -> prev
  assert.equal(
    classifyStoryPointerGesture({
      isHoldActive: false,
      pressDurationMs: 85,
      movedDistancePx: 3,
      relativeX: 40,
      containerWidth: 400
    }),
    'prev'
  );
  // Quick tap right edge -> next
  assert.equal(
    classifyStoryPointerGesture({
      isHoldActive: false,
      pressDurationMs: 85,
      movedDistancePx: 3,
      relativeX: 350,
      containerWidth: 400
    }),
    'next'
  );
  // Quick tap center zone -> neutral (none)
  assert.equal(
    classifyStoryPointerGesture({
      isHoldActive: false,
      pressDurationMs: 85,
      movedDistancePx: 2,
      relativeX: 200,
      containerWidth: 400
    }),
    'none'
  );
  // Excessive drag movement -> none
  assert.equal(
    classifyStoryPointerGesture({
      isHoldActive: false,
      pressDurationMs: 90,
      movedDistancePx: 30,
      relativeX: 360,
      containerWidth: 400
    }),
    'none'
  );
});

test('resolveNextStoryStep advances through queue and closes cleanly on last story', () => {
  assert.deepEqual(resolveNextStoryStep(0, 4), { nextIndex: 1, shouldClose: false });
  assert.deepEqual(resolveNextStoryStep(2, 4), { nextIndex: 3, shouldClose: false });
  assert.deepEqual(resolveNextStoryStep(3, 4), { nextIndex: 3, shouldClose: true });
});

test('resolvePreviousStoryStep goes back or restarts current story on first slide', () => {
  assert.deepEqual(resolvePreviousStoryStep(0, 4), { nextIndex: 0, shouldRestart: true });
  assert.deepEqual(resolvePreviousStoryStep(1, 4), { nextIndex: 0, shouldRestart: false });
  assert.deepEqual(resolvePreviousStoryStep(3, 4), { nextIndex: 2, shouldRestart: false });
});

test('resolveNextStoryStep handles 1-story and 0-story edge cases cleanly', () => {
  assert.deepEqual(resolveNextStoryStep(0, 1), { nextIndex: 0, shouldClose: true });
  assert.deepEqual(resolveNextStoryStep(0, 0), { nextIndex: 0, shouldClose: true });
  assert.deepEqual(resolveNextStoryStep(-1, 0), { nextIndex: 0, shouldClose: true });
});

test('getStoryDurationMs respects story duration and clamps bounds', () => {
  assert.equal(getStoryDurationMs({ durationSeconds: 7, slides: [] }), 7000);
  assert.equal(getStoryDurationMs({ durationSeconds: 1, slides: [] }), 2000);
  assert.equal(getStoryDurationMs({ durationSeconds: 90, slides: [] }), 30000);
  assert.equal(getStoryDurationMs({ slides: [] }), 5000);
});

test('computeStoryProgressPercent and getSegmentFillPercent reflect exact pause/resume math', () => {
  assert.equal(computeStoryProgressPercent(0, 5000), 0);
  assert.equal(computeStoryProgressPercent(2500, 5000), 50);
  assert.equal(computeStoryProgressPercent(6000, 5000), 100);

  assert.equal(getSegmentFillPercent(0, 1, 35), 100);
  assert.equal(getSegmentFillPercent(1, 1, 35), 35);
  assert.equal(getSegmentFillPercent(2, 1, 35), 0);
});

test('normalizeStoryItem preserves custom CTA, duration, image, and active timestamp', () => {
  const story = normalizeStoryItem({
    title: 'Scholarship Deadline Alert',
    subtitle: 'Apply before May 30',
    tag: 'alert',
    imageUrl: 'https://example.com/campus.jpg',
    durationSeconds: 8,
    ctaText: 'Apply Now',
    ctaLink: 'https://unikhoj.com/scholarships'
  });

  assert.equal(story.title, 'Scholarship Deadline Alert');
  assert.equal(story.tag, 'ALERT');
  assert.equal(story.durationSeconds, 8);
  assert.equal(story.slides.length, 1);
  assert.equal(story.slides[0].ctaText, 'Apply Now');
  assert.equal(story.slides[0].ctaLink, 'https://unikhoj.com/scholarships');
  assert.equal(story.isActive, true);
  assert.ok(story.createdAt);
});
