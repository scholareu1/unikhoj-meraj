import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateDailyVisitStreak,
  advanceStreakMilestone,
  getStreakMilestoneBadge,
  getCalendarDayDifference,
  buildUnlockedRewardDocumentContent,
  getNextContinuousMilestone,
  getProgressiveRewardPerks,
  getDailyStreakWindow,
  STREAK_UNLOCK_TARGET_DAYS,
  MILESTONE_REWARD_DAYS
} from './streakGamification.ts';

describe('Spaced 10-Day Milestone Streak Gamification Engine', () => {
  it('initializes a new student visit with a 1-day streak and zero rewards unlocked', () => {
    const res = evaluateDailyVisitStreak(null, '2026-11-10');
    assert.equal(res.state.current_streak, 1);
    assert.equal(res.state.last_visit_date, '2026-11-10');
    assert.deepEqual(res.state.unlocked_rewards, []);
    assert.equal(res.didChange, true);
    assert.equal(res.newlyUnlockedMilestoneDay, null);

    const badge = getStreakMilestoneBadge(res.state.current_streak);
    assert.equal(badge.title, 'Campus Explorer');
    assert.equal(badge.level, 1);
  });

  it('does not increment streak twice on the same calendar day', () => {
    const initial = {
      last_visit_date: '2026-11-10',
      current_streak: 4,
      unlocked_rewards: []
    };
    const res = evaluateDailyVisitStreak(initial, '2026-11-10');
    assert.equal(res.state.current_streak, 4);
    assert.equal(res.state.last_visit_date, '2026-11-10');
    assert.equal(res.didChange, false);
  });

  it('keeps ZERO rewards unlocked across Days 1 to 9 (no Day 3/4/5 stacking)', () => {
    assert.equal(STREAK_UNLOCK_TARGET_DAYS, 10);
    assert.deepEqual(Array.from(MILESTONE_REWARD_DAYS), [10, 20, 30, 40]);

    for (const day of [1, 2, 3, 4, 5, 7, 9]) {
      const perks = getProgressiveRewardPerks(day);
      assert.equal(
        perks.filter((p) => p.unlocked).length,
        0,
        `Expected zero unlocked rewards on Day ${day}`
      );
    }

    const day4 = { last_visit_date: '2026-11-13', current_streak: 4, unlocked_rewards: [] as string[] };
    const day5 = evaluateDailyVisitStreak(day4, '2026-11-14');
    assert.equal(day5.state.current_streak, 5);
    assert.deepEqual(day5.state.unlocked_rewards, []);
    assert.equal(day5.newlyUnlockedMilestoneDay, null);
  });

  it('resets streak to 1 when a day is missed while preserving previously unlocked rewards', () => {
    const missed = {
      last_visit_date: '2026-11-01',
      current_streak: 12,
      unlocked_rewards: ['scholarship-guide-pdf']
    };
    const res = evaluateDailyVisitStreak(missed, '2026-11-05');
    assert.equal(res.state.current_streak, 1);
    assert.equal(res.state.last_visit_date, '2026-11-05');
    assert.deepEqual(res.state.unlocked_rewards, ['scholarship-guide-pdf']);
  });

  it('unlocks spaced milestone rewards strictly at Day 10, Day 20, Day 30, and Day 40', () => {
    assert.equal(getCalendarDayDifference('2026-11-11', '2026-11-12'), 1);

    const day9 = {
      last_visit_date: '2026-11-18',
      current_streak: 9,
      unlocked_rewards: [] as string[]
    };
    const day10 = evaluateDailyVisitStreak(day9, '2026-11-19');
    assert.equal(day10.state.current_streak, 10);
    assert.equal(day10.newlyUnlockedMilestoneDay, 10);
    assert.deepEqual(day10.state.unlocked_rewards, ['scholarship-guide-pdf']);
    assert.equal(getProgressiveRewardPerks(10).filter((p) => p.unlocked).length, 1);
    assert.equal(getStreakMilestoneBadge(10).title, '10-Day Dedicated Scholar');

    const day20 = advanceStreakMilestone(
      { last_visit_date: '2026-11-28', current_streak: 19, unlocked_rewards: day10.state.unlocked_rewards },
      '2026-11-29'
    );
    assert.equal(day20.state.current_streak, 20);
    assert.equal(day20.newlyUnlockedMilestoneDay, 20);
    assert.equal(day20.state.unlocked_rewards.length, 2);
    assert.equal(getProgressiveRewardPerks(20).filter((p) => p.unlocked).length, 2);

    const day30 = advanceStreakMilestone(
      { last_visit_date: '2026-12-08', current_streak: 29, unlocked_rewards: day20.state.unlocked_rewards },
      '2026-12-09'
    );
    assert.equal(day30.state.current_streak, 30);
    assert.equal(day30.newlyUnlockedMilestoneDay, 30);
    assert.equal(day30.state.unlocked_rewards.length, 3);
    assert.equal(getProgressiveRewardPerks(30).filter((p) => p.unlocked).length, 3);

    const day40 = advanceStreakMilestone(
      { last_visit_date: '2026-12-18', current_streak: 39, unlocked_rewards: day30.state.unlocked_rewards },
      '2026-12-19'
    );
    assert.equal(day40.state.current_streak, 40);
    assert.equal(day40.newlyUnlockedMilestoneDay, 40);
    assert.equal(day40.state.unlocked_rewards.length, 4);
    assert.equal(getProgressiveRewardPerks(40).filter((p) => p.unlocked).length, 4);

    const doc = buildUnlockedRewardDocumentContent('scholarship-guide-pdf', 'Harikesh', 'UID-NP-USRL');
    assert.ok(doc.fileName.includes('Scholarship_Guide'));
    assert.ok(doc.content.includes('COMPEX'));
  });

  it('builds active 10-day check-in windows starting at Day 1..10 and progressing cleanly', () => {
    const win1 = getDailyStreakWindow(3);
    assert.equal(win1.startDay, 1);
    assert.equal(win1.endDay, 10);
    assert.equal(win1.days.length, 10);
    assert.deepEqual(
      win1.days.slice(0, 4).map((d) => ({ day: d.day, completed: d.completed })),
      [
        { day: 1, completed: true },
        { day: 2, completed: true },
        { day: 3, completed: true },
        { day: 4, completed: false }
      ]
    );
    assert.equal(win1.days[9].isMilestoneDay, true);

    const win2 = getDailyStreakWindow(14);
    assert.equal(win2.startDay, 11);
    assert.equal(win2.endDay, 20);
    assert.equal(win2.days[3].day, 14);
    assert.equal(win2.days[3].completed, true);
    assert.equal(win2.days[4].completed, false);
  });

  it('advances continuous milestones cleanly in 10-day intervals (10, 20, 30, 40, 50...)', () => {
    assert.equal(getNextContinuousMilestone(1).nextTarget, 10);
    assert.equal(getNextContinuousMilestone(9).nextTarget, 10);
    assert.equal(getNextContinuousMilestone(10).nextTarget, 20);
    assert.equal(getNextContinuousMilestone(24).nextTarget, 30);
    assert.equal(getNextContinuousMilestone(39).nextTarget, 40);
    assert.equal(getNextContinuousMilestone(40).nextTarget, 50);
    assert.equal(getNextContinuousMilestone(95).nextTarget, 100);
    assert.equal(getNextContinuousMilestone(100).nextTarget, 110);
  });
});
