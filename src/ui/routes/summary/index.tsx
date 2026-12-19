import { type CSSProperties, type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  ListChecks,
  Pencil,
  PenLine,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { webShare } from '../../../adapters/web/webShare';
import {
  CURRENCIES,
  DEFAULT_CURRENCY,
  DEFAULT_SUIT_ID,
  SUIT_LIST,
  SWATCH_VARS,
} from '../../../core/constants';
import { formatDateSpan, formatShortDate, toLocalDateKey } from '../../../core/dateUtils';
import { exportSummaryCsv } from '../../../core/exportData';
import {
  getActiveBusiness,
  getScopeLabel,
  getWorkspaceCategories,
  getWorkspaceTransactions,
  getWorkspaceWallets,
  LEGACY_BUSINESS_ID,
} from '../../../core/ledger';
import { formatMoney, getCurrencySymbol, parseMajorToMinor } from '../../../core/moneyFormat';
import { SITEWORKS_BUSINESS_ID } from '../../../core/seedData';
import {
  allocateLargestRemainderPercentages,
  buildCustomSummary,
} from '../../../core/summaryBuilder';
import type {
  CurrencyCode,
  CustomSummary,
  CustomSummaryCategoryRow,
  CustomSummaryWalletRow,
  SuitId,
  Transaction,
  TransactionType,
  WorkspaceScope,
} from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { CategoryBadge } from '../../components/CategoryBadge';
import { MoneyAmount } from '../../components/MoneyAmount';
import { FlowPortrait } from '../../mascot/FlowPortrait';
import styles from './SummaryRoute.module.css';

const BUSINESS_DEMO_IDS = ['tx-b-01', 'tx-b-02', 'tx-b-03', 'tx-b-04'];
const CUSTOM_ITEM_PREFIX = 'custom-summary-';

interface CustomSummaryExpenseItem {
  id: string;
  title: string;
  amountMinor: number;
  categoryId: string;
  walletId: string;
  timestamp: string;
}

interface ItemOverride {
  title?: string;
  amountMinor?: number;
}

interface TitledBreakdownEntry {
  title: string;
  amountMinor: number;
  type: TransactionType;
  percentage: number;
}

type ActiveDrawer = 'none' | 'add' | 'edit';

let customItemCounter = 1;

function nextCustomItemId(): string {
  customItemCounter += 1;
  return `${CUSTOM_ITEM_PREFIX}${Date.now().toString(36)}-${customItemCounter.toString(36)}`;
}

function slugifyFilename(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'flow-summary';
}

function formatMinorForInput(amountMinor: number, currency: CurrencyCode): string {
  const cfg = CURRENCIES[currency] ?? CURRENCIES[DEFAULT_CURRENCY];
  const safe = Math.max(0, Math.round(Number.isFinite(amountMinor) ? amountMinor : 0));
  if (cfg.decimals === 0) {
    return String(safe);
  }
  const divisor = 10 ** cfg.decimals;
  const intPart = Math.floor(safe / divisor);
  const fracPart = safe % divisor;
  if (fracPart === 0) {
    return String(intPart);
  }
  return `${intPart}.${String(fracPart).padStart(cfg.decimals, '0')}`;
}

function joinNaturalList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function allocateNonZeroSharePercentages(totals: number[]): number[] {
  const base = allocateLargestRemainderPercentages(totals);
  if (base.length <= 1) return base;

  const adjusted = [...base];
  for (let i = 0; i < adjusted.length; i += 1) {
    if (totals[i] > 0 && adjusted[i] === 0) {
      let donorIndex = -1;
      let donorVal = 1;
      for (let j = 0; j < adjusted.length; j += 1) {
        if (adjusted[j] > donorVal) {
          donorVal = adjusted[j];
          donorIndex = j;
        }
      }
      if (donorIndex !== -1) {
        adjusted[donorIndex] -= 1;
        adjusted[i] += 1;
      }
    }
  }
  return adjusted;
}

function buildMergedNarratives(params: {
  workspace: WorkspaceScope;
  count: number;
  dateSpanLabel: string;
  totalExpenseMinor: number;
  totalIncomeMinor: number;
  totalTransferMinor: number;
  netMinor: number;
  byCategory: CustomSummaryCategoryRow[];
  byWallet: CustomSummaryWalletRow[];
  currency: CurrencyCode;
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
      narrative: 'No entries selected yet. Add custom expenses or pick items from activity.',
      privacyNarrative: 'No entries selected yet. Add custom expenses or pick items from activity.',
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
    return {
      narrative: `${count} ${scopeWord} ${entryWord} across ${dateSpanLabel} settled to ${netFormatted} net across ${byCategory.length} ${byCategory.length === 1 ? 'category' : 'categories'}.`,
      privacyNarrative: `${count} ${scopeWord} ${entryWord} across ${dateSpanLabel} spanning ${byCategory.length} ${byCategory.length === 1 ? 'category' : 'categories'}.`,
    };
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

export function SummaryRoute() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const snapshot = useFlowStore((s) => s.snapshot);
  const selectedIdsFromStore = useFlowStore((s) => s.selectedIds);
  const selectIds = useFlowStore((s) => s.selectIds);
  const toggleSelectMode = useFlowStore((s) => s.toggleSelectMode);
  const addTransaction = useFlowStore((s) => s.addTransaction);
  const setWorkspace = useFlowStore((s) => s.setWorkspace);
  const setActiveBusiness = useFlowStore((s) => s.setActiveBusiness);
  const showToast = useFlowStore((s) => s.showToast);

  const activeWorkspace = snapshot.activeWorkspace;
  const activeBusinessId = snapshot.activeBusinessId;
  const activeBusiness = getActiveBusiness(snapshot);
  const scopeLabel = getScopeLabel(snapshot);
  const currency = snapshot.preferences.currency;
  const currencySymbol = getCurrencySymbol(currency);
  const storePrivacy = snapshot.preferences.privacyEnabled;

  const [selectedSuit, setSelectedSuit] = useState<SuitId>(DEFAULT_SUIT_ID);
  const [customTitle, setCustomTitle] = useState('');
  const [compactItems, setCompactItems] = useState(false);
  const [localPrivacy, setLocalPrivacy] = useState<boolean | null>(null);
  const [exportingPng, setExportingPng] = useState(false);

  // Custom expense items & inline editing state (kept outside cardRef)
  const [customItems, setCustomItems] = useState<CustomSummaryExpenseItem[]>([]);
  const [itemOverrides, setItemOverrides] = useState<Record<string, ItemOverride>>({});
  const [amountDrafts, setAmountDrafts] = useState<Record<string, string>>({});
  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer>('none');
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const [mascotPulse, setMascotPulse] = useState(0);

  // Composer form fields
  const [newExpenseTitle, setNewExpenseTitle] = useState('');
  const [newExpenseAmountRaw, setNewExpenseAmountRaw] = useState('');
  const [newExpenseCategoryId, setNewExpenseCategoryId] = useState('');
  const [saveToLedger, setSaveToLedger] = useState(false);
  const [composerError, setComposerError] = useState('');

  const cardRef = useRef<HTMLDivElement | null>(null);
  const composerTitleInputRef = useRef<HTMLInputElement | null>(null);
  const skipTitleResetRef = useRef(false);
  const prevSummaryRef = useRef<{ count: number; amountMinor: number } | null>(null);

  useEffect(() => {
    setLocalPrivacy(null);
  }, [storePrivacy]);

  useEffect(() => {
    if (skipTitleResetRef.current) {
      skipTitleResetRef.current = false;
    } else {
      setCustomTitle('');
    }
    setCustomItems([]);
    setItemOverrides({});
    setAmountDrafts({});
    setActiveDrawer('none');
    setComposerError('');
    setLastAddedId(null);
    prevSummaryRef.current = null;
  }, [activeWorkspace, activeBusinessId]);

  const privacyActive = localPrivacy ?? storePrivacy;

  const urlIds = useMemo(() => {
    const raw = searchParams.get('ids');
    if (!raw) return [];
    return raw
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
  }, [searchParams]);

  const workspaceTransactions = useMemo(
    () => getWorkspaceTransactions(snapshot.transactions, activeWorkspace, activeBusinessId),
    [snapshot.transactions, activeWorkspace, activeBusinessId],
  );

  const workspaceIdSet = useMemo(
    () => new Set(workspaceTransactions.map((tx) => tx.id)),
    [workspaceTransactions],
  );

  const resolvedIds = useMemo(() => {
    const candidate = urlIds.length > 0 ? urlIds : selectedIdsFromStore;
    return candidate.filter((id) => workspaceIdSet.has(id));
  }, [urlIds, selectedIdsFromStore, workspaceIdSet]);

  const otherScopeMatch = useMemo(() => {
    if (resolvedIds.length > 0 || urlIds.length === 0) return null;
    const urlSet = new Set(urlIds);
    const matchingTx = snapshot.transactions.filter((tx) => urlSet.has(tx.id));
    if (matchingTx.length === 0) return null;

    const first = matchingTx[0];
    const targetWorkspace: WorkspaceScope = first.workspace;
    const targetBusinessId =
      targetWorkspace === 'business'
        ? (first.businessId ?? snapshot.businesses[0]?.id ?? LEGACY_BUSINESS_ID)
        : undefined;
    const targetLabel =
      targetWorkspace === 'business'
        ? (snapshot.businesses.find((biz) => biz.id === targetBusinessId)?.name ??
          'Business ledger')
        : 'Personal ledger';

    return {
      workspace: targetWorkspace,
      businessId: targetBusinessId,
      label: targetLabel,
      count: matchingTx.length,
    };
  }, [resolvedIds.length, urlIds, snapshot.transactions, snapshot.businesses]);

  const hasBusinessDemo = useMemo(() => {
    const ids = new Set(snapshot.transactions.map((tx) => tx.id));
    return BUSINESS_DEMO_IDS.every((id) => ids.has(id));
  }, [snapshot.transactions]);

  const workspaceCategories = useMemo(
    () =>
      getWorkspaceCategories(snapshot.categories, activeWorkspace, undefined, activeBusinessId),
    [snapshot.categories, activeWorkspace, activeBusinessId],
  );

  const orderedCategories = useMemo(() => {
    const expenses = workspaceCategories.filter((c) => c.kind === 'expense');
    const others = workspaceCategories.filter((c) => c.kind !== 'expense');
    return [...expenses, ...others];
  }, [workspaceCategories]);

  const categoryMap = useMemo(
    () => new Map(workspaceCategories.map((c) => [c.id, c])),
    [workspaceCategories],
  );

  const workspaceWallets = useMemo(
    () => getWorkspaceWallets(snapshot.wallets, activeWorkspace, false, activeBusinessId),
    [snapshot.wallets, activeWorkspace, activeBusinessId],
  );

  const allWorkspaceWallets = useMemo(
    () => getWorkspaceWallets(snapshot.wallets, activeWorkspace, true, activeBusinessId),
    [snapshot.wallets, activeWorkspace, activeBusinessId],
  );

  const walletMap = useMemo(
    () => new Map(allWorkspaceWallets.map((w) => [w.id, w])),
    [allWorkspaceWallets],
  );

  const defaultWalletId = useMemo(
    () =>
      workspaceWallets.find((w) => w.isDefault)?.id ??
      workspaceWallets[0]?.id ??
      allWorkspaceWallets[0]?.id ??
      'summary-wallet',
    [workspaceWallets, allWorkspaceWallets],
  );

  const resolvedComposerCategoryId = useMemo(() => {
    if (newExpenseCategoryId && categoryMap.has(newExpenseCategoryId)) {
      return newExpenseCategoryId;
    }
    return orderedCategories[0]?.id ?? '';
  }, [newExpenseCategoryId, categoryMap, orderedCategories]);

  useEffect(() => {
    if (activeDrawer === 'add') {
      const timer = window.setTimeout(() => {
        composerTitleInputRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [activeDrawer]);

  const defaultPlaceholder =
    activeWorkspace === 'business'
      ? `${activeBusiness.name} summary`
      : 'Selected flow summary';

  const baseSummary = useMemo(
    () => buildCustomSummary(snapshot, resolvedIds, customTitle, activeBusinessId),
    [snapshot, resolvedIds, customTitle, activeBusinessId],
  );

  const customItemIdSet = useMemo(
    () => new Set(customItems.map((item) => item.id)),
    [customItems],
  );

  const baseTitleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const tx of baseSummary.items) {
      const cat = categoryMap.get(tx.categoryId);
      map.set(tx.id, tx.merchant || tx.note || cat?.name || 'Ledger entry');
    }
    for (const item of customItems) {
      const cat = categoryMap.get(item.categoryId);
      map.set(item.id, item.title || cat?.name || 'Custom expense');
    }
    return map;
  }, [baseSummary.items, customItems, categoryMap]);

  const mergedSummary: CustomSummary = useMemo(() => {
    const overriddenSelected: Transaction[] = baseSummary.items.map((tx) => {
      const ov = itemOverrides[tx.id];
      if (!ov) return tx;
      const trimmedTitle = ov.title !== undefined ? ov.title.trim() : '';
      const nextMerchant =
        ov.title !== undefined && trimmedTitle.length > 0 ? trimmedTitle : tx.merchant;
      const nextAmount =
        ov.amountMinor !== undefined ? Math.max(0, Math.round(ov.amountMinor)) : tx.amountMinor;
      return {
        ...tx,
        merchant: nextMerchant,
        amountMinor: nextAmount,
      };
    });

    const virtualCustom: Transaction[] = customItems.map((item, idx) => {
      const ov = itemOverrides[item.id];
      const trimmedTitle = ov?.title !== undefined ? ov.title.trim() : '';
      const resolvedTitle =
        ov?.title !== undefined && trimmedTitle.length > 0
          ? trimmedTitle
          : item.title.trim() || 'Custom expense';
      const resolvedAmount =
        ov?.amountMinor !== undefined
          ? Math.max(0, Math.round(ov.amountMinor))
          : Math.max(0, Math.round(item.amountMinor));

      return {
        id: item.id,
        workspace: activeWorkspace,
        ...(activeWorkspace === 'business' ? { businessId: activeBusinessId } : {}),
        type: 'expense' as const,
        amountMinor: resolvedAmount,
        walletId: item.walletId,
        categoryId: item.categoryId,
        merchant: resolvedTitle,
        note: '',
        timestamp: item.timestamp,
        serialCode: `CUSTOM-${String(idx + 1).padStart(3, '0')}`,
      };
    });

    const combinedWithOrder = [...overriddenSelected, ...virtualCustom].map((tx, orderIndex) => ({
      tx,
      orderIndex,
    }));

    combinedWithOrder.sort((a, b) => {
      const diff = new Date(a.tx.timestamp).getTime() - new Date(b.tx.timestamp).getTime();
      if (diff !== 0) return diff;
      return a.orderIndex - b.orderIndex;
    });

    const items = combinedWithOrder.map((entry) => entry.tx);

    let totalExpenseMinor = 0;
    let totalIncomeMinor = 0;
    let totalTransferMinor = 0;

    const catTotals = new Map<
      string,
      {
        categoryId: string;
        name: string;
        swatch: CustomSummaryCategoryRow['swatch'];
        icon: string;
        totalMinor: number;
        count: number;
      }
    >();

    const walletTotals = new Map<string, CustomSummaryWalletRow>();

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
          name: wallet?.name ?? 'Summary entry',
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

    const trimmedCustomTitle = customTitle.trim();
    const resolvedTitle =
      trimmedCustomTitle.length > 0
        ? trimmedCustomTitle
        : resolvedIds.length === 0 && customItems.length > 0
          ? activeWorkspace === 'business'
            ? `${activeBusiness.name} expenses`
            : 'Custom expense summary'
          : baseSummary.title;

    const { narrative, privacyNarrative } = buildMergedNarratives({
      workspace: activeWorkspace,
      count: items.length,
      dateSpanLabel,
      totalExpenseMinor,
      totalIncomeMinor,
      totalTransferMinor,
      netMinor,
      byCategory,
      byWallet,
      currency,
    });

    return {
      workspace: activeWorkspace,
      businessId: activeWorkspace === 'business' ? activeBusinessId : undefined,
      businessName: baseSummary.businessName,
      title: resolvedTitle,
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
  }, [
    baseSummary,
    itemOverrides,
    customItems,
    activeWorkspace,
    activeBusinessId,
    activeBusiness.name,
    categoryMap,
    walletMap,
    customTitle,
    resolvedIds.length,
    currency,
  ]);

  const heroMetric = useMemo(() => {
    const hasExpense = mergedSummary.totalExpenseMinor > 0;
    const hasIncome = mergedSummary.totalIncomeMinor > 0;
    const hasTransfer = mergedSummary.totalTransferMinor > 0;
    const isMixed =
      (hasExpense && hasIncome) || (hasExpense && hasTransfer) || (hasIncome && hasTransfer);

    if (isMixed) {
      return {
        label: 'Selected net flow',
        amountMinor: mergedSummary.netMinor,
        signed: undefined as TransactionType | undefined,
        tone: (mergedSummary.netMinor > 0
          ? 'positive'
          : mergedSummary.netMinor < 0
            ? 'default'
            : 'muted') as 'default' | 'positive' | 'negative' | 'muted',
        isMixed: true,
        primaryKind: 'mixed' as const,
      };
    }

    if (hasExpense) {
      return {
        label:
          activeWorkspace === 'business'
            ? `${activeBusiness.name} total`
            : customItems.length > 0 && resolvedIds.length === 0
              ? 'Custom expenses total'
              : 'Selected total',
        amountMinor: mergedSummary.totalExpenseMinor,
        signed: undefined as TransactionType | undefined,
        tone: 'default' as const,
        isMixed: false,
        primaryKind: 'expense' as const,
      };
    }

    if (hasIncome) {
      return {
        label: 'Selected inflows',
        amountMinor: mergedSummary.totalIncomeMinor,
        signed: 'income' as TransactionType,
        tone: 'positive' as const,
        isMixed: false,
        primaryKind: 'income' as const,
      };
    }

    return {
      label: mergedSummary.count > 0 && mergedSummary.totalTransferMinor === 0
        ? 'Selected total'
        : 'Selected transfers',
      amountMinor: mergedSummary.totalTransferMinor,
      signed: mergedSummary.totalTransferMinor > 0 ? ('transfer' as TransactionType) : undefined,
      tone: 'muted' as const,
      isMixed: false,
      primaryKind: 'transfer' as const,
    };
  }, [
    mergedSummary,
    activeWorkspace,
    activeBusiness.name,
    customItems.length,
    resolvedIds.length,
  ]);

  // Titled Expense Breakdown Highlight directly beneath the hero total
  const titledBreakdown = useMemo(() => {
    if (mergedSummary.items.length === 0) {
      return {
        entries: [] as TitledBreakdownEntry[],
        overflowCount: 0,
        overflowMinor: 0,
        overflowPercentage: 0,
      };
    }

    const grouped = new Map<
      string,
      { title: string; amountMinor: number; type: TransactionType }
    >();

    for (const tx of mergedSummary.items) {
      const cat = categoryMap.get(tx.categoryId);
      const rawTitle = (tx.merchant || tx.note || cat?.name || 'Expense').trim();
      const key = `${tx.type}::${rawTitle.toLowerCase()}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.amountMinor += tx.amountMinor;
      } else {
        grouped.set(key, {
          title: rawTitle,
          amountMinor: tx.amountMinor,
          type: tx.type,
        });
      }
    }

    const sorted = Array.from(grouped.values()).sort((a, b) => {
      if (b.amountMinor !== a.amountMinor) return b.amountMinor - a.amountMinor;
      return a.title.localeCompare(b.title);
    });

    const MAX_VISIBLE = 4;
    if (sorted.length <= MAX_VISIBLE) {
      const pcts = allocateNonZeroSharePercentages(sorted.map((entry) => entry.amountMinor));
      return {
        entries: sorted.map((entry, idx) => ({
          ...entry,
          percentage: pcts[idx] ?? 0,
        })),
        overflowCount: 0,
        overflowMinor: 0,
        overflowPercentage: 0,
      };
    }

    const visible = sorted.slice(0, MAX_VISIBLE);
    const rest = sorted.slice(MAX_VISIBLE);
    const restMinor = rest.reduce((acc, entry) => acc + entry.amountMinor, 0);
    const pcts = allocateNonZeroSharePercentages([
      ...visible.map((entry) => entry.amountMinor),
      restMinor,
    ]);

    return {
      entries: visible.map((entry, idx) => ({
        ...entry,
        percentage: pcts[idx] ?? 0,
      })),
      overflowCount: rest.length,
      overflowMinor: restMinor,
      overflowPercentage: pcts[visible.length] ?? 0,
    };
  }, [mergedSummary.items, categoryMap]);

  // Tactile mascot spring pop whenever items are added or total changes
  useEffect(() => {
    const prev = prevSummaryRef.current;
    const next = { count: mergedSummary.count, amountMinor: heroMetric.amountMinor };
    prevSummaryRef.current = next;

    if (!prev || next.count === 0) {
      return undefined;
    }

    if (prev.count !== next.count) {
      setMascotPulse((value) => value + 1);
      return undefined;
    }

    if (prev.amountMinor !== next.amountMinor) {
      const timer = window.setTimeout(() => {
        setMascotPulse((value) => value + 1);
      }, 180);
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [mergedSummary.count, heroMetric.amountMinor]);

  // Close edit drawer cleanly if all items are removed
  useEffect(() => {
    if (mergedSummary.count === 0 && activeDrawer === 'edit') {
      setActiveDrawer('none');
    }
  }, [mergedSummary.count, activeDrawer]);

  const parsedNewAmountMinor = useMemo(
    () => Math.max(0, parseMajorToMinor(newExpenseAmountRaw, currency)),
    [newExpenseAmountRaw, currency],
  );

  const hasOverrides = Object.keys(itemOverrides).length > 0;

  const handleLoadLatestFour = () => {
    const latestFour = workspaceTransactions.slice(0, 4).map((tx) => tx.id);
    if (latestFour.length === 0) {
      showToast(`No entries in ${scopeLabel} yet`);
      return;
    }
    selectIds(latestFour);
    setSearchParams({ ids: latestFour.join(',') }, { replace: true });
    if (
      activeWorkspace === 'business' &&
      latestFour.every((id) => BUSINESS_DEMO_IDS.includes(id))
    ) {
      setCustomTitle('Site expenses summary');
    }
  };

  const handleLoadBusinessDemo = () => {
    skipTitleResetRef.current = true;
    setWorkspace('business');
    setActiveBusiness(SITEWORKS_BUSINESS_ID);
    selectIds(BUSINESS_DEMO_IDS);
    setSearchParams({ ids: BUSINESS_DEMO_IDS.join(',') }, { replace: true });
    setCustomTitle('Site expenses summary');
  };

  const handleSwitchOtherScope = () => {
    if (!otherScopeMatch) return;
    setWorkspace(otherScopeMatch.workspace);
    if (otherScopeMatch.businessId) {
      setActiveBusiness(otherScopeMatch.businessId);
    }
  };

  const handleEditPicks = () => {
    if (resolvedIds.length > 0) {
      selectIds(resolvedIds);
    } else {
      toggleSelectMode(true);
    }
    navigate('/activity?select=1');
  };

  const handleToggleDrawer = (target: 'add' | 'edit') => {
    setComposerError('');
    setActiveDrawer((prev) => (prev === target ? 'none' : target));
  };

  const handleAddExpenseSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanTitle = newExpenseTitle.trim();
    const amountMinor = Math.max(0, parseMajorToMinor(newExpenseAmountRaw, currency));

    if (!cleanTitle) {
      setComposerError('Add an expense title first (e.g. House Build, Transportation).');
      composerTitleInputRef.current?.focus();
      return;
    }

    if (amountMinor <= 0) {
      setComposerError('Enter an amount greater than 0.');
      return;
    }

    const targetCategoryId = resolvedComposerCategoryId || orderedCategories[0]?.id || 'uncategorized';
    const targetWalletId = defaultWalletId;

    setComposerError('');

    if (saveToLedger && workspaceWallets.length > 0) {
      const created = addTransaction({
        workspace: activeWorkspace,
        type: 'expense',
        amountMinor,
        walletId: targetWalletId,
        categoryId: targetCategoryId,
        merchant: cleanTitle,
        note: '',
      });
      const nextIds = [...resolvedIds, created.id];
      selectIds(nextIds);
      if (urlIds.length > 0) {
        setSearchParams({ ids: nextIds.join(',') }, { replace: true });
      }
      setLastAddedId(created.id);
      showToast(`Saved ${cleanTitle} to ledger and summary`);
    } else {
      const newItem: CustomSummaryExpenseItem = {
        id: nextCustomItemId(),
        title: cleanTitle,
        amountMinor,
        categoryId: targetCategoryId,
        walletId: targetWalletId,
        timestamp: new Date().toISOString(),
      };
      setCustomItems((prev) => [...prev, newItem]);
      setLastAddedId(newItem.id);
      showToast(`Added ${cleanTitle} to summary`);
    }

    setNewExpenseTitle('');
    setNewExpenseAmountRaw('');
    window.setTimeout(() => {
      composerTitleInputRef.current?.focus();
    }, 30);
  };

  const handleOverrideTitle = (id: string, nextTitle: string) => {
    setItemOverrides((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        title: nextTitle,
      },
    }));
  };

  const handleOverrideAmountChange = (id: string, rawValue: string) => {
    setAmountDrafts((prev) => ({ ...prev, [id]: rawValue }));
    const parsedMinor = Math.max(0, parseMajorToMinor(rawValue, currency));
    setItemOverrides((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        amountMinor: parsedMinor,
      },
    }));
  };

  const handleOverrideAmountBlur = (id: string) => {
    setAmountDrafts((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleRemoveSummaryItem = (id: string) => {
    if (customItemIdSet.has(id)) {
      setCustomItems((prev) => prev.filter((item) => item.id !== id));
    } else {
      const nextIds = resolvedIds.filter((existingId) => existingId !== id);
      selectIds(nextIds);
      if (urlIds.length > 0) {
        if (nextIds.length > 0) {
          setSearchParams({ ids: nextIds.join(',') }, { replace: true });
        } else {
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete('ids');
          setSearchParams(nextParams, { replace: true });
        }
      }
    }

    setItemOverrides((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setAmountDrafts((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleResetOverrides = () => {
    setItemOverrides({});
    setAmountDrafts({});
    showToast('Restored original titles and amounts');
  };

  const handleExportPng = async () => {
    if (!cardRef.current || mergedSummary.count === 0 || exportingPng) return;
    setExportingPng(true);
    try {
      const dateStamp = toLocalDateKey(new Date());
      const filename = `${slugifyFilename(mergedSummary.title)}-${dateStamp}.png`;
      const saved = await webShare.exportNodeToPng(cardRef.current, filename);
      if (saved) {
        showToast('Summary PNG saved');
      }
    } catch {
      showToast('Could not export summary image');
    } finally {
      setExportingPng(false);
    }
  };

  const handleExportCsv = async () => {
    if (mergedSummary.count === 0) return;
    const csv = exportSummaryCsv(mergedSummary, snapshot.categories, snapshot.wallets, currency);
    const dateStamp = toLocalDateKey(new Date());
    const filename = `${slugifyFilename(mergedSummary.title)}-${dateStamp}.csv`;
    try {
      const saved = await webShare.downloadTextFile(csv, filename, 'text/csv;charset=utf-8');
      if (saved) {
        showToast('Summary CSV saved');
      }
    } catch {
      showToast('Could not save summary CSV');
    }
  };

  const cardScopeLabel =
    activeWorkspace === 'business'
      ? (mergedSummary.businessName ?? activeBusiness.name)
      : 'Personal ledger';

  const shareStudioHref = `/share?template=selection${
    resolvedIds.length > 0 ? `&ids=${encodeURIComponent(resolvedIds.join(','))}` : ''
  }`;

  const breakdownSectionTitle =
    heroMetric.primaryKind === 'expense'
      ? 'Expense breakdown'
      : heroMetric.primaryKind === 'income'
        ? 'Inflow breakdown'
        : 'What & when';

  const mascotPopClass =
    mascotPulse === 0
      ? ''
      : mascotPulse % 2 === 1
        ? styles.mascotPopA
        : styles.mascotPopB;

  const breakdownHeroPrefix = heroMetric.isMixed
    ? `Net of ${formatMoney(mergedSummary.netMinor, currency, {
        showPlus: mergedSummary.netMinor > 0,
      })}`
    : `Total of ${formatMoney(heroMetric.amountMinor, currency, {
        signed: heroMetric.signed,
      })}`;

  return (
    <div className={styles.page}>
      <header className={styles.topBar}>
        <div className={styles.topBarRow}>
          <Link to="/activity" className={styles.backLink}>
            <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Activity</span>
          </Link>

          <div className={styles.topActions}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={handleExportCsv}
              disabled={mergedSummary.count === 0}
            >
              <FileSpreadsheet size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              className={styles.btnPrimary}
              onClick={handleExportPng}
              disabled={mergedSummary.count === 0 || exportingPng}
            >
              <Download size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>{exportingPng ? 'Saving...' : 'PNG'}</span>
            </button>
          </div>
        </div>

        <div className={styles.titleFieldWrap}>
          <input
            type="text"
            className={styles.titleInput}
            value={customTitle}
            onChange={(event) => setCustomTitle(event.target.value)}
            placeholder={defaultPlaceholder}
            aria-label="Summary title"
            maxLength={64}
          />
          <span className={styles.titleFieldIcon} aria-hidden="true">
            <Pencil size={14} strokeWidth={1.5} />
          </span>
        </div>

        <div className={styles.builderActionRow} role="toolbar" aria-label="Summary item actions">
          <button
            type="button"
            className={[
              styles.builderActionBtn,
              activeDrawer === 'add' ? styles.builderActionBtnActive : '',
            ]
              .filter(Boolean)
              .join(' ')}
            aria-expanded={activeDrawer === 'add'}
            onClick={() => handleToggleDrawer('add')}
          >
            <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Add expense</span>
          </button>

          {mergedSummary.count > 0 ? (
            <button
              type="button"
              className={[
                styles.builderActionBtn,
                activeDrawer === 'edit' ? styles.builderActionBtnActive : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-expanded={activeDrawer === 'edit'}
              onClick={() => handleToggleDrawer('edit')}
            >
              <PenLine size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Edit items</span>
              <span className={styles.actionCountBadge}>{mergedSummary.count}</span>
            </button>
          ) : null}

          <button type="button" className={styles.builderActionBtn} onClick={handleEditPicks}>
            <SlidersHorizontal size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Picks</span>
          </button>
        </div>
      </header>

      {/* Inline Add Custom Expense Drawer (outside cardRef) */}
      {activeDrawer === 'add' ? (
        <section className={styles.drawerPanel} aria-label="Add custom expense item">
          <div className={styles.drawerHeader}>
            <div className={styles.drawerHeaderCopy}>
              <h2 className={styles.drawerTitle}>Add expense item</h2>
              <span className={styles.drawerSubtitle}>
                Adds a titled line right into this summary
              </span>
            </div>
            <button
              type="button"
              className={styles.drawerCloseBtn}
              onClick={() => setActiveDrawer('none')}
              aria-label="Close add expense panel"
            >
              <X size={15} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <form className={styles.composerForm} onSubmit={handleAddExpenseSubmit} noValidate>
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="summary-expense-title">
                Expense title
              </label>
              <input
                ref={composerTitleInputRef}
                id="summary-expense-title"
                type="text"
                className={styles.fieldInput}
                value={newExpenseTitle}
                onChange={(event) => {
                  setNewExpenseTitle(event.target.value);
                  if (composerError) setComposerError('');
                }}
                placeholder="e.g. Transportation, House Build, Food"
                maxLength={64}
              />
            </div>

            <div className={styles.composerSplitRow}>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="summary-expense-amount">
                  <span>Amount</span>
                  {parsedNewAmountMinor > 0 ? (
                    <span className={styles.fieldPreviewMono}>
                      {formatMoney(parsedNewAmountMinor, currency)}
                    </span>
                  ) : null}
                </label>
                <div className={styles.amountInputWrap}>
                  <span className={styles.currencyPrefix} aria-hidden="true">
                    {currencySymbol}
                  </span>
                  <input
                    id="summary-expense-amount"
                    type="text"
                    inputMode="decimal"
                    className={styles.amountInput}
                    value={newExpenseAmountRaw}
                    onChange={(event) => {
                      setNewExpenseAmountRaw(event.target.value);
                      if (composerError) setComposerError('');
                    }}
                    placeholder="300 or 100000"
                  />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="summary-expense-category">
                  Category
                </label>
                <select
                  id="summary-expense-category"
                  className={styles.fieldSelect}
                  value={resolvedComposerCategoryId}
                  onChange={(event) => setNewExpenseCategoryId(event.target.value)}
                >
                  {orderedCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className={styles.checkboxRow}>
              <input
                type="checkbox"
                className={styles.checkboxInput}
                checked={saveToLedger}
                onChange={(event) => setSaveToLedger(event.target.checked)}
              />
              <span className={styles.checkboxBox} aria-hidden="true">
                {saveToLedger ? <Check size={12} strokeWidth={2} /> : null}
              </span>
              <span className={styles.checkboxCopy}>
                <span className={styles.checkboxTitle}>Save to ledger</span>
                <span className={styles.checkboxHint}>
                  {saveToLedger
                    ? `Also logs this expense in ${scopeLabel}`
                    : 'Keep as a custom line in this summary only'}
                </span>
              </span>
            </label>

            {composerError ? (
              <p className={styles.composerError} role="alert">
                {composerError}
              </p>
            ) : null}

            <div className={styles.composerFooter}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => setActiveDrawer('none')}
              >
                Done
              </button>
              <button type="submit" className={styles.btnPrimary}>
                <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>{saveToLedger ? 'Add & save to ledger' : 'Add to summary'}</span>
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {/* Inline Edit Items Drawer (outside cardRef so exported PNG stays spotless) */}
      {activeDrawer === 'edit' && mergedSummary.count > 0 ? (
        <section className={styles.drawerPanel} aria-label="Edit summary items">
          <div className={styles.drawerHeader}>
            <div className={styles.drawerHeaderCopy}>
              <h2 className={styles.drawerTitle}>Edit summary items</h2>
              <span className={styles.drawerSubtitle}>
                Rename titles, adjust amounts, or remove lines live
              </span>
            </div>

            <div className={styles.drawerHeaderActions}>
              {hasOverrides ? (
                <button
                  type="button"
                  className={styles.quietIconBtn}
                  onClick={handleResetOverrides}
                  title="Reset edited titles and amounts"
                >
                  <RotateCcw size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>Reset</span>
                </button>
              ) : null}
              <button
                type="button"
                className={styles.drawerCloseBtn}
                onClick={() => setActiveDrawer('none')}
                aria-label="Close edit items panel"
              >
                <X size={15} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className={styles.editorList}>
            {mergedSummary.items.map((tx) => {
              const isCustom = customItemIdSet.has(tx.id);
              const cat = categoryMap.get(tx.categoryId);
              const swatchColor = SWATCH_VARS[cat?.swatch ?? 'stone'] ?? SWATCH_VARS.stone;
              const ov = itemOverrides[tx.id];
              const baseTitle = baseTitleById.get(tx.id) ?? tx.merchant ?? '';
              const titleInputValue = ov?.title !== undefined ? ov.title : baseTitle;
              const amountInputValue =
                amountDrafts[tx.id] !== undefined
                  ? amountDrafts[tx.id]
                  : formatMinorForInput(tx.amountMinor, currency);

              return (
                <div key={tx.id} className={styles.editorRow}>
                  <div className={styles.editorRowTop}>
                    <div className={styles.editorRowMeta}>
                      <span
                        className={styles.swatchDot}
                        style={{ backgroundColor: swatchColor }}
                        aria-hidden="true"
                      />
                      <span className={styles.editorCategoryLabel}>
                        {cat?.name ?? 'Uncategorized'}
                      </span>
                      <span className={styles.editorOriginBadge}>
                        {isCustom ? 'Custom' : 'Ledger'}
                      </span>
                    </div>

                    <button
                      type="button"
                      className={styles.editorRemoveBtn}
                      onClick={() => handleRemoveSummaryItem(tx.id)}
                      aria-label={
                        isCustom
                          ? `Remove custom item ${titleInputValue || baseTitle}`
                          : `Unpick ${titleInputValue || baseTitle} from summary`
                      }
                      title={isCustom ? 'Remove custom item' : 'Unpick from summary'}
                    >
                      {isCustom ? (
                        <Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />
                      ) : (
                        <X size={13} strokeWidth={1.5} aria-hidden="true" />
                      )}
                      <span>{isCustom ? 'Remove' : 'Unpick'}</span>
                    </button>
                  </div>

                  <div className={styles.editorInputsRow}>
                    <input
                      type="text"
                      className={styles.editorTextInput}
                      value={titleInputValue}
                      onChange={(event) => handleOverrideTitle(tx.id, event.target.value)}
                      placeholder="Expense title"
                      aria-label={`Title for ${baseTitle}`}
                      maxLength={64}
                    />

                    <div className={styles.editorAmountWrap}>
                      <span className={styles.currencyPrefixSmall} aria-hidden="true">
                        {currencySymbol}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        className={styles.editorAmountInput}
                        value={amountInputValue}
                        onChange={(event) =>
                          handleOverrideAmountChange(tx.id, event.target.value)
                        }
                        onBlur={() => handleOverrideAmountBlur(tx.id)}
                        placeholder="0"
                        aria-label={`Amount for ${baseTitle}`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className={styles.editorFooter}>
            <button
              type="button"
              className={styles.quietTextBtn}
              onClick={() => handleToggleDrawer('add')}
            >
              <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Add another expense</span>
            </button>

            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => setActiveDrawer('none')}
            >
              Done
            </button>
          </div>
        </section>
      ) : null}

      {mergedSummary.count === 0 ? (
        <section className={styles.emptyCard} aria-label="Build custom summary">
          <div className={styles.emptyTop}>
            <FlowPortrait suitId={selectedSuit} size="lg" shape="rounded" bordered={false} />
            <div className={styles.emptyCopy}>
              <h1 className={styles.emptyTitle}>Build a custom ledger summary</h1>
              <p className={styles.emptyBody}>
                Add custom titled expenses directly here, or pick logs in {scopeLabel} to total
                where, when, and how your money moved in a shareable paper sheet.
              </p>
            </div>
          </div>

          <div className={styles.emptyActions}>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => setActiveDrawer('add')}
            >
              <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Add expense item</span>
            </button>

            <Link to="/activity?select=1" className={styles.btnSecondary}>
              <ListChecks size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Pick logs from activity</span>
            </Link>

            {workspaceTransactions.length > 0 ? (
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={handleLoadLatestFour}
              >
                <span>Load latest {Math.min(4, workspaceTransactions.length)} logs</span>
              </button>
            ) : null}

            {otherScopeMatch ? (
              <button
                type="button"
                className={styles.quietTextBtn}
                onClick={handleSwitchOtherScope}
              >
                <span>
                  Switch to {otherScopeMatch.label} ({otherScopeMatch.count} linked)
                </span>
                <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" />
              </button>
            ) : null}

            {hasBusinessDemo ? (
              <button
                type="button"
                className={styles.quietTextBtn}
                onClick={handleLoadBusinessDemo}
              >
                <span>Try business site demo (4 logs)</span>
                <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </section>
      ) : (
        <>
          <section className={styles.controlsBar} aria-label="Summary appearance controls">
            <div className={styles.suitRow} role="radiogroup" aria-label="Companion mascot">
              {SUIT_LIST.map((suit) => {
                const active = selectedSuit === suit.id;
                return (
                  <button
                    key={suit.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={[styles.suitChip, active ? styles.suitChipActive : '']
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => setSelectedSuit(suit.id)}
                  >
                    <FlowPortrait
                      suitId={suit.id}
                      size="xs"
                      shape="circle"
                      bordered={false}
                    />
                    <span>{suit.shortName}</span>
                  </button>
                );
              })}
            </div>

            <div className={styles.togglesRow}>
              <button
                type="button"
                className={[styles.toggleBtn, privacyActive ? styles.toggleBtnActive : '']
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={privacyActive}
                onClick={() => setLocalPrivacy(!privacyActive)}
              >
                {privacyActive ? (
                  <EyeOff size={14} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Eye size={14} strokeWidth={1.5} aria-hidden="true" />
                )}
                <span>Privacy blur</span>
              </button>

              <div className={styles.segmented} role="group" aria-label="Item detail density">
                <button
                  type="button"
                  className={[styles.segmentOption, compactItems ? styles.segmentOptionActive : '']
                    .filter(Boolean)
                    .join(' ')}
                  aria-pressed={compactItems}
                  onClick={() => setCompactItems(true)}
                >
                  Compact
                </button>
                <button
                  type="button"
                  className={[
                    styles.segmentOption,
                    !compactItems ? styles.segmentOptionActive : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-pressed={!compactItems}
                  onClick={() => setCompactItems(false)}
                >
                  Full
                </button>
              </div>
            </div>
          </section>

          <div className={styles.cardStage}>
            <article
              ref={cardRef}
              className={styles.ledgerCard}
              aria-label="Paper ledger summary card"
            >
              {activeWorkspace === 'business' ? (
                <div className={styles.ledgerBusinessRail} aria-hidden="true" />
              ) : null}

              <div className={styles.cardHeader}>
                <div className={styles.cardHeaderLeft}>
                  <div className={styles.brandMetaRow}>
                    <span className={styles.wordmark}>FLOW</span>
                    <span className={styles.metaSeparator} aria-hidden="true">
                      ·
                    </span>
                    <span className={styles.scopeMono}>{cardScopeLabel}</span>
                  </div>
                  <h1 className={styles.cardTitle}>{mergedSummary.title}</h1>
                </div>

                <div className={styles.cardHeaderRight}>
                  <span className={styles.dateSpan}>{mergedSummary.dateSpanLabel}</span>
                  <span className={styles.countMeta}>
                    {mergedSummary.count} {mergedSummary.count === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
              </div>

              <div className={styles.heroBlock}>
                <div className={styles.heroTopRow}>
                  <div className={styles.heroNumberGroup}>
                    <span className={styles.heroCaption}>{heroMetric.label}</span>
                    <MoneyAmount
                      amountMinor={heroMetric.amountMinor}
                      size="hero"
                      signed={heroMetric.signed}
                      tone={heroMetric.tone}
                      privacyEnabled={privacyActive}
                    />

                    {heroMetric.isMixed ? (
                      <div className={styles.mixedSubRow}>
                        {mergedSummary.totalExpenseMinor > 0 ? (
                          <span className={styles.mixedSubItem}>
                            <span>Outflow</span>
                            <MoneyAmount
                              amountMinor={mergedSummary.totalExpenseMinor}
                              size="sm"
                              privacyEnabled={privacyActive}
                            />
                          </span>
                        ) : null}
                        {mergedSummary.totalIncomeMinor > 0 ? (
                          <span className={styles.mixedSubItem}>
                            <span>Inflow</span>
                            <MoneyAmount
                              amountMinor={mergedSummary.totalIncomeMinor}
                              size="sm"
                              tone="positive"
                              privacyEnabled={privacyActive}
                            />
                          </span>
                        ) : null}
                        {mergedSummary.totalTransferMinor > 0 ? (
                          <span className={styles.mixedSubItem}>
                            <span>Transfers</span>
                            <MoneyAmount
                              amountMinor={mergedSummary.totalTransferMinor}
                              size="sm"
                              tone="muted"
                              privacyEnabled={privacyActive}
                            />
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <div className={[styles.mascotWrap, mascotPopClass].filter(Boolean).join(' ')}>
                    <FlowPortrait
                      suitId={selectedSuit}
                      size="md"
                      shape="rounded"
                      bordered={false}
                    />
                  </div>
                </div>

                {titledBreakdown.entries.length > 0 ? (
                  <div
                    className={styles.breakdownHighlight}
                    aria-label="Titled expense breakdown highlight"
                  >
                    {privacyActive ? (
                      <p className={styles.breakdownHighlightText}>
                        <strong className={styles.breakdownTotalLead}>Breakdown</strong>
                        <span className={styles.breakdownDash} aria-hidden="true">
                          {' — '}
                        </span>
                        {titledBreakdown.entries.map((entry, idx) => (
                          <span key={`${entry.type}-${entry.title}`}>
                            {idx > 0 ? (
                              <span className={styles.breakdownSep} aria-hidden="true">
                                {' · '}
                              </span>
                            ) : null}
                            <strong className={styles.breakdownItemTitle}>{entry.title}</strong>{' '}
                            <span className={styles.breakdownItemNum}>({entry.percentage}%)</span>
                          </span>
                        ))}
                        {titledBreakdown.overflowCount > 0 ? (
                          <span>
                            <span className={styles.breakdownSep} aria-hidden="true">
                              {' · '}
                            </span>
                            <span className={styles.breakdownItemNum}>
                              +{titledBreakdown.overflowCount} more (
                              {titledBreakdown.overflowPercentage}%)
                            </span>
                          </span>
                        ) : null}
                      </p>
                    ) : (
                      <p className={styles.breakdownHighlightText}>
                        <strong className={styles.breakdownTotalLead}>
                          {breakdownHeroPrefix}
                        </strong>
                        <span className={styles.breakdownDash} aria-hidden="true">
                          {' — '}
                        </span>
                        {titledBreakdown.entries.map((entry, idx) => (
                          <span key={`${entry.type}-${entry.title}`}>
                            {idx > 0 ? (
                              <span className={styles.breakdownSep} aria-hidden="true">
                                {' · '}
                              </span>
                            ) : null}
                            <span className={styles.breakdownItemNum}>
                              {formatMoney(entry.amountMinor, currency, {
                                signed: entry.type === 'expense' ? undefined : entry.type,
                              })}
                            </span>
                            {' for '}
                            <strong className={styles.breakdownItemTitle}>{entry.title}</strong>
                          </span>
                        ))}
                        {titledBreakdown.overflowCount > 0 ? (
                          <span>
                            <span className={styles.breakdownSep} aria-hidden="true">
                              {' · '}
                            </span>
                            <span className={styles.breakdownItemNum}>
                              {formatMoney(titledBreakdown.overflowMinor, currency)}
                            </span>
                            {` across ${titledBreakdown.overflowCount} more`}
                          </span>
                        ) : null}
                      </p>
                    )}
                  </div>
                ) : null}

                <p className={styles.narrativeText}>
                  {privacyActive ? mergedSummary.privacyNarrative : mergedSummary.narrative}
                </p>
              </div>

              <section
                className={[styles.ledgerSection, styles.whereHighlightSection].join(' ')}
                aria-label="Where it went"
              >
                <div className={styles.sectionHeader}>
                  <div className={styles.whereTitleGroup}>
                    <h2 className={styles.sectionTitle}>Where it went</h2>
                    <span className={styles.whereBadge}>Highlighted</span>
                  </div>
                  <span className={styles.sectionMeta}>
                    {mergedSummary.byCategory.length}{' '}
                    {mergedSummary.byCategory.length === 1 ? 'category' : 'categories'}
                  </span>
                </div>

                <div className={styles.categoryList}>
                  {mergedSummary.byCategory.map((row, index) => {
                    const swatchColor = SWATCH_VARS[row.swatch] ?? SWATCH_VARS.stone;
                    const clampedPct = Math.max(0, Math.min(100, row.percentage));
                    const barScale =
                      row.totalMinor > 0 ? Math.max(0.02, clampedPct / 100) : 0;
                    const staggerStyle = {
                      '--stagger-index': Math.min(index, 8),
                    } as CSSProperties;
                    const barFillStyle = {
                      '--bar-scale': barScale,
                      '--stagger-index': Math.min(index, 8),
                      backgroundColor: swatchColor,
                    } as CSSProperties;

                    const categoryEntries = mergedSummary.items.filter(
                      (item) => (item.categoryId || 'uncategorized') === row.categoryId,
                    );

                    return (
                      <div
                        key={row.categoryId}
                        className={styles.categoryRow}
                        style={staggerStyle}
                      >
                        <div className={styles.categoryRowTop}>
                          <div className={styles.categoryIdentity}>
                            <span
                              className={styles.swatchDot}
                              style={{ backgroundColor: swatchColor }}
                              aria-hidden="true"
                            />
                            <span className={styles.categoryName}>{row.name}</span>
                            <span className={styles.categoryCount}>{row.count}</span>
                          </div>

                          <div className={styles.categoryAmount}>
                            <MoneyAmount
                              amountMinor={row.totalMinor}
                              size="sm"
                              privacyEnabled={privacyActive}
                            />
                          </div>

                          <span className={styles.categoryPct}>{row.percentage}%</span>
                        </div>

                        <div className={styles.barTrack} aria-hidden="true">
                          <div className={styles.barFill} style={barFillStyle} />
                        </div>

                        {categoryEntries.length > 0 ? (
                          <div className={styles.whereSubItems}>
                            {categoryEntries.map((entry) => {
                              const entryTitle =
                                entry.merchant || entry.note || row.name;
                              const entryDetail =
                                entry.merchant && entry.note && entry.note !== entry.merchant
                                  ? entry.note
                                  : '';
                              return (
                                <div key={entry.id} className={styles.whereSubLine}>
                                  <span className={styles.whereSubAmount}>
                                    <MoneyAmount
                                      amountMinor={entry.amountMinor}
                                      signed={entry.type === 'expense' ? undefined : entry.type}
                                      size="sm"
                                      privacyEnabled={privacyActive}
                                    />
                                  </span>
                                  <span className={styles.whereSubFor}>for</span>
                                  <span className={styles.whereSubTitle}>
                                    {entryTitle}
                                    {entryDetail ? ` (${entryDetail})` : ''}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className={styles.ledgerSection} aria-label={breakdownSectionTitle}>
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>{breakdownSectionTitle}</h2>
                  <span className={styles.sectionMeta}>
                    {mergedSummary.items.length}{' '}
                    {mergedSummary.items.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                <div className={styles.itemsTable}>
                  {mergedSummary.items.map((tx, index) => {
                    const cat = categoryMap.get(tx.categoryId);
                    const wallet = walletMap.get(tx.walletId);
                    const primaryLabel = tx.merchant || tx.note || cat?.name || 'Ledger entry';
                    const secondaryNote =
                      tx.merchant && tx.note && tx.note !== tx.merchant ? tx.note : '';
                    const isNewlyAdded = lastAddedId === tx.id;
                    const staggerStyle = {
                      '--stagger-index': Math.min(index, 8),
                    } as CSSProperties;

                    return (
                      <div
                        key={tx.id}
                        className={[
                          styles.itemRow,
                          compactItems ? styles.itemRowCompact : '',
                          isNewlyAdded ? styles.itemRowPopIn : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        style={staggerStyle}
                      >
                        <div className={styles.itemMain}>
                          <CategoryBadge
                            icon={cat?.icon ?? 'tag'}
                            swatch={cat?.swatch ?? 'stone'}
                            size="sm"
                          />
                          <div className={styles.itemText}>
                            <span className={styles.itemTitle}>{primaryLabel}</span>
                            {!compactItems && secondaryNote ? (
                              <span className={styles.itemNote}>{secondaryNote}</span>
                            ) : null}
                            <div className={styles.itemMetaLine}>
                              <span>{cat?.name ?? 'Uncategorized'}</span>
                              <span className={styles.itemMetaDot} aria-hidden="true">
                                ·
                              </span>
                              <span>{wallet?.name ?? 'Summary entry'}</span>
                              {!compactItems ? (
                                <>
                                  <span className={styles.itemMetaDot} aria-hidden="true">
                                    ·
                                  </span>
                                  <span className={styles.itemDateMono}>
                                    {formatShortDate(tx.timestamp)}
                                  </span>
                                </>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div className={styles.itemRight}>
                          {compactItems ? (
                            <span className={styles.itemCompactDate}>
                              {formatShortDate(tx.timestamp)}
                            </span>
                          ) : null}
                          <MoneyAmount
                            amountMinor={tx.amountMinor}
                            signed={tx.type === 'expense' ? undefined : tx.type}
                            size="sm"
                            privacyEnabled={privacyActive}
                            className={styles.itemAmountStrong}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <footer className={styles.cardFooter}>
                <div className={styles.walletsLine}>
                  <span className={styles.walletsHeading}>How (Wallets)</span>
                  <div className={styles.walletItems}>
                    {mergedSummary.byWallet.map((walletRow) => (
                      <span key={walletRow.walletId} className={styles.walletItem}>
                        <span>{walletRow.name}</span>
                        <span className={styles.walletCount}>({walletRow.count})</span>
                        <MoneyAmount
                          amountMinor={walletRow.totalMinor}
                          size="sm"
                          tone="muted"
                          privacyEnabled={privacyActive}
                        />
                      </span>
                    ))}
                  </div>
                </div>

                <div className={styles.signatureLine}>
                  <span>FLOW · {cardScopeLabel}</span>
                  <span>{mergedSummary.dateSpanLabel}</span>
                </div>
              </footer>
            </article>
          </div>

          <div className={styles.belowCardBar}>
            <span className={styles.belowHint}>High-res PNG ready to share</span>
            <Link to={shareStudioHref} className={styles.studioLink}>
              <span>Share studio</span>
              <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
