import {
  formatDayGroupLabel,
  getDaysLeftInMonth,
  isSameMonth,
  toLocalDateKey,
} from './dateUtils';
import type {
  BudgetGuard,
  BusinessProfile,
  Category,
  FlowSnapshot,
  SavingsGoal,
  Transaction,
  TransactionType,
  Wallet,
  WorkspaceScope,
} from './types';

export interface MonthlyTotals {
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
}

export interface DayTransactionGroup {
  dateKey: string;
  label: string;
  totalExpenseMinor: number;
  totalIncomeMinor: number;
  items: Transaction[];
}

/**
 * Business id given to Business records saved before multi-business support.
 * normalizeSnapshot stamps these explicitly, so this is only a last-resort fallback.
 */
export const LEGACY_BUSINESS_ID = 'biz-siteworks';

export interface BusinessScopedItem {
  workspace: WorkspaceScope;
  businessId?: string;
}

/**
 * Strict workspace and business membership check.
 * Personal items ignore businessId. Business items must belong to `businessId`
 * (defaulting to `defaultBusinessId` so separate businesses never mix).
 */
export function matchesScope(
  item: BusinessScopedItem,
  workspace: WorkspaceScope,
  businessId?: string,
  defaultBusinessId: string = LEGACY_BUSINESS_ID,
): boolean {
  if (item.workspace !== workspace) return false;
  if (workspace !== 'business') return true;
  const targetBusinessId = businessId ?? defaultBusinessId;
  return (item.businessId ?? defaultBusinessId) === targetBusinessId;
}

function resolveBusinessId<T extends BusinessScopedItem>(
  items: readonly T[],
  businessId?: string,
  fallbackBusinessId: string = LEGACY_BUSINESS_ID,
): string {
  if (businessId) return businessId;
  const firstBusinessItem = items.find((item) => item.workspace === 'business');
  return firstBusinessItem?.businessId ?? fallbackBusinessId;
}

export function getActiveBusiness(snapshot: FlowSnapshot): BusinessProfile {
  const list = snapshot.businesses ?? [];
  return (
    list.find((biz) => biz.id === snapshot.activeBusinessId) ??
    list[0] ?? { id: LEGACY_BUSINESS_ID, name: 'Site Works Co.', swatch: 'slate' }
  );
}

export function getActiveBusinessId(snapshot: FlowSnapshot): string {
  return getActiveBusiness(snapshot).id;
}

export function getDefaultBusinessId(snapshot: FlowSnapshot): string {
  return snapshot.businesses?.[0]?.id ?? LEGACY_BUSINESS_ID;
}

/** Label for the current ledger: active business name, or 'Personal ledger'. */
export function getScopeLabel(snapshot: FlowSnapshot): string {
  return snapshot.activeWorkspace === 'business'
    ? getActiveBusiness(snapshot).name
    : 'Personal ledger';
}

export function getWorkspaceWallets(
  wallets: Wallet[],
  workspace: WorkspaceScope,
  includeArchived = false,
  businessId?: string,
): Wallet[] {
  const effectiveBusinessId =
    workspace === 'business' ? resolveBusinessId(wallets, businessId) : undefined;
  return wallets.filter(
    (wallet) =>
      matchesScope(wallet, workspace, effectiveBusinessId) && (includeArchived || !wallet.archived),
  );
}

export function getWorkspaceCategories(
  categories: Category[],
  workspace: WorkspaceScope,
  kind?: TransactionType,
  businessId?: string,
): Category[] {
  const effectiveBusinessId =
    workspace === 'business' ? resolveBusinessId(categories, businessId) : undefined;
  return categories.filter(
    (category) =>
      matchesScope(category, workspace, effectiveBusinessId) &&
      (kind ? category.kind === kind : true),
  );
}

export function getWorkspaceGuards(
  guards: BudgetGuard[],
  workspace: WorkspaceScope,
  businessId?: string,
): BudgetGuard[] {
  const effectiveBusinessId =
    workspace === 'business' ? resolveBusinessId(guards, businessId) : undefined;
  return guards.filter((guard) => matchesScope(guard, workspace, effectiveBusinessId));
}

export function getWorkspaceGoals(
  goals: SavingsGoal[],
  workspace: WorkspaceScope,
  businessId?: string,
): SavingsGoal[] {
  const effectiveBusinessId =
    workspace === 'business' ? resolveBusinessId(goals, businessId) : undefined;
  return goals.filter((goal) => matchesScope(goal, workspace, effectiveBusinessId));
}

export function getWorkspaceTransactions(
  transactions: Transaction[],
  workspace: WorkspaceScope,
  businessId?: string,
): Transaction[] {
  const effectiveBusinessId =
    workspace === 'business' ? resolveBusinessId(transactions, businessId) : undefined;
  return transactions
    .filter((tx) => matchesScope(tx, workspace, effectiveBusinessId))
    .sort((a, b) => {
      const diff = new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      if (diff !== 0) return diff;
      return b.id.localeCompare(a.id);
    });
}

export function computeWalletBalance(wallet: Wallet, transactions: Transaction[]): number {
  let balance = wallet.initialBalanceMinor;

  for (const tx of transactions) {
    if (tx.workspace !== wallet.workspace) continue;
    if (
      wallet.workspace === 'business' &&
      (tx.businessId ?? LEGACY_BUSINESS_ID) !== (wallet.businessId ?? LEGACY_BUSINESS_ID)
    ) {
      continue;
    }

    if (tx.type === 'income' && tx.walletId === wallet.id) {
      balance += tx.amountMinor;
    } else if (tx.type === 'expense' && tx.walletId === wallet.id) {
      balance -= tx.amountMinor;
    } else if (tx.type === 'transfer') {
      if (tx.walletId === wallet.id) {
        balance -= tx.amountMinor;
      }
      if (tx.toWalletId === wallet.id) {
        balance += tx.amountMinor;
      }
    }
  }

  return balance;
}

export function computeTotalBalance(
  wallets: Wallet[],
  transactions: Transaction[],
  workspace: WorkspaceScope,
  businessId?: string,
): number {
  const effectiveBusinessId =
    workspace === 'business' ? resolveBusinessId(wallets, businessId) : undefined;
  const wsWallets = getWorkspaceWallets(wallets, workspace, false, effectiveBusinessId);
  const wsTransactions = transactions.filter((tx) =>
    matchesScope(tx, workspace, effectiveBusinessId),
  );
  return wsWallets.reduce(
    (sum, wallet) => sum + computeWalletBalance(wallet, wsTransactions),
    0,
  );
}

export function computeMonthlyTotals(
  transactions: Transaction[],
  workspace: WorkspaceScope,
  refDate: Date | string = new Date(),
  businessId?: string,
): MonthlyTotals {
  const effectiveBusinessId =
    workspace === 'business' ? resolveBusinessId(transactions, businessId) : undefined;
  let incomeMinor = 0;
  let expenseMinor = 0;

  for (const tx of transactions) {
    if (!matchesScope(tx, workspace, effectiveBusinessId)) continue;
    if (!isSameMonth(tx.timestamp, refDate)) continue;

    if (tx.type === 'income') {
      incomeMinor += tx.amountMinor;
    } else if (tx.type === 'expense') {
      expenseMinor += tx.amountMinor;
    }
  }

  return {
    incomeMinor,
    expenseMinor,
    netMinor: incomeMinor - expenseMinor,
  };
}

export function computeSafeToSpendToday(
  snapshot: FlowSnapshot,
  workspace: WorkspaceScope,
  refDate: Date = new Date(),
  businessId?: string,
): number {
  const resolvedBusinessId =
    workspace === 'business' ? (businessId ?? getActiveBusinessId(snapshot)) : undefined;
  const fallbackId = getDefaultBusinessId(snapshot);
  const wsWallets = snapshot.wallets.filter(
    (wallet) => matchesScope(wallet, workspace, resolvedBusinessId, fallbackId) && !wallet.archived,
  );
  const wsTransactions = snapshot.transactions.filter((tx) =>
    matchesScope(tx, workspace, resolvedBusinessId, fallbackId),
  );
  const liquidMinor = wsWallets
    .filter((wallet) => wallet.type !== 'savings-vault')
    .reduce((sum, wallet) => sum + computeWalletBalance(wallet, wsTransactions), 0);

  const daysLeft = getDaysLeftInMonth(refDate);
  const wsGuards = snapshot.guards.filter((guard) =>
    matchesScope(guard, workspace, resolvedBusinessId, fallbackId),
  );

  if (wsGuards.length > 0) {
    let guardRemainingSum = 0;
    for (const guard of wsGuards) {
      const spent = wsTransactions.reduce((sum, tx) => {
        if (
          tx.type === 'expense' &&
          tx.categoryId === guard.categoryId &&
          isSameMonth(tx.timestamp, refDate)
        ) {
          return sum + tx.amountMinor;
        }
        return sum;
      }, 0);
      guardRemainingSum += Math.max(0, guard.limitMinor - spent);
    }

    const boundedPool = Math.min(Math.max(0, liquidMinor), guardRemainingSum);
    return Math.max(0, Math.floor(boundedPool / daysLeft));
  }

  return Math.max(0, Math.floor(Math.max(0, liquidMinor) / daysLeft));
}

export function groupTransactionsByDay(
  transactions: Transaction[],
  refDate: Date = new Date(),
): DayTransactionGroup[] {
  const sorted = [...transactions].sort((a, b) => {
    const diff = new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    if (diff !== 0) return diff;
    return b.id.localeCompare(a.id);
  });

  const groupMap = new Map<string, DayTransactionGroup>();

  for (const tx of sorted) {
    const dateKey = toLocalDateKey(tx.timestamp);
    let group = groupMap.get(dateKey);
    if (!group) {
      group = {
        dateKey,
        label: formatDayGroupLabel(tx.timestamp, refDate),
        totalExpenseMinor: 0,
        totalIncomeMinor: 0,
        items: [],
      };
      groupMap.set(dateKey, group);
    }

    group.items.push(tx);
    if (tx.type === 'expense') {
      group.totalExpenseMinor += tx.amountMinor;
    } else if (tx.type === 'income') {
      group.totalIncomeMinor += tx.amountMinor;
    }
  }

  return Array.from(groupMap.values());
}

export function countCalmDays(
  transactions: Transaction[],
  workspace: WorkspaceScope,
  windowDays = 7,
  refDate: Date = new Date(),
  businessId?: string,
): number {
  const effectiveBusinessId =
    workspace === 'business' ? resolveBusinessId(transactions, businessId) : undefined;
  const spendDateKeys = new Set<string>();

  for (const tx of transactions) {
    if (!matchesScope(tx, workspace, effectiveBusinessId) || tx.type !== 'expense') continue;
    spendDateKeys.add(toLocalDateKey(tx.timestamp));
  }

  let calm = 0;
  for (let offset = 0; offset < windowDays; offset += 1) {
    const day = new Date(
      refDate.getFullYear(),
      refDate.getMonth(),
      refDate.getDate() - offset,
    );
    const key = toLocalDateKey(day);
    if (!spendDateKeys.has(key)) {
      calm += 1;
    }
  }

  return calm;
}
