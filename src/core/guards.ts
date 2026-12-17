import { isSameMonth } from './dateUtils';
import { LEGACY_BUSINESS_ID } from './ledger';
import type { BudgetGuard, TideStatus, Transaction } from './types';

export interface GuardProgress {
  spentMinor: number;
  remainingMinor: number;
  percentage: number;
  status: TideStatus;
}

export function computeGuardProgress(
  guard: BudgetGuard,
  transactions: Transaction[],
  refDate: Date = new Date(),
): GuardProgress {
  let spentMinor = 0;

  for (const tx of transactions) {
    if (tx.workspace !== guard.workspace) continue;
    if (
      guard.workspace === 'business' &&
      (tx.businessId ?? LEGACY_BUSINESS_ID) !== (guard.businessId ?? LEGACY_BUSINESS_ID)
    ) {
      continue;
    }
    if (tx.type !== 'expense') continue;
    if (tx.categoryId !== guard.categoryId) continue;
    if (!isSameMonth(tx.timestamp, refDate)) continue;
    spentMinor += tx.amountMinor;
  }

  const remainingMinor = guard.limitMinor - spentMinor;
  const rawPct =
    guard.limitMinor > 0
      ? (spentMinor / guard.limitMinor) * 100
      : spentMinor > 0
        ? 101
        : 0;

  const percentage = Math.max(0, Math.round(rawPct));

  let status: TideStatus;
  if (rawPct > 100) {
    status = 'over-brim';
  } else if (rawPct >= 90) {
    status = 'near-brim';
  } else if (rawPct >= 70) {
    status = 'cozy';
  } else {
    status = 'calm';
  }

  return {
    spentMinor,
    remainingMinor,
    percentage,
    status,
  };
}

export function getTideStatusLabel(status: TideStatus): string {
  switch (status) {
    case 'calm':
      return 'Calm';
    case 'cozy':
      return 'Cozy';
    case 'near-brim':
      return 'Near brim';
    case 'over-brim':
      return 'Over brim';
  }
}
