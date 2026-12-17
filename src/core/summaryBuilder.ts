import { formatDateSpan } from './dateUtils';
import {
  getActiveBusiness,
  getActiveBusinessId,
  getDefaultBusinessId,
  matchesScope,
} from './ledger';
import { formatMoney } from './moneyFormat';
import type {
  Category,
  CustomSummary,
  CustomSummaryCategoryRow,
  CustomSummaryWalletRow,
  FlowSnapshot,
  Transaction,
  Wallet,
} from './types';

export function allocateLargestRemainderPercentages(totals: number[]): number[] {
  const sum = totals.reduce((acc, value) => acc + Math.max(0, value), 0);
  if (sum <= 0 || totals.length === 0) {
    return totals.map(() => 0);
  }

  const exact = totals.map((value) => (Math.max(0, value) / sum) * 100);
  const floors = exact.map((value) => Math.floor(value));
  let remainder = 100 - floors.reduce((acc, value) => acc + value, 0);

  const ranked = exact
    .map((value, index) => ({ index, frac: value - floors[index] }))
    .sort((a, b) => {
      if (b.frac !== a.frac) return b.frac - a.frac;
      return a.index - b.index;
    });

  for (let i = 0; i < ranked.length && remainder > 0; i += 1) {
    floors[ranked[i].index] += 1;
    remainder -= 1;
  }

  return floors;
}

function joinNaturalList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function buildNarratives(params: {
  workspace: FlowSnapshot['activeWorkspace'];
  businessName?: string;
  count: number;
  dateSpanLabel: string;
  totalExpenseMinor: number;
  totalIncomeMinor: number;
  totalTransferMinor: number;
  netMinor: number;
  byCategory: CustomSummaryCategoryRow[];
  byWallet: CustomSummaryWalletRow[];
  currency: FlowSnapshot['preferences']['currency'];
}): { narrative: string; privacyNarrative: string } {
  const {
    workspace,
    count,
    dateSpanLabel,
    totalExpenseMinor,
    totalIncomeMinor,
    totalTransferMinor,
    netMinor,
    byCategory,
    byWallet,
    currency,
  } = params;

  const scopeWord = workspace === 'business' ? 'business' : 'selected';
  const entryWord = count === 1 ? 'entry' : 'entries';

  if (count === 0) {
    return {
      narrative: 'No entries selected yet. Pick items from activity to build a summary.',
      privacyNarrative: 'No entries selected yet. Pick items from activity to build a summary.',
    };
  }

  const hasExpenses = totalExpenseMinor > 0;
  const hasIncome = totalIncomeMinor > 0;
  const hasTransfers = totalTransferMinor > 0;
  const isMixed =
    (hasExpenses && hasIncome) ||
    (hasExpenses && hasTransfers) ||
    (hasIncome && hasTransfers);

  const primaryWallet = byWallet[0]?.name;
  const topRow = byCategory[0];
  const tiedLeaders = topRow
    ? byCategory.filter((row) => row.totalMinor === topRow.totalMinor)
    : [];

  if (isMixed) {
    const netFormatted = formatMoney(netMinor, currency, { showPlus: netMinor > 0 });
    const narrative = `${count} ${scopeWord} ${entryWord} across ${dateSpanLabel} settled to ${netFormatted} net across ${byCategory.length} categories.`;
    const privacyNarrative = `${count} ${scopeWord} ${entryWord} across ${dateSpanLabel} spanning ${byCategory.length} categories.`;
    return { narrative, privacyNarrative };
  }

  const headlineMinor = hasExpenses
    ? totalExpenseMinor
    : hasIncome
      ? totalIncomeMinor
      : totalTransferMinor;
  const totalFormatted = formatMoney(headlineMinor, currency);

  if (count === 1 && topRow) {
    const walletClause = primaryWallet ? ` via ${primaryWallet}` : '';
    return {
      narrative: `One ${scopeWord} entry of ${totalFormatted} under ${topRow.name} on ${dateSpanLabel}${walletClause}.`,
      privacyNarrative: `One ${scopeWord} entry recorded under ${topRow.name} on ${dateSpanLabel}.`,
    };
  }

  if (byCategory.length === 1 && topRow) {
    const walletClause = primaryWallet ? ` mostly via ${primaryWallet}` : '';
    return {
      narrative: `${count} ${topRow.name} ${entryWord} totaled ${totalFormatted} across ${dateSpanLabel}${walletClause}.`,
      privacyNarrative: `All ${count} ${scopeWord} ${entryWord} fell under ${topRow.name} across ${dateSpanLabel}.`,
    };
  }

  if (tiedLeaders.length >= 2) {
    const names = joinNaturalList(tiedLeaders.slice(0, 3).map((row) => row.name));
    return {
      narrative: `${count} ${scopeWord} ${entryWord} totaling ${totalFormatted} across ${dateSpanLabel}, led evenly by ${names}.`,
      privacyNarrative: `${count} ${scopeWord} ${entryWord} across ${dateSpanLabel}, led evenly by ${names}.`,
    };
  }

  if (topRow) {
    const walletClause = primaryWallet ? `, primarily via ${primaryWallet}` : '';
    return {
      narrative: `${count} ${scopeWord} ${entryWord} totaling ${totalFormatted} across ${dateSpanLabel}, with ${topRow.name} leading at ${topRow.percentage}%${walletClause}.`,
      privacyNarrative: `${count} ${scopeWord} ${entryWord} across ${dateSpanLabel}, with ${topRow.name} leading at ${topRow.percentage}% share.`,
    };
  }

  return {
    narrative: `${count} ${scopeWord} ${entryWord} totaling ${totalFormatted} across ${dateSpanLabel}.`,
    privacyNarrative: `${count} ${scopeWord} ${entryWord} grouped across ${dateSpanLabel}.`,
  };
}

export function buildCustomSummary(
  snapshot: FlowSnapshot,
  transactionIds: string[],
  customTitle?: string,
  businessId?: string,
): CustomSummary {
  const workspace = snapshot.activeWorkspace;
  const fallbackId = getDefaultBusinessId(snapshot);
  const resolvedBusinessId =
    workspace === 'business' ? (businessId ?? getActiveBusinessId(snapshot)) : undefined;
  const resolvedBusiness =
    workspace === 'business'
      ? (snapshot.businesses?.find((biz) => biz.id === resolvedBusinessId) ??
        getActiveBusiness(snapshot))
      : undefined;
  const businessName = resolvedBusiness?.name;
  const idSet = new Set(transactionIds);

  const items: Transaction[] = snapshot.transactions
    .filter((tx) => matchesScope(tx, workspace, resolvedBusinessId, fallbackId) && idSet.has(tx.id))
    .sort((a, b) => {
      const diff = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
      if (diff !== 0) return diff;
      return a.id.localeCompare(b.id);
    });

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
  let totalTransferMinor = 0;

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

  for (const tx of items) {
    if (tx.type === 'expense') {
      totalExpenseMinor += tx.amountMinor;
    } else if (tx.type === 'income') {
      totalIncomeMinor += tx.amountMinor;
    } else if (tx.type === 'transfer') {
      totalTransferMinor += tx.amountMinor;
    }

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

  const netMinor = totalIncomeMinor - totalExpenseMinor;
  const dateSpanLabel = formatDateSpan(items.map((tx) => tx.timestamp));
  const title =
    customTitle && customTitle.trim().length > 0
      ? customTitle.trim()
      : workspace === 'business'
        ? 'Business expense summary'
        : 'Selected flow summary';

  const { narrative, privacyNarrative } = buildNarratives({
    workspace,
    businessName,
    count: items.length,
    dateSpanLabel,
    totalExpenseMinor,
    totalIncomeMinor,
    totalTransferMinor,
    netMinor,
    byCategory,
    byWallet,
    currency: snapshot.preferences.currency,
  });

  return {
    workspace,
    businessId: workspace === 'business' ? resolvedBusinessId : undefined,
    businessName,
    title,
    transactionIds: items.map((tx) => tx.id),
    count: items.length,
    totalExpenseMinor,
    totalIncomeMinor,
    totalTransferMinor,
    netMinor,
    dateSpanLabel,
    byCategory,
    byWallet,
    items,
    narrative,
    privacyNarrative,
  };
}
