import type { GoalContribution, SavingsGoal } from './types';

export type GoalMilestone = 0 | 25 | 50 | 75 | 100;

export interface GoalProgress {
  percentage: number;
  remainingMinor: number;
  milestone: GoalMilestone;
}

export type GoalPaceStatus =
  | 'bought'
  | 'achieved'
  | 'ahead'
  | 'on-track'
  | 'behind'
  | 'overdue'
  | 'steady';

export interface GoalPaceSummary {
  status: GoalPaceStatus;
  daysRemaining: number | null;
  dailyNeededMinor: number | null;
  weeklyNeededMinor: number | null;
  avgDailyPaceMinor: number;
  estimatedDaysToGoal: number | null;
  estimatedBuyDateIso: string | null;
  /** Positive = ahead of target date, negative = behind target date */
  deltaDays: number;
  /** Consecutive calendar weeks with at least one positive deposit */
  streakWeeks: number;
  depositCount: number;
}

const MS_PER_DAY = 86_400_000;

function parseDateSafe(iso?: string): Date | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getIsoWeekKey(date: Date): string {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / MS_PER_DAY + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function computeGoalProgress(goal: SavingsGoal): GoalProgress {
  const safeSaved = Math.max(0, goal.savedMinor);
  const safeTarget = Math.max(0, goal.targetMinor);
  const rawPct = safeTarget > 0 ? (safeSaved / safeTarget) * 100 : 0;
  const percentage = Math.max(0, Math.min(100, Math.round(rawPct)));
  const remainingMinor = Math.max(0, safeTarget - safeSaved);

  let milestone: GoalMilestone = 0;
  if (rawPct >= 100) {
    milestone = 100;
  } else if (rawPct >= 75) {
    milestone = 75;
  } else if (rawPct >= 50) {
    milestone = 50;
  } else if (rawPct >= 25) {
    milestone = 25;
  }

  return {
    percentage,
    remainingMinor,
    milestone,
  };
}

/**
 * Counts consecutive calendar weeks (ending this week or last week) that have at
 * least one positive deposit into this goal.
 */
export function computeDepositStreakWeeks(
  contributions: GoalContribution[] | undefined,
  now: Date = new Date(),
): number {
  if (!contributions || contributions.length === 0) return 0;

  const activeWeeks = new Set<string>();
  for (const item of contributions) {
    if (item.amountMinor <= 0) continue;
    const d = parseDateSafe(item.timestamp);
    if (d) {
      activeWeeks.add(getIsoWeekKey(d));
    }
  }
  if (activeWeeks.size === 0) return 0;

  // Start checking from the current week; if no deposit yet this week, allow last week to keep streak alive
  let cursor = new Date(now.getTime());
  if (!activeWeeks.has(getIsoWeekKey(cursor))) {
    cursor = new Date(cursor.getTime() - 7 * MS_PER_DAY);
    if (!activeWeeks.has(getIsoWeekKey(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (activeWeeks.has(getIsoWeekKey(cursor)) && streak < 104) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 7 * MS_PER_DAY);
  }
  return streak;
}

/**
 * Computes Smart Pace & ETA metrics: daily/weekly savings required for targetDate,
 * live On Track / Ahead / Behind status, dynamic Estimated Buy Date, and deposit streak.
 */
export function computeGoalPace(
  goal: SavingsGoal,
  now: Date = new Date(),
): GoalPaceSummary {
  const progress = computeGoalProgress(goal);
  const contributions = goal.contributions ?? [];
  const deposits = contributions.filter((c) => c.amountMinor > 0);
  const streakWeeks = computeDepositStreakWeeks(contributions, now);

  // Average daily saving pace from real deposit history (or fallback to savedMinor / elapsed days)
  let avgDailyPaceMinor = 0;
  const nowMs = now.getTime();

  if (deposits.length > 0) {
    let earliestMs = nowMs;
    let totalDeposited = 0;
    for (const d of deposits) {
      totalDeposited += d.amountMinor;
      const dt = parseDateSafe(d.timestamp);
      if (dt && dt.getTime() < earliestMs) {
        earliestMs = dt.getTime();
      }
    }
    const createdDate = parseDateSafe(goal.createdAt);
    if (createdDate && createdDate.getTime() < earliestMs) {
      earliestMs = createdDate.getTime();
    }
    const elapsedDays = Math.max(1, (nowMs - earliestMs) / MS_PER_DAY);
    avgDailyPaceMinor = Math.round(totalDeposited / elapsedDays);
  } else if (goal.savedMinor > 0) {
    const createdDate = parseDateSafe(goal.createdAt);
    const elapsedDays = createdDate
      ? Math.max(1, (nowMs - createdDate.getTime()) / MS_PER_DAY)
      : 14;
    avgDailyPaceMinor = Math.round(goal.savedMinor / elapsedDays);
  }

  // Target date math
  const targetDate = parseDateSafe(goal.targetDate);
  let daysRemaining: number | null = null;
  let dailyNeededMinor: number | null = null;
  let weeklyNeededMinor: number | null = null;

  if (targetDate) {
    const endOfTargetDay = new Date(targetDate.getTime());
    endOfTargetDay.setHours(23, 59, 59, 999);
    daysRemaining = Math.ceil((endOfTargetDay.getTime() - nowMs) / MS_PER_DAY);

    if (daysRemaining > 0 && progress.remainingMinor > 0) {
      dailyNeededMinor = Math.ceil(progress.remainingMinor / daysRemaining);
      weeklyNeededMinor = Math.ceil(progress.remainingMinor / Math.max(1, daysRemaining / 7));
    } else if (progress.remainingMinor > 0) {
      dailyNeededMinor = progress.remainingMinor;
      weeklyNeededMinor = progress.remainingMinor;
    }
  }

  // Estimated Buy Date from real saving pace
  let estimatedDaysToGoal: number | null = null;
  let estimatedBuyDateIso: string | null = null;
  if (progress.remainingMinor > 0 && avgDailyPaceMinor > 0) {
    estimatedDaysToGoal = Math.min(3650, Math.ceil(progress.remainingMinor / avgDailyPaceMinor));
    estimatedBuyDateIso = new Date(nowMs + estimatedDaysToGoal * MS_PER_DAY).toISOString();
  }

  // Resolve status badge
  let status: GoalPaceStatus = 'steady';
  let deltaDays = 0;

  if (goal.boughtAt) {
    status = 'bought';
  } else if (progress.remainingMinor <= 0) {
    status = 'achieved';
  } else if (daysRemaining !== null && daysRemaining <= 0) {
    status = 'overdue';
    deltaDays = daysRemaining;
  } else if (daysRemaining !== null && estimatedDaysToGoal !== null) {
    deltaDays = daysRemaining - estimatedDaysToGoal;
    if (deltaDays >= 2) {
      status = 'ahead';
    } else if (deltaDays <= -2) {
      status = 'behind';
    } else {
      status = 'on-track';
    }
  } else if (daysRemaining !== null && targetDate) {
    // Fallback when no deposits yet: compare elapsed time vs percentage saved
    const createdDate = parseDateSafe(goal.createdAt);
    if (createdDate && targetDate.getTime() > createdDate.getTime()) {
      const totalSpanDays = Math.max(1, (targetDate.getTime() - createdDate.getTime()) / MS_PER_DAY);
      const elapsedDays = Math.max(0, (nowMs - createdDate.getTime()) / MS_PER_DAY);
      const expectedPct = (elapsedDays / totalSpanDays) * 100;
      const diffPct = progress.percentage - expectedPct;
      if (diffPct >= 8) {
        status = 'ahead';
      } else if (diffPct <= -10) {
        status = 'behind';
      } else {
        status = 'on-track';
      }
    } else {
      status = 'on-track';
    }
  }

  return {
    status,
    daysRemaining,
    dailyNeededMinor,
    weeklyNeededMinor,
    avgDailyPaceMinor,
    estimatedDaysToGoal,
    estimatedBuyDateIso,
    deltaDays,
    streakWeeks,
    depositCount: deposits.length,
  };
}

/**
 * Calculates how many days withdrawing `withdrawMinor` early will push back
 * reaching this goal (used by the Locked Pot warning).
 */
export function computeWithdrawImpactDays(
  goal: SavingsGoal,
  withdrawMinor: number,
  now: Date = new Date(),
): number {
  const safeWithdraw = Math.max(0, Math.min(goal.savedMinor, Math.round(withdrawMinor)));
  if (safeWithdraw <= 0) return 0;

  const pace = computeGoalPace(goal, now);
  // Prefer actual saving pace; otherwise target daily pace; otherwise 90-day baseline
  const dailyRate =
    pace.avgDailyPaceMinor > 0
      ? pace.avgDailyPaceMinor
      : pace.dailyNeededMinor && pace.dailyNeededMinor > 0
        ? pace.dailyNeededMinor
        : Math.max(1, Math.round(goal.targetMinor / 90));

  return Math.max(1, Math.round(safeWithdraw / dailyRate));
}

export interface GoalSavingDuration {
  days: number;
  label: string;
  phrase: string;
}

/**
 * Computes how long the user spent saving (ipon) for this goal, from its
 * creation or earliest deposit up to boughtAt (or now).
 */
export function computeGoalSavingDuration(
  goal: SavingsGoal,
  now: Date = new Date(),
): GoalSavingDuration {
  const endDate = parseDateSafe(goal.boughtAt) ?? now;
  const endMs = endDate.getTime();

  let startMs = parseDateSafe(goal.createdAt)?.getTime() ?? endMs;
  for (const c of goal.contributions ?? []) {
    const dt = parseDateSafe(c.timestamp);
    if (dt && dt.getTime() < startMs) {
      startMs = dt.getTime();
    }
  }

  const days = Math.max(1, Math.round(Math.max(0, endMs - startMs) / MS_PER_DAY) || 1);

  let label: string;
  if (days === 1) {
    label = '1 day';
  } else if (days < 14) {
    label = `${days} days`;
  } else if (days < 60) {
    const weeks = Math.round(days / 7);
    label = weeks === 1 ? '1 week' : `${weeks} weeks`;
  } else {
    const months = Math.round(days / 30);
    label = months === 1 ? '1 month' : `${months} months`;
  }

  const isDone = Boolean(goal.boughtAt) || computeGoalProgress(goal).percentage >= 100;
  const phrase = isDone ? `Saved in ${label}` : `Saving for ${label}`;

  return { days, label, phrase };
}
