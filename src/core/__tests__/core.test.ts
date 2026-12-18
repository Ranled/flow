import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultAquariumState, resolveAquariumView } from '../aquarium';
import { DEFAULT_SUIT_ID, SUIT_LIST } from '../constants';
import {
  daysAgoIso,
  formatDateSpan,
  formatDayGroupLabel,
  formatShortDate,
  formatTimeShort,
  isSameMonth,
} from '../dateUtils';
import {
  exportLedgerCsv,
  exportSummaryCsv,
  parseBackupJson,
  serializeBackupJson,
} from '../exportData';
import {
  buildLedgerContextPrompt,
  buildStarterWelcome,
  generateFlowReply,
  mapReactionToSuit,
} from '../flowAiEngine';
import { computeGoalProgress } from '../goals';
import { computeGuardProgress } from '../guards';
import { computeInsights } from '../insights';
import {
  computeMonthlyTotals,
  computeSafeToSpendToday,
  computeTotalBalance,
  computeWalletBalance,
  countCalmDays,
  getActiveBusiness,
  getWorkspaceCategories,
  getWorkspaceGoals,
  getWorkspaceGuards,
  getWorkspaceTransactions,
  getWorkspaceWallets,
  groupTransactionsByDay,
} from '../ledger';
import {
  BOOP_LINES,
  getBoopLine,
  getGoalNote,
  getGuardNote,
  resolveQuickLogReaction,
} from '../mascotCopy';
import { computeMascotMood, resolveActiveSuit } from '../mascotEngine';
import { formatMoney, formatMoneyParts, parseMajorToMinor } from '../moneyFormat';
import {
  createBlankInitialSnapshot,
  createSeedSnapshot,
  KIOSK_BUSINESS_ID,
  normalizeSnapshot,
  SITEWORKS_BUSINESS_ID,
} from '../seedData';
import { buildCustomSummary } from '../summaryBuilder';
import { useFlowStore } from '../../state/useFlowStore';

const REF_DATE = new Date(2026, 11, 16, 14, 0, 0); // Dec 16, 2026

describe('moneyFormat (PHP default + multi-currency)', () => {
  it('formats PHP minor units cleanly with parts and signed prefixes', () => {
    expect(formatMoney(330_000, 'PHP')).toBe('₱3,300.00');
    expect(formatMoney(100_000, 'PHP', { signed: 'expense' })).toBe('-₱1,000.00');
    expect(formatMoney(8_500_000, 'PHP', { signed: 'income' })).toBe('+₱85,000.00');
    expect(formatMoney(500_000, 'PHP', { signed: 'transfer' })).toBe('⇄ ₱5,000.00');
    expect(formatMoney(-185_000, 'PHP')).toBe('-₱1,850.00');
    expect(formatMoney(14_500_000, 'PHP', { compact: true })).toBe('₱145K');

    expect(formatMoneyParts(2_845_000, 'PHP')).toEqual({
      sign: '',
      symbol: '₱',
      integer: '28,450',
      fraction: '.00',
    });
  });

  it('handles zero-decimal JPY and exact major-to-minor parsing', () => {
    expect(formatMoney(15_000, 'JPY')).toBe('¥15,000');
    expect(formatMoneyParts(15_000, 'JPY').fraction).toBe('');

    expect(parseMajorToMinor('3,300.00', 'PHP')).toBe(330_000);
    expect(parseMajorToMinor('₱1,000.5', 'PHP')).toBe(100_050);
    expect(parseMajorToMinor('-1850', 'PHP')).toBe(-185_000);
    expect(parseMajorToMinor('1,500', 'JPY')).toBe(1500);
  });
});

describe('dateUtils', () => {
  it('formats relative labels, times, spans, and same-month checks', () => {
    const todayIso = daysAgoIso(0, 9, 15, REF_DATE);
    const yesterdayIso = daysAgoIso(1, 16, 20, REF_DATE);
    const twoDaysAgoIso = daysAgoIso(2, 12, 0, REF_DATE);

    expect(formatDayGroupLabel(todayIso, REF_DATE)).toBe('Today');
    expect(formatDayGroupLabel(yesterdayIso, REF_DATE)).toBe('Yesterday');
    expect(formatDayGroupLabel(twoDaysAgoIso, REF_DATE)).toBe('Dec 14');
    expect(formatShortDate(todayIso)).toBe('Dec 16');
    expect(formatTimeShort(todayIso)).toBe('9:15 AM');
    expect(formatTimeShort(yesterdayIso)).toBe('4:20 PM');
    expect(formatDateSpan([yesterdayIso, todayIso])).toBe('Dec 15–16');
    expect(isSameMonth(todayIso, REF_DATE)).toBe(true);
  });
});

describe('seedData, ledger math, and strict Personal/Business isolation', () => {
  it('seeds PHP defaults, 3d-coach defaults, and exact derived wallet balances', () => {
    const snap = createSeedSnapshot(REF_DATE);

    expect(snap.preferences.currency).toBe('PHP');
    expect(snap.preferences.theme).toBe('default');
    expect(snap.activeWorkspace).toBe('personal');
    expect(snap.mascotPrefs.defaultSuitId).toBe(DEFAULT_SUIT_ID);
    expect(snap.mascotPrefs.defaultSuitId).toBe('3d-coach');
    expect(snap.mascotPrefs.appIconId).toBe('3d-coach');
    expect(SUIT_LIST.map((s) => s.id)).toEqual([
      '3d-coach',
      '3d-peeking',
      '3d-happy',
      '3d-focused',
      'coach-blazer',
      'ceo-suit',
      'celebration-tux',
      'analyst-suit',
    ]);

    const personalWallets = getWorkspaceWallets(snap.wallets, 'personal');
    const businessWallets = getWorkspaceWallets(snap.wallets, 'business');
    expect(personalWallets).toHaveLength(4);
    expect(businessWallets).toHaveLength(4);
    expect(personalWallets.every((w) => w.workspace === 'personal')).toBe(true);
    expect(businessWallets.every((w) => w.workspace === 'business')).toBe(true);

    const byId = new Map(snap.wallets.map((w) => [w.id, w]));
    expect(computeWalletBalance(byId.get('w-p-bank')!, snap.transactions)).toBe(2_845_000);
    expect(computeWalletBalance(byId.get('w-p-gcash')!, snap.transactions)).toBe(482_000);
    expect(computeWalletBalance(byId.get('w-p-cash')!, snap.transactions)).toBe(235_000);
    expect(computeWalletBalance(byId.get('w-p-card')!, snap.transactions)).toBe(-185_000);

    expect(computeWalletBalance(byId.get('w-b-operating')!, snap.transactions)).toBe(14_500_000);
    expect(computeWalletBalance(byId.get('w-b-petty')!, snap.transactions)).toBe(1_250_000);
    expect(computeWalletBalance(byId.get('w-b-ewallet')!, snap.transactions)).toBe(2_480_000);
    expect(computeWalletBalance(byId.get('w-b-reserve')!, snap.transactions)).toBe(6_500_000);

    expect(computeTotalBalance(snap.wallets, snap.transactions, 'personal')).toBe(3_377_000);
    expect(computeTotalBalance(snap.wallets, snap.transactions, 'business')).toBe(24_730_000);
  });

  it('keeps categories, transactions, totals, guards, and calm days strictly isolated', () => {
    const snap = createSeedSnapshot(REF_DATE);

    const pCats = getWorkspaceCategories(snap.categories, 'personal');
    const bCats = getWorkspaceCategories(snap.categories, 'business');
    expect(pCats.every((c) => c.workspace === 'personal')).toBe(true);
    expect(bCats.every((c) => c.workspace === 'business')).toBe(true);

    const pTxs = getWorkspaceTransactions(snap.transactions, 'personal');
    const bTxs = getWorkspaceTransactions(snap.transactions, 'business');
    expect(pTxs).toHaveLength(10);
    expect(bTxs.length).toBeGreaterThanOrEqual(7);
    expect(pTxs.every((t) => t.workspace === 'personal')).toBe(true);
    expect(bTxs.every((t) => t.workspace === 'business')).toBe(true);

    expect(countCalmDays(snap.transactions, 'personal', 7, REF_DATE)).toBeGreaterThanOrEqual(1);
    expect(groupTransactionsByDay(pTxs, REF_DATE)[0].label).toBe('Today');

    const pTotals = computeMonthlyTotals(snap.transactions, 'personal', REF_DATE);
    const bTotals = computeMonthlyTotals(snap.transactions, 'business', REF_DATE);
    expect(pTotals.incomeMinor).toBe(3_200_000);
    expect(bTotals.incomeMinor).toBe(12_700_000);
    expect(computeSafeToSpendToday(snap, 'personal', REF_DATE)).toBeGreaterThan(0);

    // Personal Food guard sits at 76% cozy
    const foodGuard = snap.guards.find((g) => g.id === 'guard-p-food')!;
    const foodProgress = computeGuardProgress(foodGuard, snap.transactions, REF_DATE);
    expect(foodProgress.percentage).toBe(76);
    expect(foodProgress.status).toBe('cozy');

    // Personal goals milestones: Japan Trip 75%, Desk Setup 100%
    const japan = snap.goals.find((g) => g.id === 'goal-p-japan')!;
    const desk = snap.goals.find((g) => g.id === 'goal-p-desk')!;
    expect(computeGoalProgress(japan)).toMatchObject({ percentage: 75, milestone: 75 });
    expect(computeGoalProgress(desk)).toMatchObject({ percentage: 100, remainingMinor: 0, milestone: 100 });
  });
});

describe('Select-to-Summary builder (Business ₱1,000 + ₱1,000 + ₱1,000 + ₱300 = ₱3,300)', () => {
  it('computes exact ₱3,300.00 total, 100% largest-remainder categories, and ignores other workspace IDs', () => {
    const snap = createSeedSnapshot(REF_DATE);
    snap.activeWorkspace = 'business';

    // Deliberately pass a personal transaction ID ('tx-p-01') to confirm strict isolation
    const summary = buildCustomSummary(
      snap,
      ['tx-b-01', 'tx-b-02', 'tx-b-03', 'tx-b-04', 'tx-p-01'],
      'Phase 2 site run',
    );

    expect(summary.workspace).toBe('business');
    expect(summary.title).toBe('Phase 2 site run');
    expect(summary.count).toBe(4);
    expect(summary.transactionIds).not.toContain('tx-p-01');
    expect(summary.totalExpenseMinor).toBe(330_000);
    expect(formatMoney(summary.totalExpenseMinor, 'PHP')).toBe('₱3,300.00');
    expect(summary.totalIncomeMinor).toBe(0);
    expect(summary.netMinor).toBe(-330_000);

    expect(summary.byCategory.map((c) => c.name)).toEqual([
      'Construction',
      'Food',
      'Transportation',
      'Gas',
    ]);
    const pctSum = summary.byCategory.reduce((acc, row) => acc + row.percentage, 0);
    expect(pctSum).toBe(100);

    expect(summary.narrative).toContain('₱3,300.00');
    expect(summary.narrative).not.toContain('!');
    expect(summary.privacyNarrative).not.toContain('₱');
    expect(summary.privacyNarrative).not.toContain('3,300');
    expect(summary.privacyNarrative).not.toContain('!');

    const csv = exportSummaryCsv(summary, snap.categories, snap.wallets, 'PHP');
    expect(csv).toContain('Phase 2 site run');
    expect(csv).toContain('3300.00');
  });
});

describe('insights, mascot copy/engine, and backup export', () => {
  it('computes workspace insights and calm mascot dialogue with zero exclamation marks', () => {
    const snap = createSeedSnapshot(REF_DATE);
    const report = computeInsights(snap, 'business', 7, REF_DATE);
    expect(report.dailySeries).toHaveLength(7);
    expect(report.totalExpenseMinor).toBeGreaterThan(0);
    expect(report.headline).not.toContain('!');

    expect(
      resolveActiveSuit(snap.mascotPrefs, { route: '/insights', workspace: 'personal' }),
    ).toBe('3d-focused');
    expect(
      resolveActiveSuit(snap.mascotPrefs, { route: '/', workspace: 'business' }),
    ).toBe('3d-coach');
    expect(
      resolveActiveSuit(snap.mascotPrefs, {
        route: '/add',
        workspace: 'personal',
        txType: 'income',
      }),
    ).toBe('3d-happy');
    expect(
      resolveActiveSuit(
        { ...snap.mascotPrefs, autoTailor: false },
        { route: '/insights', workspace: 'business' },
      ),
    ).toBe('3d-coach');

    const mood = computeMascotMood(snap, 'personal', REF_DATE);
    expect(mood.mood).toBe('steady');
    expect(mood.summaryLine).not.toContain('!');

    const copySamples = [
      ...BOOP_LINES.personal,
      ...BOOP_LINES.business,
      ...BOOP_LINES.privacy,
      ...SUIT_LIST.map((suit) => getBoopLine('personal', suit.id, 3)),
      resolveQuickLogReaction('expense', 'Construction', 'business'),
      resolveQuickLogReaction('expense', 'Food', 'personal'),
      resolveQuickLogReaction('income', 'Client Payments', 'business'),
      resolveQuickLogReaction('transfer', 'Savings', 'personal'),
      getGuardNote('cozy', 'Food', 'personal'),
      getGuardNote('over-brim', 'Materials', 'business'),
      getGoalNote(100, 'Desk Setup'),
    ];
    for (const line of copySamples) {
      expect(line).not.toContain('!');
      expect(line.trim().length).toBeGreaterThan(0);
    }
  });

  it('round-trips JSON backups and produces valid CSV', () => {
    const snap = createSeedSnapshot(REF_DATE);
    const serialized = serializeBackupJson(snap);
    const parsed = parseBackupJson(serialized);
    expect(parsed).toEqual(snap);
    expect(parseBackupJson('{"bad":true}')).toBeNull();

    const csv = exportLedgerCsv(
      getWorkspaceTransactions(snap.transactions, 'business'),
      snap.categories,
      snap.wallets,
      'PHP',
    );
    expect(csv).toContain('FLW-BIZ-2026-0201');
    expect(csv).toContain('PHP');
  });
});

describe('useFlowStore workspace isolation & undo', () => {
  beforeEach(() => {
    useFlowStore.getState().resetDemo();
  });

  it('clears selection and exits selectMode whenever workspace switches', () => {
    const store = useFlowStore.getState();
    store.setWorkspace('business');
    store.selectIds(['tx-b-01', 'tx-b-02', 'tx-b-03', 'tx-b-04']);
    expect(useFlowStore.getState().selectedIds).toHaveLength(4);
    expect(useFlowStore.getState().selectMode).toBe(true);

    useFlowStore.getState().toggleWorkspace();
    expect(useFlowStore.getState().snapshot.activeWorkspace).toBe('personal');
    expect(useFlowStore.getState().selectedIds).toEqual([]);
    expect(useFlowStore.getState().selectMode).toBe(false);
  });

  it('supports adding, deleting, and undoing transactions while rejecting cross-workspace refs', () => {
    const store = useFlowStore.getState();

    expect(() =>
      store.addTransaction({
        workspace: 'personal',
        type: 'expense',
        amountMinor: 50_000,
        walletId: 'w-b-operating',
        categoryId: 'cat-p-food',
      }),
    ).toThrow(/Workspace mismatch/i);

    const created = store.addTransaction({
      type: 'expense',
      amountMinor: 15_000,
      walletId: 'w-p-cash',
      categoryId: 'cat-p-coffee',
      merchant: 'Local Roaster',
      note: 'Pour over',
    });

    expect(
      useFlowStore.getState().snapshot.transactions.some((tx) => tx.id === created.id),
    ).toBe(true);

    useFlowStore.getState().deleteTransaction(created.id);
    expect(
      useFlowStore.getState().snapshot.transactions.some((tx) => tx.id === created.id),
    ).toBe(false);
    expect(useFlowStore.getState().toast?.undoAvailable).toBe(true);

    useFlowStore.getState().undoLastDelete();
    expect(
      useFlowStore.getState().snapshot.transactions.some((tx) => tx.id === created.id),
    ).toBe(true);
  });

  it('enforces strict multi-business isolation between Site Works Co., Brew & Bake Kiosk, and new businesses', () => {
    const snap = createSeedSnapshot(REF_DATE);
    expect(snap.businesses).toEqual([
      { id: SITEWORKS_BUSINESS_ID, name: 'Site Works Co.', swatch: 'slate' },
      { id: KIOSK_BUSINESS_ID, name: 'Brew & Bake Kiosk', swatch: 'ochre' },
    ]);
    expect(getActiveBusiness(snap).id).toBe(SITEWORKS_BUSINESS_ID);

    // Site Works Co. vs Brew & Bake Kiosk balances, wallets, categories, txs, guards, goals
    const swWallets = getWorkspaceWallets(snap.wallets, 'business', false, SITEWORKS_BUSINESS_ID);
    const kioskWallets = getWorkspaceWallets(snap.wallets, 'business', false, KIOSK_BUSINESS_ID);
    expect(swWallets).toHaveLength(4);
    expect(kioskWallets.map((w) => w.name)).toEqual(['Kiosk Cash Register', 'Kiosk GCash']);
    expect(computeWalletBalance(kioskWallets[0], snap.transactions)).toBe(1_850_000);
    expect(computeWalletBalance(kioskWallets[1], snap.transactions)).toBe(2_420_000);
    expect(computeTotalBalance(snap.wallets, snap.transactions, 'business', SITEWORKS_BUSINESS_ID)).toBe(
      24_730_000,
    );
    expect(computeTotalBalance(snap.wallets, snap.transactions, 'business', KIOSK_BUSINESS_ID)).toBe(
      4_270_000,
    );

    expect(
      getWorkspaceCategories(snap.categories, 'business', undefined, KIOSK_BUSINESS_ID).map((c) => c.name),
    ).toEqual(['Coffee Beans', 'Pastries', 'Rent & Utilities', 'Daily Sales']);
    expect(getWorkspaceTransactions(snap.transactions, 'business', KIOSK_BUSINESS_ID)).toHaveLength(4);
    expect(getWorkspaceGuards(snap.guards, 'business', SITEWORKS_BUSINESS_ID)).toHaveLength(3);
    expect(getWorkspaceGuards(snap.guards, 'business', KIOSK_BUSINESS_ID)).toHaveLength(1);
    expect(getWorkspaceGoals(snap.goals, 'business', KIOSK_BUSINESS_ID).map((g) => g.name)).toEqual([
      'Espresso Machine',
    ]);

    const swTotals = computeMonthlyTotals(snap.transactions, 'business', REF_DATE, SITEWORKS_BUSINESS_ID);
    const kioskTotals = computeMonthlyTotals(snap.transactions, 'business', REF_DATE, KIOSK_BUSINESS_ID);
    expect(swTotals.incomeMinor).toBe(12_700_000);
    expect(kioskTotals.incomeMinor).toBe(680_000);
    expect(kioskTotals.expenseMinor).toBe(1_505_000);

    // Insights and summaries isolate strictly by active business
    const swInsights = computeInsights(snap, 'business', 7, REF_DATE, SITEWORKS_BUSINESS_ID);
    const kioskInsights = computeInsights(snap, 'business', 7, REF_DATE, KIOSK_BUSINESS_ID);
    expect(swInsights.totalIncomeMinor).toBe(12_700_000);
    expect(kioskInsights.totalIncomeMinor).toBe(680_000);
    expect(kioskInsights.byCategory.every((c) => c.name !== 'Construction')).toBe(true);

    const kioskSnap = {
      ...snap,
      activeWorkspace: 'business' as const,
      activeBusinessId: KIOSK_BUSINESS_ID,
    };
    const kioskSummary = buildCustomSummary(kioskSnap, ['tx-k-02', 'tx-k-03', 'tx-b-01', 'tx-p-01']);
    expect(kioskSummary.businessId).toBe(KIOSK_BUSINESS_ID);
    expect(kioskSummary.businessName).toBe('Brew & Bake Kiosk');
    expect(kioskSummary.count).toBe(2);
    expect(kioskSummary.transactionIds).not.toContain('tx-b-01');
    expect(kioskSummary.transactionIds).not.toContain('tx-p-01');
    expect(kioskSummary.totalExpenseMinor).toBe(655_000);
    expect(computeSafeToSpendToday(kioskSnap, 'business', REF_DATE)).toBeGreaterThan(0);

    // Store multi-business actions & isolation
    const store = useFlowStore.getState();
    store.setWorkspace('business');
    store.selectIds(['tx-b-01', 'tx-b-02']);
    expect(useFlowStore.getState().selectedIds).toHaveLength(2);

    store.setActiveBusiness(KIOSK_BUSINESS_ID);
    expect(useFlowStore.getState().snapshot.activeBusinessId).toBe(KIOSK_BUSINESS_ID);
    expect(useFlowStore.getState().selectedIds).toEqual([]);
    expect(useFlowStore.getState().selectMode).toBe(false);

    // Cross-business wallet/category refs are rejected
    expect(() =>
      useFlowStore.getState().addTransaction({
        type: 'expense',
        amountMinor: 50_000,
        walletId: 'w-b-operating',
        categoryId: 'cat-k-beans',
      }),
    ).toThrow(/Business mismatch/i);

    // Adding a new business creates starter Operating Wallet + 4 categories and switches to it
    const createdBiz = useFlowStore.getState().addBusiness('Studio Craft', 'aqua');
    const afterAdd = useFlowStore.getState().snapshot;
    expect(afterAdd.activeWorkspace).toBe('business');
    expect(afterAdd.activeBusinessId).toBe(createdBiz.id);
    expect(createdBiz.swatch).toBe('aqua');

    const newWallets = getWorkspaceWallets(afterAdd.wallets, 'business', false, createdBiz.id);
    const newCats = getWorkspaceCategories(afterAdd.categories, 'business', undefined, createdBiz.id);
    expect(newWallets.map((w) => w.name)).toEqual(['Operating Wallet']);
    expect(newCats.map((c) => c.name)).toEqual(['Supplies', 'Food', 'Transportation', 'Client Sales']);

    // New records stamp activeBusinessId
    const newTx = useFlowStore.getState().addTransaction({
      type: 'expense',
      amountMinor: 45_000,
      walletId: newWallets[0].id,
      categoryId: newCats[0].id,
      merchant: 'Art Supply Co',
    });
    const newWallet = useFlowStore.getState().addWallet({
      name: 'Studio Reserve',
      type: 'savings-vault',
      finish: 'charcoal',
      initialBalanceMinor: 100_000,
    });
    const newCat = useFlowStore.getState().addCategory({
      name: 'Packaging',
      swatch: 'stone',
      icon: 'package',
      kind: 'expense',
    });
    const newGuard = useFlowStore.getState().upsertGuard(newCat.id, 300_000);
    const newGoal = useFlowStore.getState().addGoal({
      name: 'Laser Cutter',
      targetMinor: 4_000_000,
      icon: 'sparkles',
      swatch: 'aqua',
    });

    expect(newTx.businessId).toBe(createdBiz.id);
    expect(newWallet.businessId).toBe(createdBiz.id);
    expect(newCat.businessId).toBe(createdBiz.id);
    expect(newGuard.businessId).toBe(createdBiz.id);
    expect(newGoal.businessId).toBe(createdBiz.id);

    useFlowStore.getState().renameBusiness(createdBiz.id, 'Studio Craft PH');
    expect(getActiveBusiness(useFlowStore.getState().snapshot).name).toBe('Studio Craft PH');
  });

  it('migrates legacy light/dark themes and pre-multibiz snapshots cleanly while supporting default/monochrome switching', () => {
    const base = createSeedSnapshot(REF_DATE);
    const legacyRaw = {
      ...base,
      businesses: undefined,
      activeBusinessId: undefined,
      preferences: { ...base.preferences, theme: 'light', demoMode: true },
      wallets: base.wallets
        .filter((w) => w.businessId !== KIOSK_BUSINESS_ID)
        .map((w) => ({
          ...w,
          businessId: w.workspace === 'personal' ? 'stray-biz' : undefined,
        })),
      categories: base.categories
        .filter((c) => c.businessId !== KIOSK_BUSINESS_ID)
        .map((c) => ({ ...c, businessId: undefined })),
      transactions: base.transactions
        .filter((t) => t.businessId !== KIOSK_BUSINESS_ID)
        .map((t) => ({ ...t, businessId: undefined })),
      guards: base.guards
        .filter((g) => g.businessId !== KIOSK_BUSINESS_ID)
        .map((g) => ({ ...g, businessId: undefined })),
      goals: base.goals
        .filter((g) => g.businessId !== KIOSK_BUSINESS_ID)
        .map((g) => ({ ...g, businessId: undefined })),
    };

    const migratedLight = normalizeSnapshot(legacyRaw);
    expect(migratedLight.preferences.theme).toBe('default');
    expect(migratedLight.businesses.map((b) => b.id)).toEqual([
      SITEWORKS_BUSINESS_ID,
      KIOSK_BUSINESS_ID,
    ]);
    expect(migratedLight.activeBusinessId).toBe(SITEWORKS_BUSINESS_ID);
    expect(
      migratedLight.wallets.filter((w) => w.workspace === 'personal').every((w) => w.businessId === undefined),
    ).toBe(true);
    expect(
      migratedLight.wallets.filter((w) => w.workspace === 'business').every((w) => Boolean(w.businessId)),
    ).toBe(true);

    const migratedDark = normalizeSnapshot({
      ...base,
      preferences: { ...base.preferences, theme: 'dark' },
    });
    expect(migratedDark.preferences.theme).toBe('default');

    const preservedMono = normalizeSnapshot({
      ...base,
      preferences: { ...base.preferences, theme: 'monochrome' },
    });
    expect(preservedMono.preferences.theme).toBe('monochrome');

    // Legacy JSON backup using 'dark' theme imports and migrates cleanly
    const legacyBackupJson = JSON.stringify({
      ...legacyRaw,
      preferences: { ...base.preferences, theme: 'dark', demoMode: false },
    });
    const parsedLegacy = parseBackupJson(legacyBackupJson);
    expect(parsedLegacy).not.toBeNull();
    expect(parsedLegacy?.preferences.theme).toBe('default');
    expect(parsedLegacy?.businesses.length).toBeGreaterThanOrEqual(1);

    // Store theme switching
    useFlowStore.getState().setTheme('monochrome');
    expect(useFlowStore.getState().snapshot.preferences.theme).toBe('monochrome');
    useFlowStore.getState().setTheme('default');
    expect(useFlowStore.getState().snapshot.preferences.theme).toBe('default');
  });
});

describe('Talk with Flow AI Financial Brain (flowAiEngine)', () => {
  it('answers personal spending statistics, starter welcome seed topics, and dynamic category deep-dives', () => {
    const snap = createSeedSnapshot(REF_DATE);

    const welcome = buildStarterWelcome(snap, undefined, REF_DATE);
    expect(welcome.role).toBe('flow');
    expect(welcome.reaction).toBe('curious');
    expect(welcome.suitId).toBe(mapReactionToSuit('curious'));
    expect(welcome.suitId).toBe('3d-peeking');
    expect(welcome.followUps).toHaveLength(4);
    expect(welcome.text).toContain('₱33,770.00');
    expect(welcome.text).not.toContain('!');

    const seededWelcome = buildStarterWelcome(
      snap,
      'Food led spending at 44% over the last 7 days',
      REF_DATE,
    );
    expect(seededWelcome.reaction).toBe('analyst');
    expect(seededWelcome.suitId).toBe('3d-focused');
    expect(seededWelcome.text).toContain('Food');
    expect(seededWelcome.followUps).toHaveLength(4);

    const statsReply = generateFlowReply(
      snap,
      'Where did my money go this week?',
      [welcome],
      REF_DATE,
    );
    expect(statsReply.reaction).toBe('analyst');
    expect(statsReply.suitId).toBe('3d-focused');
    expect(statsReply.breakdown?.[0].label).toBe('Food');
    expect(statsReply.breakdown?.[0].value).toBe('₱6,080.00');
    expect(statsReply.actions?.some((a) => a.route === '/insights')).toBe(true);
    expect(statsReply.actions?.some((a) => a.route.startsWith('/summary?ids='))).toBe(true);
    expect(statsReply.text).not.toContain('!');

    const foodReply = generateFlowReply(
      snap,
      'How much did I spend on Food?',
      [welcome, statsReply],
      REF_DATE,
    );
    expect(foodReply.text).toContain('₱6,080.00');
    expect(foodReply.text).toContain('76%');
    expect(foodReply.text).toContain('Site Works Co.');
    expect(foodReply.actions?.some((a) => a.route === '/activity?category=cat-p-food')).toBe(true);
    expect(foodReply.text).not.toContain('!');
  });

  it('compares Site Works Co. and Brew & Bake Kiosk side-by-side and builds scoped summaries', () => {
    const snap = createSeedSnapshot(REF_DATE);

    const compareReply = generateFlowReply(snap, 'Compare my businesses', [], REF_DATE);
    expect(compareReply.text).toContain('Site Works Co.');
    expect(compareReply.text).toContain('Brew & Bake Kiosk');
    expect(compareReply.text).toContain('₱247,300.00');
    expect(compareReply.text).toContain('₱42,700.00');
    expect(compareReply.breakdown).toHaveLength(2);
    const pctSum = (compareReply.breakdown ?? []).reduce((sum, row) => sum + row.percent, 0);
    expect(pctSum).toBe(100);
    expect(compareReply.actions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          switchWorkspace: 'business',
          switchBusinessId: SITEWORKS_BUSINESS_ID,
        }),
        expect.objectContaining({
          switchWorkspace: 'business',
          switchBusinessId: KIOSK_BUSINESS_ID,
        }),
      ]),
    );
    expect(compareReply.text).not.toContain('!');

    const kioskReply = generateFlowReply(
      snap,
      'How is Brew & Bake Kiosk doing?',
      [compareReply],
      REF_DATE,
    );
    expect(kioskReply.reaction).toBe('careful');
    expect(kioskReply.suitId).toBe('3d-coach');
    expect(kioskReply.text).toContain('Brew & Bake Kiosk');
    expect(kioskReply.text).toContain('₱42,700.00');
    expect(kioskReply.actions?.[0]).toMatchObject({
      switchWorkspace: 'business',
      switchBusinessId: KIOSK_BUSINESS_ID,
    });

    const summaryReply = generateFlowReply(
      snap,
      'Summarize my recent business logs',
      [],
      REF_DATE,
    );
    expect(summaryReply.reaction).toBe('analyst');
    expect(summaryReply.actions?.some((a) => a.route.startsWith('/summary?ids='))).toBe(true);
    expect(summaryReply.breakdown?.length).toBeGreaterThan(0);
  });

  it('evaluates live affordability against safe-to-spend/guards and computes real savings example math', () => {
    const snap = createSeedSnapshot(REF_DATE);

    const cozySpend = generateFlowReply(snap, 'Can I spend ₱200 today?', [], REF_DATE);
    expect(cozySpend.reaction).toBe('happy');
    expect(cozySpend.suitId).toBe('3d-happy');
    expect(cozySpend.text).toContain('₱200.00');
    expect(cozySpend.text).not.toContain('!');

    const tightSpend = generateFlowReply(
      snap,
      'Can I spend ₱2,500 on Food today?',
      [cozySpend],
      REF_DATE,
    );
    expect(tightSpend.reaction).toBe('careful');
    expect(tightSpend.suitId).toBe('3d-coach');
    expect(tightSpend.text).toContain('₱2,500.00');
    expect(tightSpend.text).toContain('Food');
    expect(tightSpend.tips?.length).toBeGreaterThanOrEqual(2);
    expect(tightSpend.text).not.toContain('!');

    // Multi-turn follow-up picks up Food from history and calculates real 20% trim + goal timeline
    const tipsReply = generateFlowReply(
      snap,
      'Give me tips and an example to save on that',
      [tightSpend],
      REF_DATE,
    );
    expect(tipsReply.reaction).toBe('coach');
    expect(tipsReply.suitId).toBe('3d-coach');
    expect(tipsReply.text).toContain('Food');
    expect(tipsReply.text).toContain('₱1,216.00'); // 20% of ₱6,080.00
    expect(tipsReply.text).toContain('Japan Trip');
    expect(tipsReply.tips).toHaveLength(3);
    expect(tipsReply.tips?.every((tip) => !tip.includes('!'))).toBe(true);

    const contextPrompt = buildLedgerContextPrompt(snap, REF_DATE);
    expect(contextPrompt).toContain('Personal Ledger');
    expect(contextPrompt).toContain('Site Works Co.');
    expect(contextPrompt).toContain('Brew & Bake Kiosk');
    expect(contextPrompt).toContain('₱33,770.00');
  });
});

describe('Flow Aquarium pet engine (wealth rarity, skinny/dead states, feeding & renaming)', () => {
  beforeEach(() => {
    useFlowStore.getState().resetDemo();
  });

  it('kills fish at zero or negative balance and makes low-fund fish smaller and skinnier', () => {
    const initial = createDefaultAquariumState();

    const deadView = resolveAquariumView(0, initial);
    expect(deadView.alive).toBe(false);
    expect(deadView.tier.rarity).toBe('starved');
    expect(deadView.waterClarity).toBe('murky');
    expect(deadView.fish).toHaveLength(1);
    expect(deadView.fish[0].alive).toBe(false);
    expect(deadView.fish[0].moodState).toBe('dead');
    expect(deadView.fish[0].healthPercent).toBe(0);
    expect(deadView.fish[0].scaleY).toBeLessThan(0.5);

    const negativeView = resolveAquariumView(-50_000, initial);
    expect(negativeView.alive).toBe(false);
    expect(negativeView.tier.rarity).toBe('starved');

    const skinnyView = resolveAquariumView(120_000, initial); // ₱1,200
    expect(skinnyView.alive).toBe(true);
    expect(skinnyView.tier.rarity).toBe('common');
    expect(skinnyView.tier.species).toBe('Skinny Minnow');
    expect(skinnyView.fish).toHaveLength(1);
    expect(skinnyView.fish[0].moodState).toBe('skinny');
    expect(skinnyView.fish[0].scaleX).toBeLessThan(0.85);
    expect(skinnyView.fish[0].scaleY).toBeLessThan(0.72);
  });

  it('evolves rarity and multiplies fish school as balance increases', () => {
    const base = createDefaultAquariumState();

    const rareView = resolveAquariumView(3_377_000, base); // ₱33,770 personal demo balance
    expect(rareView.tier.rarity).toBe('rare');
    expect(rareView.fish).toHaveLength(2);
    expect(rareView.fish[0].hasSparkle).toBe(true);
    expect(rareView.fish[0].hasCrown).toBe(false);

    const epicView = resolveAquariumView(8_500_000, base); // ₱85,000
    expect(epicView.tier.rarity).toBe('epic');
    expect(epicView.fish).toHaveLength(3);
    expect(epicView.fish[0].hasCrown).toBe(true);
    expect(epicView.waterClarity).toBe('radiant');

    const legendaryView = resolveAquariumView(24_730_000, base); // ₱247,300 Site Works Co.
    expect(legendaryView.tier.rarity).toBe('legendary');
    expect(legendaryView.fish).toHaveLength(5);
    expect(legendaryView.fish[0].hasCrown).toBe(true);
    expect(legendaryView.fish[0].scaleX).toBeGreaterThan(1.1);

    const maxView = resolveAquariumView(35_000_000, base); // ₱350,000
    expect(maxView.tier.rarity).toBe('legendary');
    expect(maxView.fish).toHaveLength(6);
    expect(maxView.progressToNextPercent).toBe(100);
  });

  it('persists custom fish names and feeding stats in useFlowStore across wealth tiers', () => {
    const store = useFlowStore.getState();

    store.renameAquariumFish('fish-1', 'Goldie');
    store.renameAquariumFish('fish-2', 'Bubbles');
    store.feedAquariumFish('fish-1', 2);

    const aq = useFlowStore.getState().snapshot.aquarium;
    expect(aq).toBeDefined();
    expect(aq?.totalFeeds).toBe(1);
    expect(aq?.fish[0].name).toBe('Goldie');
    expect(aq?.fish[0].feedsCount).toBe(1);
    expect(aq?.fish[0].hunger).toBe(100);
    expect(aq?.fish[1].name).toBe('Bubbles');

    // Renamed fish persist even when balance shifts from Rare to Legendary
    const resolved = resolveAquariumView(25_000_000, aq);
    expect(resolved.fish).toHaveLength(5);
    expect(resolved.fish[0].name).toBe('Goldie');
    expect(resolved.fish[1].name).toBe('Bubbles');

    // Persists through normalizeSnapshot & JSON backup round-trip (reload safety)
    const rehydrated = normalizeSnapshot(useFlowStore.getState().snapshot);
    expect(rehydrated.aquarium?.fish[0].name).toBe('Goldie');
    expect(rehydrated.aquarium?.fish[1].name).toBe('Bubbles');
    expect(rehydrated.aquarium?.totalFeeds).toBe(1);
    const parsedBackup = parseBackupJson(serializeBackupJson(rehydrated));
    expect(parsedBackup?.aquarium?.fish[0].name).toBe('Goldie');
  });
});

describe('From-scratch first launch & persistent user storage', () => {
  it('starts completely blank on first open, saves setup + transactions, and restores on reload', async () => {
    let savedJson: string | null = null;
    const memoryAdapter = {
      async load() {
        return savedJson ? parseBackupJson(savedJson) : null;
      },
      async save(snapshot: ReturnType<typeof createBlankInitialSnapshot>) {
        savedJson = serializeBackupJson(snapshot);
      },
      async clear() {
        savedJson = null;
      },
    };

    // 1. Brand-new device (empty storage) -> zero demo data, onboarded === false
    await useFlowStore.getState().hydrate(memoryAdapter);
    const initial = useFlowStore.getState().snapshot;
    expect(initial.preferences.onboarded).toBe(false);
    expect(initial.preferences.demoMode).toBe(false);
    expect(initial.wallets).toHaveLength(0);
    expect(initial.transactions).toHaveLength(0);
    expect(initial.goals).toHaveLength(0);
    expect(initial.guards).toHaveLength(0);
    expect(initial.businesses).toHaveLength(0);

    // 2. Complete onboarding setup from scratch
    useFlowStore.getState().startFresh('PHP', 'personal', 'My Cash', 150_000, {
      businessName: 'Raian Studio',
      theme: 'monochrome',
      fishName: 'Koi',
    });

    const afterSetup = useFlowStore.getState().snapshot;
    expect(afterSetup.preferences.onboarded).toBe(true);
    expect(afterSetup.preferences.demoMode).toBe(false);
    expect(afterSetup.preferences.theme).toBe('monochrome');
    expect(afterSetup.transactions).toHaveLength(0);
    expect(afterSetup.aquarium?.fish[0].name).toBe('Koi');
    expect(afterSetup.businesses[0].name).toBe('Raian Studio');

    const wallet = getWorkspaceWallets(afterSetup.wallets, 'personal')[0];
    const foodCat = getWorkspaceCategories(afterSetup.categories, 'personal', 'expense')[0];
    expect(wallet.name).toBe('My Cash');
    expect(wallet.initialBalanceMinor).toBe(150_000);

    // 3. Log a real user transaction
    useFlowStore.getState().addTransaction({
      type: 'expense',
      amountMinor: 25_000,
      walletId: wallet.id,
      categoryId: foodCat.id,
      merchant: 'Morning Coffee',
      note: 'Iced americano',
    });

    // 4. Simulate full app reload by wiping in-memory state and re-hydrating from storage
    useFlowStore.setState({ snapshot: createBlankInitialSnapshot(), hydrated: false });
    await useFlowStore.getState().hydrate(memoryAdapter);

    const reloaded = useFlowStore.getState().snapshot;
    expect(reloaded.preferences.onboarded).toBe(true);
    expect(reloaded.preferences.theme).toBe('monochrome');
    expect(reloaded.transactions).toHaveLength(1);
    expect(reloaded.transactions[0].merchant).toBe('Morning Coffee');
    expect(reloaded.aquarium?.fish[0].name).toBe('Koi');
    expect(computeTotalBalance(reloaded.wallets, reloaded.transactions, 'personal')).toBe(125_000);

    // 5. Wipe to scratch resets cleanly back to empty un-onboarded state
    useFlowStore.getState().wipeToScratch();
    const wiped = useFlowStore.getState().snapshot;
    expect(wiped.preferences.onboarded).toBe(false);
    expect(wiped.wallets).toHaveLength(0);
    expect(wiped.transactions).toHaveLength(0);
  });

  it('preserves existing v1 user progress on upgrade and supports renaming wallets/categories, deleting default categories, and editing/logo/deleting businesses', async () => {
    const sampleLogo =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    // Simulate a pre-upgrade v1 snapshot saved by the older APK (no logoDataUrl fields yet)
    const preUpgradeSnap = createSeedSnapshot(REF_DATE);
    let savedJson: string | null = serializeBackupJson(preUpgradeSnap);
    const memoryAdapter = {
      async load() {
        return savedJson ? parseBackupJson(savedJson) : null;
      },
      async save(snapshot: ReturnType<typeof createBlankInitialSnapshot>) {
        savedJson = serializeBackupJson(snapshot);
      },
      async clear() {
        savedJson = null;
      },
    };

    // Hydrate from pre-upgrade storage -> zero data lost
    await useFlowStore.getState().hydrate(memoryAdapter);
    const hydrated = useFlowStore.getState().snapshot;
    expect(hydrated.transactions).toHaveLength(preUpgradeSnap.transactions.length);
    expect(hydrated.wallets).toHaveLength(preUpgradeSnap.wallets.length);
    expect(hydrated.businesses).toHaveLength(2);

    // 1. Rename an existing wallet (and ignore empty rename)
    useFlowStore.getState().updateWallet('w-p-bank', { name: 'BPI Payroll' });
    expect(
      useFlowStore.getState().snapshot.wallets.find((w) => w.id === 'w-p-bank')?.name,
    ).toBe('BPI Payroll');
    useFlowStore.getState().updateWallet('w-p-bank', { name: '   ' });
    expect(
      useFlowStore.getState().snapshot.wallets.find((w) => w.id === 'w-p-bank')?.name,
    ).toBe('BPI Payroll');

    // 2. Rename a default category and delete another default category safely
    useFlowStore.getState().updateCategory('cat-p-coffee', {
      name: 'Cafe & Drinks',
      swatch: 'aqua',
      icon: 'coffee',
    });
    const renamedCat = useFlowStore
      .getState()
      .snapshot.categories.find((c) => c.id === 'cat-p-coffee');
    expect(renamedCat?.name).toBe('Cafe & Drinks');
    expect(renamedCat?.swatch).toBe('aqua');

    // Delete built-in default category 'cat-p-food' (which has existing transactions & a guard)
    const txCountBefore = useFlowStore.getState().snapshot.transactions.length;
    useFlowStore.getState().deleteCategory('cat-p-food');
    const afterCatDelete = useFlowStore.getState().snapshot;
    expect(afterCatDelete.categories.some((c) => c.id === 'cat-p-food')).toBe(false);
    expect(afterCatDelete.guards.some((g) => g.categoryId === 'cat-p-food')).toBe(false);
    // Existing transactions remain intact and degrade cleanly to Uncategorized in insights
    expect(afterCatDelete.transactions).toHaveLength(txCountBefore);
    const insightsAfter = computeInsights(afterCatDelete, 'personal', 7, REF_DATE);
    expect(insightsAfter.byCategory.some((c) => c.name === 'Uncategorized')).toBe(true);

    // 3. Edit a business (rename + swatch + logo), then clear logo, and add a new business with logo
    useFlowStore.getState().updateBusiness(SITEWORKS_BUSINESS_ID, {
      name: 'Site Works Builders',
      swatch: 'terracotta',
      logoDataUrl: sampleLogo,
    });
    const editedBiz = useFlowStore
      .getState()
      .snapshot.businesses.find((b) => b.id === SITEWORKS_BUSINESS_ID);
    expect(editedBiz?.name).toBe('Site Works Builders');
    expect(editedBiz?.swatch).toBe('terracotta');
    expect(editedBiz?.logoDataUrl).toBe(sampleLogo);

    const addedBiz = useFlowStore.getState().addBusiness('Flow Studio', 'indigo', sampleLogo);
    expect(addedBiz.logoDataUrl).toBe(sampleLogo);

    // 4. Delete a business -> removes only that business's records; Personal and remaining businesses stay intact
    useFlowStore.getState().deleteBusiness(KIOSK_BUSINESS_ID);
    const afterBizDelete = useFlowStore.getState().snapshot;
    expect(afterBizDelete.businesses.some((b) => b.id === KIOSK_BUSINESS_ID)).toBe(false);
    expect(afterBizDelete.wallets.some((w) => w.businessId === KIOSK_BUSINESS_ID)).toBe(false);
    expect(afterBizDelete.transactions.some((tx) => tx.businessId === KIOSK_BUSINESS_ID)).toBe(
      false,
    );
    expect(afterBizDelete.wallets.some((w) => w.id === 'w-p-bank')).toBe(true);

    // 5. Reload from persisted storage -> deleted default category, renamed wallet/category, and business logo all survive reload
    useFlowStore.setState({ snapshot: createBlankInitialSnapshot(), hydrated: false });
    await useFlowStore.getState().hydrate(memoryAdapter);
    const reloaded = useFlowStore.getState().snapshot;
    expect(reloaded.wallets.find((w) => w.id === 'w-p-bank')?.name).toBe('BPI Payroll');
    expect(reloaded.categories.find((c) => c.id === 'cat-p-coffee')?.name).toBe('Cafe & Drinks');
    expect(reloaded.categories.some((c) => c.id === 'cat-p-food')).toBe(false);
    expect(reloaded.businesses.find((b) => b.id === SITEWORKS_BUSINESS_ID)?.logoDataUrl).toBe(
      sampleLogo,
    );
    expect(reloaded.businesses.some((b) => b.id === KIOSK_BUSINESS_ID)).toBe(false);

    // 6. Deleting all remaining businesses falls back cleanly to personal and stays empty across reload
    for (const biz of [...reloaded.businesses]) {
      useFlowStore.getState().deleteBusiness(biz.id);
    }
    expect(useFlowStore.getState().snapshot.businesses).toHaveLength(0);
    expect(useFlowStore.getState().snapshot.activeWorkspace).toBe('personal');
    expect(useFlowStore.getState().snapshot.activeBusinessId).toBe('');

    useFlowStore.setState({ snapshot: createBlankInitialSnapshot(), hydrated: false });
    await useFlowStore.getState().hydrate(memoryAdapter);
    expect(useFlowStore.getState().snapshot.businesses).toHaveLength(0);
    expect(useFlowStore.getState().snapshot.activeWorkspace).toBe('personal');
  });
});
