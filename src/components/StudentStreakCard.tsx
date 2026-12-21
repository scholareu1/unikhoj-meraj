import React, { useState, useEffect, useRef } from 'react';
import {
  Flame,
  Lock,
  Download,
  ChevronDown,
  ChevronUp,
  Check
} from 'lucide-react';
import type { UserAccount } from '../types/index.ts';
import { studentService } from '../services/supabaseService.ts';
import { trackStudentActivity } from '../utils/activityTracker.ts';
import {
  evaluateDailyVisitStreak,
  advanceStreakMilestone,
  getStreakMilestoneBadge,
  getNextContinuousMilestone,
  getProgressiveRewardPerks,
  getDailyStreakWindow,
  buildUnlockedRewardDocumentContent,
  MILESTONE_REWARD_DAYS,
  type EvaluatedProgressivePerk
} from '../utils/streakGamification.ts';

interface StudentStreakCardProps {
  currentUser: UserAccount;
  setCurrentUser: React.Dispatch<React.SetStateAction<UserAccount | null>>;
  onShowToast?: (message: string) => void;
  onClaimPriorityCounseling?: () => void;
  defaultExpandedMilestones?: boolean;
}

const AnimatedCheckTick: React.FC<{ animate: boolean; className?: string }> = ({
  animate,
  className = 'w-3.5 h-3.5 text-white'
}) => (
  <svg
    viewBox="0 0 18 18"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M4.2 9.4L7.4 12.6L14 5.6"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={animate ? 'unikhoj-tick-draw-anim' : undefined}
    />
  </svg>
);

export const StudentStreakCard: React.FC<StudentStreakCardProps> = ({
  currentUser,
  setCurrentUser,
  onShowToast,
  onClaimPriorityCounseling,
  defaultExpandedMilestones = true
}) => {
  const claimStorageKey = `unikhoj_claimed_streak_perks_${(currentUser.email || currentUser.id || 'guest').toLowerCase()}`;

  const [showMilestonesDrawer, setShowMilestonesDrawer] = useState(defaultExpandedMilestones);
  const [justCheckedInDay, setJustCheckedInDay] = useState<number | null>(null);
  const [claimedPerkIds, setClaimedPerkIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(claimStorageKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [claimedPassCode, setClaimedPassCode] = useState<string | null>(null);
  const evaluatedUserRef = useRef<string>('');

  useEffect(() => {
    if (!currentUser?.email && !currentUser?.id) return;
    const userKey = `${currentUser.id || ''}:${currentUser.email || ''}`;
    if (evaluatedUserRef.current === userKey) return;
    evaluatedUserRef.current = userKey;

    const { state, didChange, newlyUnlockedMilestoneDay } = evaluateDailyVisitStreak({
      last_visit_date: currentUser.last_visit_date,
      current_streak: currentUser.current_streak,
      unlocked_rewards: currentUser.unlocked_rewards
    });

    if (didChange) {
      const updatedUser: UserAccount = {
        ...currentUser,
        last_visit_date: state.last_visit_date,
        current_streak: state.current_streak,
        unlocked_rewards: state.unlocked_rewards
      };
      setCurrentUser(updatedUser);
      void studentService.syncStudentProfile(updatedUser, false).catch(() => {});

      if (newlyUnlockedMilestoneDay !== null) {
        setShowMilestonesDrawer(true);
        trackStudentActivity({
          eventType: 'document_unlocked',
          targetId: `milestone-day-${newlyUnlockedMilestoneDay}`,
          targetName: `Day ${newlyUnlockedMilestoneDay} Streak Reward Unlocked`,
          sourcePage: 'Account Streak View',
          userId: currentUser.id,
          studentEmail: currentUser.email,
          studentPhone: currentUser.phone,
          metadata: { streakDay: state.current_streak }
        });
        onShowToast?.(
          `Day ${newlyUnlockedMilestoneDay} milestone reached — new reward unlocked.`
        );
      }
    }
  }, [currentUser, setCurrentUser, onShowToast]);

  const currentStreak = Math.max(1, Math.floor(Number(currentUser.current_streak) || 1));
  const lastVisitDate =
    currentUser.last_visit_date || new Date().toISOString().split('T')[0];
  const unlockedRewards = Array.isArray(currentUser.unlocked_rewards)
    ? currentUser.unlocked_rewards
    : [];

  const badge = getStreakMilestoneBadge(currentStreak);
  const nextMilestone = getNextContinuousMilestone(currentStreak);
  const dayWindow = getDailyStreakWindow(currentStreak, 10);
  const milestonePerks = getProgressiveRewardPerks(
    currentStreak,
    unlockedRewards,
    claimedPerkIds
  );

  const unlockedCount = milestonePerks.filter((p) => p.unlocked).length;

  const handleDailyCheckIn = () => {
    const { state, newlyUnlockedMilestoneDay } = advanceStreakMilestone({
      last_visit_date: lastVisitDate,
      current_streak: currentStreak,
      unlocked_rewards: unlockedRewards
    });

    const updatedUser: UserAccount = {
      ...currentUser,
      last_visit_date: state.last_visit_date,
      current_streak: state.current_streak,
      unlocked_rewards: state.unlocked_rewards
    };

    setCurrentUser(updatedUser);
    setJustCheckedInDay(state.current_streak);
    void studentService.syncStudentProfile(updatedUser, false).catch(() => {});

    trackStudentActivity({
      eventType: 'streak_checkin',
      targetId: `streak-day-${state.current_streak}`,
      targetName: `Day ${state.current_streak} Daily Check-In`,
      sourcePage: 'Account Streak View',
      userId: currentUser.id,
      studentEmail: currentUser.email,
      studentPhone: currentUser.phone,
      metadata: { streakDay: state.current_streak }
    });

    if (newlyUnlockedMilestoneDay !== null) {
      setShowMilestonesDrawer(true);
      trackStudentActivity({
        eventType: 'document_unlocked',
        targetId: `milestone-day-${newlyUnlockedMilestoneDay}`,
        targetName: `Day ${newlyUnlockedMilestoneDay} Streak Reward Unlocked`,
        sourcePage: 'Account Streak View',
        userId: currentUser.id,
        studentEmail: currentUser.email,
        studentPhone: currentUser.phone,
        metadata: { streakDay: state.current_streak }
      });
      onShowToast?.(
        `Day ${newlyUnlockedMilestoneDay} milestone unlocked! Claim your reward below.`
      );
    } else {
      const next = getNextContinuousMilestone(state.current_streak);
      onShowToast?.(
        `Day ${state.current_streak} checked in · ${next.daysRemaining}d to Day ${next.nextTarget} milestone.`
      );
    }
  };

  const markPerkClaimed = (perkId: string) => {
    setClaimedPerkIds((prev) => {
      if (prev.includes(perkId)) return prev;
      const next = [...prev, perkId];
      try {
        localStorage.setItem(claimStorageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const handlePerkAction = (perk: EvaluatedProgressivePerk) => {
    if (!perk.unlocked) {
      onShowToast?.(`Reach Day ${perk.requiredDay} to unlock ${perk.title}.`);
      return;
    }

    markPerkClaimed(perk.id);

    if (perk.catalogRewardId === 'priority-counseling-pass') {
      const passCode = `PASS-NP-${(currentUser.userIdCode || '2027').slice(-4)}-${currentStreak}D`;
      setClaimedPassCode(passCode);
      trackStudentActivity({
        eventType: 'document_unlocked',
        targetId: perk.id,
        targetName: perk.title,
        sourcePage: 'Account Streak View',
        userId: currentUser.id,
        studentEmail: currentUser.email,
        studentPhone: currentUser.phone,
        metadata: { passCode, requiredDay: perk.requiredDay }
      });
      onShowToast?.(`Priority Admission Pass (${passCode}) activated.`);
      onClaimPriorityCounseling?.();
      return;
    }

    if (
      perk.catalogRewardId === 'scholarship-guide-pdf' ||
      perk.catalogRewardId === 'fee-waiver-checklist'
    ) {
      const doc = buildUnlockedRewardDocumentContent(
        perk.catalogRewardId,
        currentUser.name,
        currentUser.userIdCode
      );
      if (typeof window !== 'undefined' && typeof Blob !== 'undefined') {
        const blob = new Blob([doc.content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = doc.fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
      trackStudentActivity({
        eventType: 'document_downloaded',
        targetId: perk.catalogRewardId,
        targetName: perk.title,
        sourcePage: 'Account Streak View',
        userId: currentUser.id,
        studentEmail: currentUser.email,
        studentPhone: currentUser.phone,
        metadata: { fileName: doc.fileName, requiredDay: perk.requiredDay }
      });
      onShowToast?.(`Downloaded ${perk.title}.`);
      return;
    }

    trackStudentActivity({
      eventType: 'document_unlocked',
      targetId: perk.id,
      targetName: perk.title,
      sourcePage: 'Account Streak View',
      userId: currentUser.id,
      studentEmail: currentUser.email,
      studentPhone: currentUser.phone,
      metadata: { requiredDay: perk.requiredDay }
    });
    onShowToast?.(`${perk.title} activated for your UniKhoj application.`);
  };

  return (
    <section
      data-testid="account-streak-card"
      aria-label="Daily Check-In Streak and Milestone Rewards"
      className="bg-white border border-slate-200/90 rounded-xl p-3.5 sm:p-4 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      {/* Top Bar: Streak Count, Next Milestone Target, Check-In Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0 text-slate-700">
            <Flame className="w-4 h-4 text-amber-600" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                data-testid="account-streak-count"
                className="text-sm font-semibold text-slate-900 tabular-nums leading-none"
              >
                {currentStreak}-Day Streak
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span
                data-testid="account-streak-badge-title"
                className="text-xs font-medium text-slate-600 truncate"
              >
                {badge.title}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums truncate">
              {nextMilestone.daysRemaining === 0
                ? `Day ${nextMilestone.nextTarget} milestone achieved`
                : `${nextMilestone.daysRemaining} ${nextMilestone.daysRemaining === 1 ? 'day' : 'days'} until Day ${nextMilestone.nextTarget} milestone`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="account-streak-checkin-btn"
            onClick={handleDailyCheckIn}
            className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>Check In</span>
          </button>

          <button
            type="button"
            data-testid="account-streak-toggle-rewards-btn"
            aria-expanded={showMilestonesDrawer}
            onClick={() => setShowMilestonesDrawer((prev) => !prev)}
            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
          >
            <span>
              Milestones ({unlockedCount}/{MILESTONE_REWARD_DAYS.length})
            </span>
            {showMilestonesDrawer ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
        </div>
      </div>

      {/* Compact Daily Check-In Strip (Day 1, Day 2, Day 3... with SVG Checkmark Tick-Draw) */}
      <div
        data-testid="daily-streak-checkin-strip"
        className="grid grid-cols-5 sm:grid-cols-10 gap-1.5"
      >
        {dayWindow.days.map(({ day, completed, isCurrent, isMilestoneDay }) => {
          const animateTick = justCheckedInDay === day && completed;
          return (
            <div
              key={day}
              data-testid={`account-streak-day-${day}`}
              data-completed={completed ? 'true' : 'false'}
              className={`py-1.5 px-1 rounded-lg border flex flex-col items-center justify-center gap-1 transition-colors ${
                completed
                  ? 'bg-emerald-50/70 border-emerald-200/90 text-emerald-900'
                  : isCurrent
                  ? 'bg-slate-50 border-slate-300 text-slate-700'
                  : 'bg-white border-slate-200/80 text-slate-400'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                  completed
                    ? `bg-emerald-600 text-white ${animateTick ? 'unikhoj-check-pop-anim' : ''}`
                    : isMilestoneDay
                    ? 'border border-dashed border-slate-300 text-slate-400'
                    : 'border border-slate-200 text-slate-400'
                }`}
              >
                {completed ? (
                  <AnimatedCheckTick animate={animateTick} className="w-3.5 h-3.5 text-white" />
                ) : (
                  <span className="text-[9px] font-medium tabular-nums">
                    {isMilestoneDay ? '★' : ''}
                  </span>
                )}
              </div>
              <span
                className={`text-[10.5px] font-medium tabular-nums leading-none ${
                  completed ? 'text-emerald-900' : 'text-slate-500'
                }`}
              >
                Day {day}
              </span>
            </div>
          );
        })}
      </div>

      {/* Minimal Milestone Progress Bar + Spaced Day 10 / 20 / 30 / 40 Track */}
      <div
        data-testid="continuous-streak-track"
        className="space-y-2 pt-0.5"
        role="progressbar"
        aria-valuenow={nextMilestone.progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="10-Day Interval Milestone Progress"
      >
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
          <span>
            Cycle progress · Day {dayWindow.startDay}–{dayWindow.endDay}
          </span>
          <span
            data-testid="continuous-next-milestone"
            className="font-medium text-slate-700"
          >
            Next: Day {nextMilestone.nextTarget} ({nextMilestone.progressPercent}%)
          </span>
        </div>

        <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
          <svg
            viewBox="0 0 100 4"
            preserveAspectRatio="none"
            className="w-full h-full block"
            aria-hidden="true"
          >
            <rect
              x="0"
              y="0"
              height="4"
              width={Math.max(4, nextMilestone.progressPercent)}
              rx="0"
              className="fill-slate-900 transition-all duration-300"
            />
          </svg>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {milestonePerks.map((perk) => {
            const reached = perk.unlocked;
            return (
              <button
                key={perk.id}
                type="button"
                data-testid={`streak-milestone-${perk.requiredDay}`}
                onClick={() => setShowMilestonesDrawer(true)}
                className={`px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                  reached
                    ? 'bg-emerald-50/70 border-emerald-200/90 text-emerald-900 hover:bg-emerald-50'
                    : 'bg-slate-50/60 border-slate-200/80 text-slate-500 hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] font-semibold tabular-nums leading-none">
                      Day {perk.requiredDay}
                    </span>
                  </div>
                  <p className="text-[10px] truncate mt-0.5 leading-tight opacity-85">
                    {perk.title}
                  </p>
                </div>
                {reached ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Expandable Spaced Milestone Rewards Drawer (Day 10, Day 20, Day 30, Day 40) */}
      {showMilestonesDrawer && (
        <div
          data-testid="account-streak-rewards-vault"
          className="pt-2.5 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-2 animate-fadeIn"
        >
          {milestonePerks.map((perk) => {
            const isPriorityPass = perk.catalogRewardId === 'priority-counseling-pass';
            const isDownload =
              perk.catalogRewardId === 'scholarship-guide-pdf' ||
              perk.catalogRewardId === 'fee-waiver-checklist';

            return (
              <div
                key={perk.id}
                data-testid={`streak-perk-${perk.id}`}
                className={`p-2.5 rounded-lg border flex items-center justify-between gap-2.5 ${
                  perk.unlocked
                    ? 'bg-emerald-50/45 border-emerald-200/90'
                    : 'bg-slate-50/60 border-slate-200/80'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 tabular-nums">
                      Day {perk.requiredDay}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      {perk.title}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {isPriorityPass && claimedPassCode
                      ? `Active Pass: ${claimedPassCode}`
                      : perk.subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  data-testid={`streak-claim-${perk.id}`}
                  disabled={!perk.unlocked}
                  onClick={() => handlePerkAction(perk)}
                  className={`shrink-0 h-7 px-2.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                    perk.unlocked
                      ? perk.claimed
                        ? 'bg-emerald-600 text-white cursor-pointer'
                        : 'bg-slate-900 hover:bg-slate-800 text-white cursor-pointer'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {perk.unlocked ? (
                    <>
                      {isDownload ? (
                        <Download className="w-3 h-3" />
                      ) : (
                        <Check className="w-3 h-3" />
                      )}
                      <span>
                        {perk.claimed
                          ? isDownload
                            ? 'Saved'
                            : 'Active'
                          : perk.actionLabel}
                      </span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-2.5 h-2.5" />
                      <span>Day {perk.requiredDay}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
