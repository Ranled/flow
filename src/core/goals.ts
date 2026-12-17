import type { SavingsGoal } from './types';

export type GoalMilestone = 0 | 25 | 50 | 75 | 100;

export interface GoalProgress {
  percentage: number;
  remainingMinor: number;
  milestone: GoalMilestone;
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
