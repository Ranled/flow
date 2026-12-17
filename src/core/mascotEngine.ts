import { computeGuardProgress } from './guards';
import {
  getActiveBusinessId,
  getWorkspaceCategories,
  getWorkspaceGuards,
  getWorkspaceTransactions,
} from './ledger';
import { getGuardNote } from './mascotCopy';
import type {
  FlowSnapshot,
  MascotMood,
  MascotPreferences,
  SuitId,
  TideStatus,
  TransactionType,
  WorkspaceScope,
} from './types';

export interface MascotSuitContext {
  route: string;
  workspace: WorkspaceScope;
  txType?: TransactionType;
  nearBrim?: boolean;
  milestoneHit?: boolean;
}

export interface MascotMoodResult {
  mood: MascotMood;
  summaryLine: string;
}

export function resolveActiveSuit(
  prefs: MascotPreferences,
  context: MascotSuitContext,
): SuitId {
  if (!prefs.autoTailor) {
    return prefs.defaultSuitId;
  }

  if (context.milestoneHit || context.txType === 'income') {
    return '3d-happy';
  }

  if (context.txType === 'transfer') {
    return '3d-coach';
  }

  if (context.nearBrim) {
    return '3d-coach';
  }

  const route = context.route.toLowerCase();

  if (route.includes('insights') || route.includes('summary') || route.includes('stats')) {
    return '3d-focused';
  }

  if (route.includes('budgets')) {
    return '3d-coach';
  }

  if (route.includes('goals')) {
    return context.milestoneHit ? '3d-happy' : prefs.defaultSuitId;
  }

  if (
    context.workspace === 'business' &&
    (route === '/' ||
      route === '' ||
      route.includes('home') ||
      route.includes('wallets') ||
      route.includes('activity'))
  ) {
    return '3d-coach';
  }

  return prefs.defaultSuitId;
}

const STATUS_SEVERITY: Record<TideStatus, number> = {
  calm: 0,
  cozy: 1,
  'near-brim': 2,
  'over-brim': 3,
};

export function computeMascotMood(
  snapshot: FlowSnapshot,
  workspace: WorkspaceScope,
  refDate: Date = new Date(),
  businessId?: string,
): MascotMoodResult {
  if (snapshot.preferences.privacyEnabled) {
    return {
      mood: 'private',
      summaryLine:
        workspace === 'business'
          ? 'Business totals are masked behind frosted glass.'
          : 'Amounts stay frosted behind glass for quiet viewing.',
    };
  }

  const resolvedBusinessId =
    workspace === 'business' ? (businessId ?? getActiveBusinessId(snapshot)) : undefined;
  const wsTransactions = getWorkspaceTransactions(
    snapshot.transactions,
    workspace,
    resolvedBusinessId,
  );
  const wsCategories = getWorkspaceCategories(
    snapshot.categories,
    workspace,
    undefined,
    resolvedBusinessId,
  );
  const categoryNameById = new Map(wsCategories.map((c) => [c.id, c.name]));

  const wsGuards = getWorkspaceGuards(snapshot.guards, workspace, resolvedBusinessId);
  let highestGuard: { status: TideStatus; percentage: number; categoryName: string } | null = null;

  for (const guard of wsGuards) {
    const progress = computeGuardProgress(guard, wsTransactions, refDate);
    const categoryName = categoryNameById.get(guard.categoryId) ?? 'Spending';
    if (
      !highestGuard ||
      STATUS_SEVERITY[progress.status] > STATUS_SEVERITY[highestGuard.status] ||
      (progress.status === highestGuard.status && progress.percentage > highestGuard.percentage)
    ) {
      highestGuard = {
        status: progress.status,
        percentage: progress.percentage,
        categoryName,
      };
    }
  }

  if (
    highestGuard &&
    (highestGuard.status === 'near-brim' || highestGuard.status === 'over-brim')
  ) {
    return {
      mood: 'attentive',
      summaryLine: getGuardNote(highestGuard.status, highestGuard.categoryName, workspace),
    };
  }

  const cutoffMs = refDate.getTime() - 24 * 60 * 60 * 1000;
  const hasRecentIncome = wsTransactions.some(
    (tx) => tx.type === 'income' && new Date(tx.timestamp).getTime() >= cutoffMs,
  );

  if (hasRecentIncome) {
    return {
      mood: 'celebrating',
      summaryLine:
        workspace === 'business'
          ? 'Fresh client inflow landed cleanly on the business ledger.'
          : 'Recent inflow lifted your wallets. Smooth tide today.',
    };
  }

  if (highestGuard && highestGuard.status === 'cozy') {
    return {
      mood: 'steady',
      summaryLine: getGuardNote('cozy', highestGuard.categoryName, workspace),
    };
  }

  return {
    mood: 'steady',
    summaryLine:
      workspace === 'business'
        ? 'Business ledger is isolated and steady for the current cycle.'
        : 'Balances look tidy today with room left in your daily pace.',
  };
}
