import { beforeEach, describe, expect, it } from 'vitest';
import {
  computeDepositStreakWeeks,
  computeGoalPace,
  computeGoalSavingDuration,
  computeWithdrawImpactDays,
} from '../goals';
import type { SavingsGoal } from '../types';
import { useFlowStore } from '../../state/useFlowStore';

const REF_NOW = new Date('2026-06-15T10:00:00.000Z');

function makeGoal(overrides: Partial<SavingsGoal> = {}): SavingsGoal {
  return {
    id: 'goal-test-1',
    workspace: 'personal',
    name: 'MacBook Air',
    targetMinor: 6_000_000, // ₱60,000.00
    savedMinor: 2_000_000, // ₱20,000.00
    icon: 'laptop',
    swatch: 'sage',
    targetDate: '2026-08-14', // 60 days from REF_NOW
    createdAt: '2026-05-16T10:00:00.000Z', // 30 days before REF_NOW
    locked: true,
    contributions: [
      { id: 'c1', amountMinor: 1_000_000, timestamp: '2026-06-14T08:00:00.000Z', note: 'Week 2' },
      { id: 'c2', amountMinor: 1_000_000, timestamp: '2026-06-07T08:00:00.000Z', note: 'Week 1' },
    ],
    ...overrides,
  };
}

describe('Dream Vault goals pace, streak, and Locked Pot impact', () => {
  it('computes daily/weekly pace needed, ETA, and ahead/behind status accurately', () => {
    const goal = makeGoal();
    const pace = computeGoalPace(goal, REF_NOW);

    expect(pace.daysRemaining).toBeGreaterThanOrEqual(60);
    expect(pace.dailyNeededMinor).toBeGreaterThan(60_000);
    expect(pace.weeklyNeededMinor).toBeGreaterThan(400_000);
    expect(pace.estimatedBuyDateIso).not.toBeNull();
    expect(pace.streakWeeks).toBeGreaterThanOrEqual(2);
    expect(['on-track', 'ahead', 'behind']).toContain(pace.status);
  });

  it('detects bought and achieved states cleanly', () => {
    const achieved = computeGoalPace(makeGoal({ savedMinor: 6_000_000 }), REF_NOW);
    expect(achieved.status).toBe('achieved');

    const bought = computeGoalPace(
      makeGoal({ savedMinor: 6_000_000, boughtAt: '2026-06-14T12:00:00.000Z' }),
      REF_NOW,
    );
    expect(bought.status).toBe('bought');
  });

  it('computes realistic Locked Pot withdrawal delay in days', () => {
    const goal = makeGoal({
      savedMinor: 2_000_000,
      targetMinor: 6_000_000,
      createdAt: '2026-05-26T10:00:00.000Z', // 20 days -> avg ~100,000 minor/day (₱1,000/day)
      contributions: [
        { id: 'c1', amountMinor: 2_000_000, timestamp: '2026-05-26T10:00:00.000Z' },
      ],
    });
    // Withdrawing ₱5,000 (500,000 minor) at ₱1,000/day pace -> ~5 days delay
    const impactDays = computeWithdrawImpactDays(goal, 500_000, REF_NOW);
    expect(impactDays).toBe(5);
  });

  it('counts consecutive weekly deposit streaks', () => {
    const streak = computeDepositStreakWeeks(
      [
        { id: '1', amountMinor: 50_000, timestamp: '2026-06-15T09:00:00.000Z' },
        { id: '2', amountMinor: 50_000, timestamp: '2026-06-08T09:00:00.000Z' },
        { id: '3', amountMinor: 50_000, timestamp: '2026-06-01T09:00:00.000Z' },
      ],
      REF_NOW,
    );
    expect(streak).toBe(3);
  });

  it('computes human-friendly saving duration phrases for Share Win cards', () => {
    const achieved = computeGoalSavingDuration(
      makeGoal({
        savedMinor: 6_000_000,
        createdAt: '2026-05-16T10:00:00.000Z',
        boughtAt: '2026-06-15T10:00:00.000Z',
      }),
      REF_NOW,
    );
    expect(achieved.days).toBe(30);
    expect(achieved.phrase).toBe('Saved in 4 weeks');

    const activeShort = computeGoalSavingDuration(
      makeGoal({
        savedMinor: 1_000_000,
        createdAt: '2026-06-10T10:00:00.000Z',
        contributions: [],
      }),
      REF_NOW,
    );
    expect(activeShort.phrase).toBe('Saving for 5 days');
  });
});

describe('useFlowStore Dream Vault actions', () => {
  beforeEach(() => {
    useFlowStore.getState().resetDemo();
  });

  it('supports create with photo & lock, edit, top-up history, withdraw, mark bought, and delete', () => {
    const store = useFlowStore.getState();

    const created = store.addGoal({
      name: 'Sony Camera',
      targetMinor: 500_000,
      savedMinor: 100_000,
      icon: 'gift',
      swatch: 'aqua',
      targetDate: '2026-12-31',
      imageDataUrl: 'data:image/webp;base64,AAAA',
      productUrl: 'https://example.com/camera',
      note: 'Cash only',
      locked: true,
    });

    expect(created.locked).toBe(true);
    expect(created.imageDataUrl).toBe('data:image/webp;base64,AAAA');
    expect(created.contributions).toHaveLength(1);

    // Edit
    useFlowStore.getState().updateGoal(created.id, { name: 'Sony ZV-E10', locked: true });
    let found = useFlowStore.getState().snapshot.goals.find((g) => g.id === created.id);
    expect(found?.name).toBe('Sony ZV-E10');

    // Top up to 100%
    useFlowStore.getState().topUpGoal(created.id, 400_000, undefined, 'Bonus');
    found = useFlowStore.getState().snapshot.goals.find((g) => g.id === created.id);
    expect(found?.savedMinor).toBe(500_000);
    expect(found?.contributions).toHaveLength(2);

    // Withdraw early
    useFlowStore.getState().withdrawFromGoal(created.id, 100_000, undefined, 'Emergency');
    found = useFlowStore.getState().snapshot.goals.find((g) => g.id === created.id);
    expect(found?.savedMinor).toBe(400_000);
    expect(found?.contributions?.[0].amountMinor).toBe(-100_000);

    // Top back up & Mark as Bought
    useFlowStore.getState().topUpGoal(created.id, 100_000);
    const txCountBefore = useFlowStore.getState().snapshot.transactions.length;
    useFlowStore.getState().markGoalBought(created.id, { logExpense: true });

    found = useFlowStore.getState().snapshot.goals.find((g) => g.id === created.id);
    expect(found?.boughtAt).toBeTruthy();
    expect(found?.boughtTransactionId).toBeTruthy();
    expect(useFlowStore.getState().snapshot.transactions.length).toBe(txCountBefore + 1);

    // Delete
    useFlowStore.getState().deleteGoal(created.id);
    expect(useFlowStore.getState().snapshot.goals.some((g) => g.id === created.id)).toBe(false);
  });
});
