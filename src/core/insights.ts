import { formatShortDate, formatShortWeekday, toLocalDateKey } from './dateUtils';
import {
  countCalmDays,
  getActiveBusinessId,
  getDefaultBusinessId,
  matchesScope,
} from './ledger';
import { allocateLargestRemainderPercentages } from './summaryBuilder';
import type {
  Category,
  CustomSummaryCategoryRow,
  CustomSummaryWalletRow,
  FlowSnapshot,
  Wallet,
  WorkspaceScope,
} from './types';

export interface DailySeriesPoint {
  label: string;
  expenseMinor: number;
  incomeMinor: number;
}

export interface InsightsReport {
  totalExpenseMinor: number;
  totalIncomeMinor: number;
  netMinor: number;
  byCategory: CustomSummaryCategoryRow[];
  byWallet: CustomSummaryWalletRow[];
  dailySeries: DailySeriesPoint[];
  calmDays: number;
  headline: string;
}

export function computeInsights(
  snapshot: FlowSnapshot,
  workspace: WorkspaceScope,
  periodDays: 7 | 30 | 90,
  refDate: Date = new Date(),
  businessId?: string,
): InsightsReport {
  const dayBuckets = new Map<string, { label: string; expenseMinor: number; incomeMinor: number }>();
  const orderedKeys: string[] = [];

  for (let offset = periodDays - 1; offset >= 0; offset -= 1) {
    const day = new Date(
      refDate.getFullYear(),
      refDate.getMonth(),
      refDate.getDate() - offset,
    );
    const key = toLocalDateKey(day);
    const label = periodDays === 7 ? formatShortWeekday(day) : formatShortDate(day.toISOString());
    orderedKeys.push(key);
    dayBuckets.set(key, { label, expenseMinor: 0, incomeMinor: 0 });
  }

  const fallbackId = getDefaultBusinessId(snapshot);
  const resolvedBusinessId =
    workspace === 'business' ? (businessId ?? getActiveBusinessId(snapshot)) : undefined;
  const wsCategories = snapshot.categories.filter((c) =>
    matchesScope(c, workspace, resolvedBusinessId, fallbackId),
  );
  const wsWallets = snapshot.wallets.filter((w) =>
    matchesScope(w, workspace, resolvedBusinessId, fallbackId),
  );
  const categoryMap = new Map<string, Category>(wsCategories.map((c) => [c.id, c]));
  const walletMap = new Map<string, Wallet>(wsWallets.map((w) => [w.id, w]));

  let totalExpenseMinor = 0;
  let totalIncomeMinor = 0;

  const catTotals = new Map<
    string,
    {
      categoryId: string;
      name: string;
      swatch: Category['swatch'];
      icon: string;
      totalMinor: number;
      count: number;
    }
  >();

  const walletTotals = new Map<
    string,
    {
      walletId: string;
      name: string;
      totalMinor: number;
      count: number;
    }
  >();

  for (const tx of snapshot.transactions) {
    if (!matchesScope(tx, workspace, resolvedBusinessId, fallbackId)) continue;
    const key = toLocalDateKey(tx.timestamp);
    const bucket = dayBuckets.get(key);
    if (!bucket) continue;

    if (tx.type === 'income') {
      totalIncomeMinor += tx.amountMinor;
      bucket.incomeMinor += tx.amountMinor;
    } else if (tx.type === 'expense') {
      totalExpenseMinor += tx.amountMinor;
      bucket.expenseMinor += tx.amountMinor;

      const category = categoryMap.get(tx.categoryId);
      const catKey = category?.id ?? tx.categoryId;
      const existingCat = catTotals.get(catKey);
      if (existingCat) {
        existingCat.totalMinor += tx.amountMinor;
        existingCat.count += 1;
      } else {
        catTotals.set(catKey, {
          categoryId: catKey,
          name: category?.name ?? 'Uncategorized',
          swatch: category?.swatch ?? 'stone',
          icon: category?.icon ?? 'tag',
          totalMinor: tx.amountMinor,
          count: 1,
        });
      }

      const wallet = walletMap.get(tx.walletId);
      const walletKey = wallet?.id ?? tx.walletId;
      const existingWallet = walletTotals.get(walletKey);
      if (existingWallet) {
        existingWallet.totalMinor += tx.amountMinor;
        existingWallet.count += 1;
      } else {
        walletTotals.set(walletKey, {
          walletId: walletKey,
          name: wallet?.name ?? 'Wallet',
          totalMinor: tx.amountMinor,
          count: 1,
        });
      }
    }
  }

  const sortedCategories = Array.from(catTotals.values()).sort((a, b) => {
    if (b.totalMinor !== a.totalMinor) return b.totalMinor - a.totalMinor;
    return a.name.localeCompare(b.name);
  });

  const percentages = allocateLargestRemainderPercentages(
    sortedCategories.map((row) => row.totalMinor),
  );

  const byCategory: CustomSummaryCategoryRow[] = sortedCategories.map((row, index) => ({
    ...row,
    percentage: percentages[index] ?? 0,
  }));

  const byWallet: CustomSummaryWalletRow[] = Array.from(walletTotals.values()).sort((a, b) => {
    if (b.totalMinor !== a.totalMinor) return b.totalMinor - a.totalMinor;
    return a.name.localeCompare(b.name);
  });

  const dailySeries: DailySeriesPoint[] = orderedKeys.map((key) => {
    const bucket = dayBuckets.get(key)!;
    return {
      label: bucket.label,
      expenseMinor: bucket.expenseMinor,
      incomeMinor: bucket.incomeMinor,
    };
  });

  const calmDays = countCalmDays(
    snapshot.transactions.filter((tx) => matchesScope(tx, workspace, resolvedBusinessId, fallbackId)),
    workspace,
    periodDays,
    refDate,
    resolvedBusinessId,
  );
  const netMinor = totalIncomeMinor - totalExpenseMinor;

  let headline: string;
  if (totalExpenseMinor === 0 && totalIncomeMinor === 0) {
    headline = `Quiet stretch across the last ${periodDays} days with no recorded flows.`;
  } else if (byCategory.length === 0) {
    headline = `Inflows only across the last ${periodDays} days, with ${calmDays} calm days logged.`;
  } else {
    const leader = byCategory[0];
    const scopeText = workspace === 'business' ? 'business outlays' : 'spending';
    headline = `${leader.name} led ${scopeText} at ${leader.percentage}% over the last ${periodDays} days, with ${calmDays} calm days.`;
  }

  return {
    totalExpenseMinor,
    totalIncomeMinor,
    netMinor,
    byCategory,
    byWallet,
    dailySeries,
    calmDays,
    headline,
  };
}
