import { CURRENCIES } from './constants';
import { formatShortDate, getDaysLeftInMonth, toLocalDateKey } from './dateUtils';
import { computeGoalProgress, type GoalProgress } from './goals';
import { computeGuardProgress, getTideStatusLabel, type GuardProgress } from './guards';
import { computeInsights, type InsightsReport } from './insights';
import {
  computeMonthlyTotals,
  computeSafeToSpendToday,
  computeTotalBalance,
  computeWalletBalance,
  getActiveBusiness,
  getActiveBusinessId,
  getWorkspaceCategories,
  getWorkspaceGoals,
  getWorkspaceGuards,
  getWorkspaceTransactions,
  getWorkspaceWallets,
  type MonthlyTotals,
} from './ledger';
import { formatMoney, parseMajorToMinor } from './moneyFormat';
import { allocateLargestRemainderPercentages, buildCustomSummary } from './summaryBuilder';
import type {
  BudgetGuard,
  BusinessProfile,
  Category,
  CurrencyCode,
  FlowSnapshot,
  SavingsGoal,
  SuitId,
  Transaction,
  Wallet,
  WorkspaceScope,
} from './types';

export type FlowReaction =
  | 'curious'
  | 'thinking'
  | 'happy'
  | 'analyst'
  | 'coach'
  | 'careful'
  | 'excited';

export interface ChatMetricPill {
  label: string;
  value: string;
  tone?: 'neutral' | 'positive' | 'negative' | 'warning';
}

export interface ChatBreakdownRow {
  label: string;
  value: string;
  percent: number;
}

export interface ChatActionLink {
  label: string;
  route: string;
  switchWorkspace?: WorkspaceScope;
  switchBusinessId?: string;
}

export interface FlowChatMessage {
  id: string;
  role: 'user' | 'flow';
  text: string;
  timestamp: string;
  reaction?: FlowReaction;
  suitId?: SuitId;
  metrics?: ChatMetricPill[];
  breakdown?: ChatBreakdownRow[];
  tips?: string[];
  actions?: ChatActionLink[];
  followUps?: string[];
}

export const REACTION_TO_SUIT: Record<FlowReaction, SuitId> = {
  curious: '3d-peeking',
  thinking: '3d-focused',
  analyst: '3d-focused',
  happy: '3d-happy',
  excited: '3d-happy',
  coach: '3d-coach',
  careful: '3d-coach',
};

export function mapReactionToSuit(reaction: FlowReaction): SuitId {
  return REACTION_TO_SUIT[reaction];
}

let chatMessageCounter = 0;

function nextMessageId(): string {
  chatMessageCounter += 1;
  return `flow-msg-${Date.now().toString(36)}-${chatMessageCounter.toString(36)}`;
}

function sanitizeVoice(text: string): string {
  return text.replace(/!/g, '.').replace(/\.\.+/g, '.').trim();
}

function createFlowMessage(
  partial: Omit<FlowChatMessage, 'id' | 'role' | 'timestamp' | 'suitId'> & {
    reaction: FlowReaction;
  },
  timestampIso: string,
): FlowChatMessage {
  return {
    id: nextMessageId(),
    role: 'flow',
    timestamp: timestampIso,
    suitId: mapReactionToSuit(partial.reaction),
    ...partial,
    text: sanitizeVoice(partial.text),
    tips: partial.tips?.map(sanitizeVoice),
    followUps: partial.followUps?.map(sanitizeVoice),
  };
}

interface GuardSummary {
  guard: BudgetGuard;
  categoryName: string;
  progress: GuardProgress;
}

interface GoalSummary {
  goal: SavingsGoal;
  progress: GoalProgress;
}

interface MerchantSummary {
  merchant: string;
  totalMinor: number;
  count: number;
}

interface WalletSummary {
  wallet: Wallet;
  balanceMinor: number;
}

interface ScopeAnalytics {
  workspace: WorkspaceScope;
  businessId?: string;
  businessName?: string;
  label: string;
  wallets: WalletSummary[];
  totalBalanceMinor: number;
  liquidBalanceMinor: number;
  safeToSpendTodayMinor: number;
  monthly: MonthlyTotals;
  insights7d: InsightsReport;
  insights30d: InsightsReport;
  insights90d: InsightsReport;
  transactions: Transaction[];
  categories: Category[];
  guards: GuardSummary[];
  goals: GoalSummary[];
  topMerchant: MerchantSummary | null;
  netMarginPct: number | null;
}

interface TargetScope {
  workspace: WorkspaceScope;
  businessId?: string;
  explicit: boolean;
}

interface CategoryMatch {
  category: Category;
  workspace: WorkspaceScope;
  businessId?: string;
}

interface HistoryContext {
  workspace?: WorkspaceScope;
  businessId?: string;
  category?: CategoryMatch;
  goal?: SavingsGoal;
}

const BUSINESS_STOPWORDS = new Set([
  'co',
  'inc',
  'llc',
  'ltd',
  'corp',
  'the',
  'and',
  'for',
  'of',
  'ph',
  'my',
]);

const CATEGORY_ALIASES: Record<string, readonly string[]> = {
  food: ['food', 'dining', 'meal', 'meals', 'lunch', 'dinner', 'breakfast', 'groceries', 'grocery', 'eat', 'eating', 'restaurant'],
  coffee: ['coffee', 'latte', 'cafe', 'espresso', 'matcha'],
  'coffee beans': ['coffee beans', 'beans', 'roast', 'arabica'],
  pastries: ['pastry', 'pastries', 'bakery', 'bread', 'croissant', 'baked'],
  transportation: ['transportation', 'transport', 'commute', 'ride', 'rides', 'grab', 'toll', 'tolls', 'transit', 'fare', 'van', 'fleet'],
  gas: ['gas', 'fuel', 'petrol', 'diesel', 'gasoline', 'shell', 'petron'],
  bills: ['bills', 'bill', 'utility', 'utilities', 'electric', 'electricity', 'power', 'internet', 'fiber', 'meralco', 'water'],
  'rent & utilities': ['rent', 'lease', 'stall', 'utilities', 'meralco'],
  construction: ['construction', 'site', 'framing', 'build', 'building', 'hardware', 'contractor'],
  materials: ['materials', 'material', 'cement', 'lumber', 'rebar', 'supplies', 'supply', 'inventory'],
  logistics: ['logistics', 'freight', 'delivery', 'shipping', 'courier', 'lalamove'],
  'client payments': ['client payments', 'clients', 'billing', 'retainer', 'invoices'],
  'daily sales': ['daily sales', 'walk-in', 'counter sales'],
  payday: ['payday', 'salary', 'payroll', 'paycheck'],
  savings: ['savings transfer', 'top-up'],
};

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9₱$€¥.,&%\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWholePhrase(haystack: string, phrase: string): boolean {
  const clean = phrase.trim().toLowerCase();
  if (!clean) return false;
  const pattern = new RegExp(`(?:^|\\b)${escapeRegExp(clean)}(?:\\b|$)`, 'i');
  return pattern.test(haystack);
}

function matchesAnyKeyword(text: string, keywords: readonly string[]): boolean {
  return keywords.some((kw) => containsWholePhrase(text, kw));
}

/**
 * Anchors date-based queries to `explicitRefDate` or `new Date()` when the snapshot
 * has activity within 30 days of today; otherwise falls back to the latest transaction
 * date so historical or fixed-date snapshots still compute accurate windows.
 */
function resolveReferenceDate(snapshot: FlowSnapshot, explicitRefDate?: Date): Date {
  if (explicitRefDate) {
    return new Date(explicitRefDate.getTime());
  }
  const now = new Date();
  if (snapshot.transactions.length === 0) {
    return now;
  }

  let latestMs = -Infinity;
  for (const tx of snapshot.transactions) {
    const ms = new Date(tx.timestamp).getTime();
    if (!Number.isNaN(ms) && ms > latestMs) {
      latestMs = ms;
    }
  }
  if (!Number.isFinite(latestMs)) {
    return now;
  }

  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  if (Math.abs(now.getTime() - latestMs) <= thirtyDaysMs) {
    return now;
  }
  return new Date(latestMs);
}

function formatCompactMoney(minor: number, currency: CurrencyCode): string {
  return formatMoney(minor, currency, { compact: true });
}

function sampleAffordabilityMajor(currency: CurrencyCode, safeMinor: number): number {
  const cfg = CURRENCIES[currency];
  const divisor = cfg.decimals === 0 ? 1 : 10 ** cfg.decimals;
  const safeMajor = safeMinor / divisor;

  if (currency === 'JPY') {
    return safeMajor > 3000 ? 5000 : 2500;
  }
  if (currency === 'PHP') {
    return safeMajor > 1200 ? 2500 : 1500;
  }
  return safeMajor > 40 ? 75 : 50;
}

function computeTopMerchant(transactions: Transaction[]): MerchantSummary | null {
  const map = new Map<string, MerchantSummary>();
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    const label = tx.merchant.trim();
    if (!label) continue;
    const key = label.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.totalMinor += tx.amountMinor;
      existing.count += 1;
    } else {
      map.set(key, { merchant: label, totalMinor: tx.amountMinor, count: 1 });
    }
  }
  const sorted = Array.from(map.values()).sort((a, b) => {
    if (b.totalMinor !== a.totalMinor) return b.totalMinor - a.totalMinor;
    return b.count - a.count;
  });
  return sorted[0] ?? null;
}

function summarizeScope(
  snapshot: FlowSnapshot,
  workspace: WorkspaceScope,
  refDate: Date,
  businessId?: string,
): ScopeAnalytics {
  const resolvedBusinessId =
    workspace === 'business' ? (businessId ?? getActiveBusinessId(snapshot)) : undefined;
  const business =
    workspace === 'business'
      ? (snapshot.businesses.find((b) => b.id === resolvedBusinessId) ??
        getActiveBusiness(snapshot))
      : undefined;

  const wsWallets = getWorkspaceWallets(snapshot.wallets, workspace, false, resolvedBusinessId);
  const transactions = getWorkspaceTransactions(
    snapshot.transactions,
    workspace,
    resolvedBusinessId,
  );
  const categories = getWorkspaceCategories(
    snapshot.categories,
    workspace,
    undefined,
    resolvedBusinessId,
  );
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  const wallets: WalletSummary[] = wsWallets.map((wallet) => ({
    wallet,
    balanceMinor: computeWalletBalance(wallet, transactions),
  }));

  const totalBalanceMinor = computeTotalBalance(
    snapshot.wallets,
    snapshot.transactions,
    workspace,
    resolvedBusinessId,
  );

  const liquidBalanceMinor = wallets
    .filter((entry) => entry.wallet.type !== 'savings-vault')
    .reduce((sum, entry) => sum + entry.balanceMinor, 0);

  const safeToSpendTodayMinor = computeSafeToSpendToday(
    snapshot,
    workspace,
    refDate,
    resolvedBusinessId,
  );

  const monthly = computeMonthlyTotals(
    snapshot.transactions,
    workspace,
    refDate,
    resolvedBusinessId,
  );

  const insights7d = computeInsights(snapshot, workspace, 7, refDate, resolvedBusinessId);
  const insights30d = computeInsights(snapshot, workspace, 30, refDate, resolvedBusinessId);
  const insights90d = computeInsights(snapshot, workspace, 90, refDate, resolvedBusinessId);

  const wsGuards = getWorkspaceGuards(snapshot.guards, workspace, resolvedBusinessId);
  const guards: GuardSummary[] = wsGuards
    .map((guard) => ({
      guard,
      categoryName: categoryNameById.get(guard.categoryId) ?? 'Spending',
      progress: computeGuardProgress(guard, transactions, refDate),
    }))
    .sort((a, b) => b.progress.percentage - a.progress.percentage);

  const wsGoals = getWorkspaceGoals(snapshot.goals, workspace, resolvedBusinessId);
  const goals: GoalSummary[] = wsGoals.map((goal) => ({
    goal,
    progress: computeGoalProgress(goal),
  }));

  const thirtyDaysCutoff = refDate.getTime() - 30 * 24 * 60 * 60 * 1000;
  const recentExpenses = transactions.filter(
    (tx) => tx.type === 'expense' && new Date(tx.timestamp).getTime() >= thirtyDaysCutoff,
  );
  const topMerchant = computeTopMerchant(recentExpenses.length > 0 ? recentExpenses : transactions);

  const marginBaseIncome =
    monthly.incomeMinor > 0 ? monthly.incomeMinor : insights30d.totalIncomeMinor;
  const marginBaseExpense =
    monthly.incomeMinor > 0 ? monthly.expenseMinor : insights30d.totalExpenseMinor;
  const netMarginPct =
    marginBaseIncome > 0
      ? Math.round(((marginBaseIncome - marginBaseExpense) / marginBaseIncome) * 100)
      : null;

  return {
    workspace,
    businessId: resolvedBusinessId,
    businessName: business?.name,
    label: workspace === 'business' ? (business?.name ?? 'Business ledger') : 'Personal ledger',
    wallets,
    totalBalanceMinor,
    liquidBalanceMinor,
    safeToSpendTodayMinor,
    monthly,
    insights7d,
    insights30d,
    insights90d,
    transactions,
    categories,
    guards,
    goals,
    topMerchant,
    netMarginPct,
  };
}

function buildSwitchProps(
  snapshot: FlowSnapshot,
  workspace: WorkspaceScope,
  businessId?: string,
): Pick<ChatActionLink, 'switchWorkspace' | 'switchBusinessId'> {
  if (workspace === 'business') {
    const targetBiz = businessId ?? getActiveBusinessId(snapshot);
    return { switchWorkspace: 'business', switchBusinessId: targetBiz };
  }
  if (snapshot.activeWorkspace !== 'personal') {
    return { switchWorkspace: 'personal' };
  }
  return {};
}

function findMatchingBusinesses(snapshot: FlowSnapshot, query: string): BusinessProfile[] {
  const norm = normalizeText(query);
  const compactQuery = norm.replace(/[^a-z0-9]/g, '');
  const matched: BusinessProfile[] = [];

  for (const biz of snapshot.businesses) {
    const bizNorm = normalizeText(biz.name);
    const bizCompact = bizNorm.replace(/[^a-z0-9]/g, '');
    if (
      (bizNorm.length > 0 && norm.includes(bizNorm)) ||
      (bizCompact.length >= 4 && compactQuery.includes(bizCompact))
    ) {
      matched.push(biz);
      continue;
    }

    const tokens = bizNorm
      .split(/[\s&/-]+/)
      .filter((token) => token.length >= 4 && !BUSINESS_STOPWORDS.has(token));
    if (tokens.some((token) => containsWholePhrase(norm, token))) {
      matched.push(biz);
    }
  }

  return matched;
}

function findMatchingCategory(
  snapshot: FlowSnapshot,
  query: string,
  preferredScope: TargetScope,
): CategoryMatch | null {
  const norm = normalizeText(query);
  if (!norm) return null;

  const sortedCategories = [...snapshot.categories].sort((a, b) => b.name.length - a.name.length);
  const candidates: CategoryMatch[] = [];

  for (const category of sortedCategories) {
    const catNorm = normalizeText(category.name);
    let matched = false;

    if (catNorm.length >= 3 && containsWholePhrase(norm, catNorm)) {
      matched = true;
    } else {
      const aliases = CATEGORY_ALIASES[catNorm];
      if (aliases && matchesAnyKeyword(norm, aliases)) {
        matched = true;
      } else {
        // Check significant word parts of custom categories (e.g. "Pet Care" -> "pet care")
        const words = catNorm.split(/[\s&/-]+/).filter((w) => w.length >= 4);
        if (words.length >= 2 && words.every((w) => containsWholePhrase(norm, w))) {
          matched = true;
        }
      }
    }

    if (matched) {
      candidates.push({
        category,
        workspace: category.workspace,
        businessId: category.businessId,
      });
    }
  }

  if (candidates.length === 0) return null;

  // Prefer match inside the resolved scope first
  const exactScopeMatch = candidates.find(
    (c) =>
      c.workspace === preferredScope.workspace &&
      (preferredScope.workspace !== 'business' || c.businessId === preferredScope.businessId),
  );
  if (exactScopeMatch) return exactScopeMatch;

  // Then prefer active workspace/business
  const activeBizId = getActiveBusinessId(snapshot);
  const activeScopeMatch = candidates.find(
    (c) =>
      c.workspace === snapshot.activeWorkspace &&
      (snapshot.activeWorkspace !== 'business' || c.businessId === activeBizId),
  );
  if (activeScopeMatch) return activeScopeMatch;

  return candidates[0];
}

function findMatchingGoal(
  snapshot: FlowSnapshot,
  query: string,
  preferredScope: TargetScope,
): SavingsGoal | null {
  const norm = normalizeText(query);
  if (!norm) return null;

  const matches: SavingsGoal[] = [];
  for (const goal of snapshot.goals) {
    const goalNorm = normalizeText(goal.name);
    if (goalNorm.length >= 3 && norm.includes(goalNorm)) {
      matches.push(goal);
      continue;
    }
    const tokens = goalNorm.split(/[\s&/-]+/).filter((t) => t.length >= 4 && t !== 'fund' && t !== 'trip');
    if (tokens.some((token) => containsWholePhrase(norm, token))) {
      matches.push(goal);
    }
  }

  if (matches.length === 0) return null;
  const scoped = matches.find(
    (g) =>
      g.workspace === preferredScope.workspace &&
      (preferredScope.workspace !== 'business' || g.businessId === preferredScope.businessId),
  );
  return scoped ?? matches[0];
}

function extractHistoryContext(
  snapshot: FlowSnapshot,
  history: FlowChatMessage[],
): HistoryContext {
  const ctx: HistoryContext = {};
  const recent = history.slice(-4).reverse();

  for (const msg of recent) {
    if (!ctx.businessId) {
      const matchedBiz = findMatchingBusinesses(snapshot, msg.text);
      if (matchedBiz.length === 1) {
        ctx.workspace = 'business';
        ctx.businessId = matchedBiz[0].id;
      } else if (msg.actions?.length === 1 && msg.actions[0].switchWorkspace === 'business') {
        ctx.workspace = 'business';
        ctx.businessId = msg.actions[0].switchBusinessId;
      } else if (containsWholePhrase(normalizeText(msg.text), 'personal')) {
        ctx.workspace = 'personal';
      }
    }

    if (!ctx.category) {
      const preferred: TargetScope = {
        workspace: ctx.workspace ?? snapshot.activeWorkspace,
        businessId:
          (ctx.workspace ?? snapshot.activeWorkspace) === 'business'
            ? (ctx.businessId ?? getActiveBusinessId(snapshot))
            : undefined,
        explicit: false,
      };
      const cat = findMatchingCategory(snapshot, msg.text, preferred);
      if (cat) {
        ctx.category = cat;
      }
    }

    if (!ctx.goal) {
      const preferred: TargetScope = {
        workspace: ctx.workspace ?? snapshot.activeWorkspace,
        businessId:
          (ctx.workspace ?? snapshot.activeWorkspace) === 'business'
            ? (ctx.businessId ?? getActiveBusinessId(snapshot))
            : undefined,
        explicit: false,
      };
      const goal = findMatchingGoal(snapshot, msg.text, preferred);
      if (goal) {
        ctx.goal = goal;
      }
    }
  }

  return ctx;
}

function extractNumericAmountMinor(message: string, currency: CurrencyCode): number | null {
  // 1. Explicit currency symbol or currency code adjacent to number (e.g., ₱1,500, $50, PHP 2,500, 1.5k)
  const currencyRegex =
    /(?:₱|\$|€|¥|s\$|\bphp\b|\busd\b|\beur\b|\bjpy\b|\bsgd\b)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(k)?\b/i;
  const currencyMatch = message.match(currencyRegex);
  if (currencyMatch) {
    const rawNum = Number.parseFloat(currencyMatch[1].replace(/,/g, ''));
    if (Number.isFinite(rawNum) && rawNum > 0) {
      const scaled = currencyMatch[2] ? rawNum * 1000 : rawNum;
      return parseMajorToMinor(scaled, currency);
    }
  }

  // 2. Number followed by currency word or 'k' (e.g., 1500 pesos, 2.5k, 500 bucks)
  const suffixRegex =
    /\b([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(k\b|pesos?\b|php\b|dollars?\b|usd\b|bucks\b|euros?\b|yen\b)/i;
  const suffixMatch = message.match(suffixRegex);
  if (suffixMatch) {
    const rawNum = Number.parseFloat(suffixMatch[1].replace(/,/g, ''));
    if (Number.isFinite(rawNum) && rawNum > 0) {
      const scaled = suffixMatch[2].toLowerCase() === 'k' ? rawNum * 1000 : rawNum;
      return parseMajorToMinor(scaled, currency);
    }
  }

  // 3. Bare number (avoiding dates, percentages, day/month spans, "top 3", "phase 2")
  const bareRegex = /\b([0-9][0-9,]*(?:\.[0-9]{1,2})?)\b/g;
  let match: RegExpExecArray | null;
  while ((match = bareRegex.exec(message)) !== null) {
    const token = match[1];
    const startIdx = match.index;
    const endIdx = startIdx + token.length;
    const before = message.slice(Math.max(0, startIdx - 14), startIdx).toLowerCase();
    const after = message.slice(endIdx, Math.min(message.length, endIdx + 16)).toLowerCase();

    if (/^\s*(%|percent|days?|d\b|weeks?|w\b|months?|mo\b|years?|yr\b|entries|logs|items|businesses|shops|wallets|pots|goals)/i.test(after)) {
      continue;
    }
    if (/(?:last|past|next|top|phase|step|day|week|month|year)\s*$/i.test(before)) {
      continue;
    }

    const num = Number.parseFloat(token.replace(/,/g, ''));
    if (!Number.isFinite(num) || num <= 0) continue;
    // Ignore obvious calendar years unless preceded by spend/afford/buy/cost
    if (num >= 2020 && num <= 2035 && !/(?:spend|afford|buy|cost|pay|worth|budget|save)\s*$/i.test(before)) {
      continue;
    }

    return parseMajorToMinor(num, currency);
  }

  return null;
}

function resolvePeriodDays(normQuery: string): 7 | 30 | 90 {
  if (matchesAnyKeyword(normQuery, ['90 days', '90d', 'quarter', '3 months', 'year', 'annual'])) {
    return 90;
  }
  if (matchesAnyKeyword(normQuery, ['30 days', '30d', 'month', 'monthly', 'this month'])) {
    return 30;
  }
  if (matchesAnyKeyword(normQuery, ['7 days', '7d', 'week', 'weekly', 'this week', 'today', 'recent'])) {
    return 7;
  }
  return 30;
}

function getInsightsForPeriod(scope: ScopeAnalytics, periodDays: 7 | 30 | 90): InsightsReport {
  if (periodDays === 7) return scope.insights7d;
  if (periodDays === 90) return scope.insights90d;
  return scope.insights30d;
}

function resolveTargetScope(
  snapshot: FlowSnapshot,
  normQuery: string,
  matchedBusinesses: BusinessProfile[],
  historyCtx: HistoryContext,
): TargetScope {
  if (matchedBusinesses.length === 1) {
    return { workspace: 'business', businessId: matchedBusinesses[0].id, explicit: true };
  }

  if (matchesAnyKeyword(normQuery, ['personal', 'my own', 'household', 'everyday ledger'])) {
    return { workspace: 'personal', explicit: true };
  }

  if (
    matchesAnyKeyword(normQuery, [
      'business',
      'shop',
      'store',
      'kiosk',
      'company',
      'profit',
      'revenue',
      'sales',
      'margin',
      'client',
      'operating',
    ])
  ) {
    return {
      workspace: 'business',
      businessId: historyCtx.businessId ?? getActiveBusinessId(snapshot),
      explicit: true,
    };
  }

  if (
    matchesAnyKeyword(normQuery, ['that', 'it', 'those', 'them', 'there']) &&
    historyCtx.workspace
  ) {
    return {
      workspace: historyCtx.workspace,
      businessId:
        historyCtx.workspace === 'business'
          ? (historyCtx.businessId ?? getActiveBusinessId(snapshot))
          : undefined,
      explicit: false,
    };
  }

  return {
    workspace: snapshot.activeWorkspace,
    businessId:
      snapshot.activeWorkspace === 'business' ? getActiveBusinessId(snapshot) : undefined,
    explicit: false,
  };
}

function buildStarterQuestions(
  snapshot: FlowSnapshot,
  activeScope: ScopeAnalytics,
  currency: CurrencyCode,
): string[] {
  const topCat = activeScope.insights30d.byCategory[0];
  const sampleAmt = formatMoney(
    parseMajorToMinor(sampleAffordabilityMajor(currency, activeScope.safeToSpendTodayMinor), currency),
    currency,
    { compact: true },
  );

  if (activeScope.workspace === 'business') {
    return [
      `How is ${activeScope.label} doing this month?`,
      snapshot.businesses.length >= 2
        ? 'Compare all my businesses'
        : 'Where are my biggest business costs?',
      'Summarize my recent business logs',
      topCat
        ? `Give me tips to trim ${topCat.name}`
        : 'Give me tips to improve my net margin',
    ];
  }

  return [
    'Where did my money go this week?',
    snapshot.businesses.length >= 2
      ? 'Compare my businesses'
      : snapshot.businesses.length === 1
        ? `How is ${snapshot.businesses[0].name} doing?`
        : 'How are my savings goals doing?',
    `Can I spend ${sampleAmt} today?`,
    topCat
      ? `Give me tips to save on ${topCat.name}`
      : 'Build a summary of my recent logs',
  ];
}

export function buildStarterWelcome(
  snapshot: FlowSnapshot,
  seedTopic?: string,
  explicitRefDate?: Date,
): FlowChatMessage {
  const refDate = resolveReferenceDate(snapshot, explicitRefDate);
  const currency = snapshot.preferences.currency;
  const activeScope = summarizeScope(
    snapshot,
    snapshot.activeWorkspace,
    refDate,
    snapshot.activeWorkspace === 'business' ? getActiveBusinessId(snapshot) : undefined,
  );
  const timestamp = refDate.toISOString();
  const topCat = activeScope.insights30d.byCategory[0] ?? activeScope.insights7d.byCategory[0];
  const trimmedSeed = seedTopic?.trim() ?? '';

  if (trimmedSeed.length > 0) {
    const matchedBusinesses = findMatchingBusinesses(snapshot, trimmedSeed);
    const seedScope: TargetScope =
      matchedBusinesses.length === 1
        ? { workspace: 'business', businessId: matchedBusinesses[0].id, explicit: true }
        : {
            workspace: activeScope.workspace,
            businessId: activeScope.businessId,
            explicit: false,
          };
    const scopeData =
      seedScope.workspace === activeScope.workspace &&
      seedScope.businessId === activeScope.businessId
        ? activeScope
        : summarizeScope(snapshot, seedScope.workspace, refDate, seedScope.businessId);
    const matchedCat = findMatchingCategory(snapshot, trimmedSeed, seedScope);

    const insights = scopeData.insights30d.totalExpenseMinor > 0
      ? scopeData.insights30d
      : scopeData.insights7d;
    const focusCat = matchedCat
      ? insights.byCategory.find((row) => row.categoryId === matchedCat.category.id) ??
        insights.byCategory[0]
      : insights.byCategory[0];

    const breakdown: ChatBreakdownRow[] = insights.byCategory.slice(0, 4).map((row) => ({
      label: row.name,
      value: formatMoney(row.totalMinor, currency),
      percent: row.percentage,
    }));

    const focusSpend = focusCat?.totalMinor ?? insights.totalExpenseMinor;
    const trimMonthly = Math.round(focusSpend * 0.2);
    const openGoal = scopeData.goals.find((g) => g.progress.remainingMinor > 0);
    const monthsHint =
      openGoal && trimMonthly > 0
        ? ` Redirecting that into ${openGoal.goal.name} would finish the remaining ${formatMoney(openGoal.progress.remainingMinor, currency)} in about ${Math.max(1, Math.ceil(openGoal.progress.remainingMinor / trimMonthly))} months.`
        : '';

    const text = focusCat
      ? `Looking closely at "${trimmedSeed}". In ${scopeData.label}, ${focusCat.name} totals ${formatMoney(focusCat.totalMinor, currency)} (${focusCat.percentage}% of recent spending across ${focusCat.count} ${focusCat.count === 1 ? 'entry' : 'entries'}). For example, trimming 20% there would free about ${formatMoney(trimMonthly, currency)} a month.${monthsHint}`
      : `Looking closely at "${trimmedSeed}" in ${scopeData.label}. Your balance sits at ${formatMoney(scopeData.totalBalanceMinor, currency)}, with ${formatMoney(insights.totalExpenseMinor, currency)} in outflows and ${formatMoney(insights.totalIncomeMinor, currency)} in inflows recently.`;

    const metrics: ChatMetricPill[] = [
      {
        label: focusCat ? focusCat.name : 'Recent spend',
        value: formatMoney(focusCat ? focusCat.totalMinor : insights.totalExpenseMinor, currency),
        tone: 'neutral',
      },
      {
        label: 'Share',
        value: focusCat ? `${focusCat.percentage}%` : `${insights.calmDays} calm days`,
        tone: focusCat && focusCat.percentage >= 40 ? 'warning' : 'neutral',
      },
      {
        label: '20% trim idea',
        value: formatMoney(trimMonthly, currency),
        tone: trimMonthly > 0 ? 'positive' : 'neutral',
      },
    ];

    const switchProps = buildSwitchProps(snapshot, scopeData.workspace, scopeData.businessId);
    const actions: ChatActionLink[] = [
      ...(focusCat
        ? [
            {
              label: `View ${focusCat.name} logs`,
              route: `/activity?category=${encodeURIComponent(focusCat.categoryId)}`,
              ...switchProps,
            },
          ]
        : []),
      {
        label: 'Open statistics',
        route: '/insights',
        ...switchProps,
      },
    ];

    const followUps: string[] = [
      focusCat
        ? `Give me tips to save on ${focusCat.name}`
        : 'Give me practical tips to save more',
      'Summarize my recent logs',
      snapshot.businesses.length >= 2
        ? 'Compare my businesses'
        : 'How are my budget guards?',
      'How are my savings goals doing?',
    ];

    return createFlowMessage(
      {
        text,
        reaction: 'analyst',
        metrics,
        breakdown: breakdown.length > 0 ? breakdown : undefined,
        tips: [
          focusCat
            ? `Review your top ${focusCat.name} entries and pick one recurring habit to trim by 15% to 20%.`
            : 'Keep logging each flow in three seconds so trends stay sharp.',
          scopeData.topMerchant
            ? `Your top merchant recently is ${scopeData.topMerchant.merchant} at ${formatMoney(scopeData.topMerchant.totalMinor, currency)}.`
            : 'Protect calm no-spend days to smooth out weekly outflows.',
        ],
        actions,
        followUps,
      },
      timestamp,
    );
  }

  const businessClause =
    snapshot.businesses.length >= 2
      ? ` I can also look across all ${snapshot.businesses.length} of your businesses (${snapshot.businesses.map((b) => b.name).join(' and ')}) anytime.`
      : snapshot.businesses.length === 1 && activeScope.workspace === 'personal'
        ? ` I can also check ${snapshot.businesses[0].name} whenever you want.`
        : '';

  const insightClause = topCat
    ? `${topCat.name} leads recent outflows at ${topCat.percentage}% (${formatMoney(topCat.totalMinor, currency)}).`
    : activeScope.monthly.incomeMinor > 0
      ? `You have ${formatMoney(activeScope.monthly.incomeMinor, currency)} in inflows logged this month.`
      : 'Your ledger is clean and ready for your first logged entries.';

  const text = `Hi, I am Flow. Right now ${activeScope.label} holds ${formatMoney(activeScope.totalBalanceMinor, currency)}. ${insightClause}${businessClause} Ask me about spending stats, whether a purchase fits today's pace, savings examples, or how your shops compare.`;

  const metrics: ChatMetricPill[] = [
    {
      label: activeScope.workspace === 'business' ? activeScope.label : 'Personal balance',
      value: formatMoney(activeScope.totalBalanceMinor, currency),
      tone: activeScope.totalBalanceMinor >= 0 ? 'neutral' : 'warning',
    },
    activeScope.workspace === 'business'
      ? {
          label: 'Monthly net',
          value: formatMoney(activeScope.monthly.netMinor, currency, {
            showPlus: activeScope.monthly.netMinor > 0,
          }),
          tone: activeScope.monthly.netMinor >= 0 ? 'positive' : 'negative',
        }
      : {
          label: 'Safe today',
          value: formatMoney(activeScope.safeToSpendTodayMinor, currency),
          tone: activeScope.safeToSpendTodayMinor > 0 ? 'positive' : 'warning',
        },
    {
      label: topCat ? `Top · ${topCat.name}` : 'Calm days',
      value: topCat ? `${topCat.percentage}%` : `${activeScope.insights7d.calmDays} of 7d`,
      tone: 'neutral',
    },
  ];

  return createFlowMessage(
    {
      text,
      reaction: 'curious',
      metrics,
      followUps: buildStarterQuestions(snapshot, activeScope, currency),
    },
    timestamp,
  );
}

function handleAffordability(
  snapshot: FlowSnapshot,
  scope: ScopeAnalytics,
  amountMinor: number | null,
  matchedCategory: CategoryMatch | null,
  refDate: Date,
): FlowChatMessage {
  const currency = snapshot.preferences.currency;
  const timestamp = refDate.toISOString();
  const switchProps = buildSwitchProps(snapshot, scope.workspace, scope.businessId);
  const daysLeft = getDaysLeftInMonth(refDate);

  if (amountMinor === null || amountMinor <= 0) {
    const sample = formatMoney(
      parseMajorToMinor(sampleAffordabilityMajor(currency, scope.safeToSpendTodayMinor), currency),
      currency,
      { compact: true },
    );
    return createFlowMessage(
      {
        text: `In ${scope.label}, your safe-to-spend pace today is ${formatMoney(scope.safeToSpendTodayMinor, currency)} across ${daysLeft} remaining days this month, with ${formatMoney(scope.liquidBalanceMinor, currency)} in liquid wallets. Tell me a specific amount like "${sample}" and I will check how it affects your guards and wallets.`,
        reaction: 'thinking',
        metrics: [
          {
            label: 'Safe today',
            value: formatMoney(scope.safeToSpendTodayMinor, currency),
            tone: 'positive',
          },
          {
            label: 'Liquid wallets',
            value: formatMoney(scope.liquidBalanceMinor, currency),
            tone: 'neutral',
          },
          {
            label: 'Days left',
            value: `${daysLeft}d`,
            tone: 'neutral',
          },
        ],
        actions: [
          { label: 'View flow guards', route: '/budgets', ...switchProps },
          { label: 'Open wallets', route: '/wallets', ...switchProps },
        ],
        followUps: [
          `Can I spend ${sample} today?`,
          'How are my budget guards?',
          'Where did my money go this week?',
        ],
      },
      timestamp,
    );
  }

  const catInScope =
    matchedCategory &&
    matchedCategory.workspace === scope.workspace &&
    (scope.workspace !== 'business' || matchedCategory.businessId === scope.businessId)
      ? matchedCategory.category
      : null;

  const matchingGuard = catInScope
    ? scope.guards.find((g) => g.guard.categoryId === catInScope.id) ?? null
    : null;
  const tightestGuard = scope.guards[0] ?? null;

  const bestLiquidWallet = [...scope.wallets]
    .filter((w) => w.wallet.type !== 'savings-vault')
    .sort((a, b) => b.balanceMinor - a.balanceMinor)[0];

  const exceedsLiquid = amountMinor > scope.liquidBalanceMinor;
  const guardAfterSpent = matchingGuard ? matchingGuard.progress.spentMinor + amountMinor : null;
  const guardAfterPct =
    matchingGuard && matchingGuard.guard.limitMinor > 0 && guardAfterSpent !== null
      ? Math.round((guardAfterSpent / matchingGuard.guard.limitMinor) * 100)
      : null;
  const guardWillOverflow =
    matchingGuard !== null && guardAfterSpent !== null && guardAfterSpent > matchingGuard.guard.limitMinor;
  const guardWillNearBrim =
    matchingGuard !== null && guardAfterPct !== null && guardAfterPct >= 90;

  const dailyRatio =
    scope.safeToSpendTodayMinor > 0 ? amountMinor / scope.safeToSpendTodayMinor : 99;
  const comfortableToday = !exceedsLiquid && !guardWillOverflow && amountMinor <= scope.safeToSpendTodayMinor;
  const tightSpend = exceedsLiquid || guardWillOverflow || guardWillNearBrim || dailyRatio > 1.5;

  const reaction: FlowReaction = comfortableToday
    ? 'happy'
    : tightSpend
      ? 'careful'
      : 'coach';

  const amountStr = formatMoney(amountMinor, currency);
  const safeStr = formatMoney(scope.safeToSpendTodayMinor, currency);
  const liquidStr = formatMoney(scope.liquidBalanceMinor, currency);
  const catLabel = catInScope ? ` on ${catInScope.name}` : '';

  let text: string;
  const tips: string[] = [];

  if (exceedsLiquid) {
    const shortfall = formatMoney(amountMinor - Math.max(0, scope.liquidBalanceMinor), currency);
    text = `Spending ${amountStr}${catLabel} would exceed your ${scope.label} liquid wallets (${liquidStr}) by ${shortfall}. Waiting for your next inflow or splitting the purchase keeps your accounts comfortable.`;
    tips.push(`Wait until your liquid balance clears ${amountStr}, or scale the purchase down to fit ${liquidStr}.`);
    tips.push('Check if an upcoming bill or fixed cost needs that cash first.');
  } else if (comfortableToday) {
    const remainingToday = formatMoney(scope.safeToSpendTodayMinor - amountMinor, currency);
    const guardNote =
      matchingGuard && guardAfterPct !== null
        ? ` Your ${matchingGuard.categoryName} guard would move from ${matchingGuard.progress.percentage}% to ${guardAfterPct}%.`
        : '';
    text = `Yes, ${amountStr}${catLabel} fits comfortably inside today's ${safeStr} safe-to-spend pace in ${scope.label}, leaving ${remainingToday} of daily room and ${formatMoney(scope.liquidBalanceMinor - amountMinor, currency)} liquid.${guardNote}`;
    if (bestLiquidWallet) {
      tips.push(
        `${bestLiquidWallet.wallet.name} holds ${formatMoney(bestLiquidWallet.balanceMinor, currency)} and handles this smoothly.`,
      );
    }
    tips.push(`Log it in three seconds after buying so your ${scope.label} pace stays exact.`);
  } else if (guardWillOverflow && matchingGuard && guardAfterSpent !== null) {
    const overBy = formatMoney(guardAfterSpent - matchingGuard.guard.limitMinor, currency);
    const daysUsed = Math.max(1, Math.round(dailyRatio));
    text = `You have ${liquidStr} liquid in ${scope.label}, so ${amountStr}${catLabel} is covered, though it is tight. It would push your ${matchingGuard.categoryName} guard to ${guardAfterPct}% (${overBy} over its ${formatMoney(matchingGuard.guard.limitMinor, currency)} limit) and use about ${daysUsed} days of your ${safeStr} daily pace.`;
    const smallerOption = Math.max(0, matchingGuard.progress.remainingMinor);
    if (smallerOption > 0) {
      tips.push(
        `Keeping this purchase at or below ${formatMoney(smallerOption, currency)} keeps your ${matchingGuard.categoryName} guard inside its brim.`,
      );
    }
    tips.push(
      `If you go ahead, balancing with ${Math.min(daysLeft - 1, Math.max(1, daysUsed - 1))} calm no-spend days keeps the month smooth.`,
    );
    if (bestLiquidWallet) {
      tips.push(
        `Use ${bestLiquidWallet.wallet.name} (${formatMoney(bestLiquidWallet.balanceMinor, currency)}) rather than credit so balances stay clear.`,
      );
    }
  } else {
    const daysUsed = Math.max(1, Math.round(dailyRatio * 10) / 10);
    const remainingDays = Math.max(1, daysLeft - 1);
    const adjustedDaily = Math.max(
      0,
      Math.floor(Math.max(0, scope.liquidBalanceMinor - amountMinor) / remainingDays),
    );
    const guardClause =
      matchingGuard && guardAfterPct !== null
        ? ` It also lifts ${matchingGuard.categoryName} to ${guardAfterPct}% of its monthly guard.`
        : tightestGuard && tightestGuard.progress.percentage >= 70
          ? ` Keep an eye on ${tightestGuard.categoryName}, which is already at ${tightestGuard.progress.percentage}%.`
          : '';
    text = `Your liquid wallets (${liquidStr}) can cover ${amountStr}${catLabel}, though it runs above today's ${safeStr} safe pace (roughly ${daysUsed} days of daily room).${guardClause} After this spend, spacing the rest of the month keeps things steady.`;
    tips.push(
      `Pair a larger spend like ${amountStr} with 1 to 2 calm no-spend days to reset your monthly rhythm.`,
    );
    if (bestLiquidWallet) {
      tips.push(
        `${bestLiquidWallet.wallet.name} (${formatMoney(bestLiquidWallet.balanceMinor, currency)}) has the widest cushion right now.`,
      );
    }
    if (adjustedDaily > 0) {
      tips.push(
        `You would still keep ${formatMoney(scope.liquidBalanceMinor - amountMinor, currency)} liquid across ${remainingDays} remaining days.`,
      );
    }
  }

  const metrics: ChatMetricPill[] = [
    {
      label: 'Spend check',
      value: amountStr,
      tone: comfortableToday ? 'positive' : tightSpend ? 'warning' : 'neutral',
    },
    {
      label: 'Safe today',
      value: safeStr,
      tone: comfortableToday ? 'positive' : 'warning',
    },
    {
      label: 'Liquid wallets',
      value: liquidStr,
      tone: exceedsLiquid ? 'negative' : 'neutral',
    },
    ...(matchingGuard && guardAfterPct !== null
      ? [
          {
            label: `${matchingGuard.categoryName} guard`,
            value: `${guardAfterPct}% after`,
            tone: (guardWillOverflow ? 'negative' : guardWillNearBrim ? 'warning' : 'neutral') as ChatMetricPill['tone'],
          },
        ]
      : []),
  ];

  return createFlowMessage(
    {
      text,
      reaction,
      metrics,
      tips,
      actions: [
        { label: 'Log this spend', route: '/add', ...switchProps },
        { label: 'Check flow guards', route: '/budgets', ...switchProps },
      ],
      followUps: [
        catInScope ? `Give me tips to save on ${catInScope.name}` : 'Give me tips to save more',
        'What are my wallet balances?',
        'How are my budget guards?',
      ],
    },
    timestamp,
  );
}

function handleSummaryOnDemand(
  snapshot: FlowSnapshot,
  scope: ScopeAnalytics,
  matchedCategory: CategoryMatch | null,
  refDate: Date,
): FlowChatMessage {
  const currency = snapshot.preferences.currency;
  const timestamp = refDate.toISOString();
  const switchProps = buildSwitchProps(snapshot, scope.workspace, scope.businessId);

  const catFilter =
    matchedCategory &&
    matchedCategory.workspace === scope.workspace &&
    (scope.workspace !== 'business' || matchedCategory.businessId === scope.businessId)
      ? matchedCategory.category
      : null;

  let candidateTxs = catFilter
    ? scope.transactions.filter((tx) => tx.categoryId === catFilter.id)
    : scope.transactions.filter((tx) => tx.type === 'expense');

  if (candidateTxs.length === 0) {
    candidateTxs = scope.transactions;
  }

  const selectedTxs = candidateTxs.slice(0, 8);

  if (selectedTxs.length === 0) {
    return createFlowMessage(
      {
        text: `There are no logged transactions in ${scope.label} yet to summarize. Once you add a few entries, I can build an instant breakdown and shareable receipt card for them.`,
        reaction: 'curious',
        actions: [{ label: 'Log first entry', route: '/add', ...switchProps }],
        followUps: [
          'What are my wallet balances?',
          'How are my savings goals doing?',
          'Give me tips to set up budgets',
        ],
      },
      timestamp,
    );
  }

  const scopedSnapshot: FlowSnapshot = {
    ...snapshot,
    activeWorkspace: scope.workspace,
    activeBusinessId: scope.businessId ?? snapshot.activeBusinessId,
  };

  const title = catFilter
    ? `${catFilter.name} summary`
    : scope.workspace === 'business'
      ? `${scope.label} expense recap`
      : 'Recent personal spending recap';

  const summary = buildCustomSummary(
    scopedSnapshot,
    selectedTxs.map((tx) => tx.id),
    title,
    scope.businessId,
  );

  const breakdown: ChatBreakdownRow[] = summary.byCategory.slice(0, 5).map((row) => ({
    label: row.name,
    value: formatMoney(row.totalMinor, currency),
    percent: row.percentage,
  }));

  const primaryTotal =
    summary.totalExpenseMinor > 0
      ? summary.totalExpenseMinor
      : summary.totalIncomeMinor > 0
        ? summary.totalIncomeMinor
        : summary.totalTransferMinor;

  const metrics: ChatMetricPill[] = [
    {
      label: summary.totalExpenseMinor > 0 ? 'Total outflow' : 'Total flow',
      value: formatMoney(primaryTotal, currency),
      tone: 'neutral',
    },
    {
      label: 'Entries',
      value: `${summary.count}`,
      tone: 'neutral',
    },
    {
      label: 'Span',
      value: summary.dateSpanLabel,
      tone: 'neutral',
    },
    ...(summary.byCategory[0]
      ? [
          {
            label: `Top · ${summary.byCategory[0].name}`,
            value: `${summary.byCategory[0].percentage}%`,
            tone: 'neutral' as const,
          },
        ]
      : []),
  ];

  const idsParam = encodeURIComponent(summary.transactionIds.join(','));
  const summaryRoute = `/summary?ids=${idsParam}`;

  return createFlowMessage(
    {
      text: `Built a live ${title.toLowerCase()} for ${scope.label}: ${summary.narrative}`,
      reaction: 'analyst',
      metrics,
      breakdown,
      tips: [
        'Tap Open summary card below to customize the title, toggle privacy blur, or export as PNG or CSV.',
        'You can also hand-pick any exact rows from Activity using Select mode.',
      ],
      actions: [
        { label: 'Open summary card', route: summaryRoute, ...switchProps },
        { label: 'Pick logs in Activity', route: '/activity?select=1', ...switchProps },
      ],
      followUps: [
        summary.byCategory[0]
          ? `Give me tips to trim ${summary.byCategory[0].name}`
          : 'Give me tips to save more',
        snapshot.businesses.length >= 2 ? 'Compare my businesses' : 'Where did my money go this week?',
        'How are my budget guards?',
      ],
    },
    timestamp,
  );
}

function handleBusinessComparison(snapshot: FlowSnapshot, refDate: Date): FlowChatMessage {
  const currency = snapshot.preferences.currency;
  const timestamp = refDate.toISOString();

  if (snapshot.businesses.length === 0) {
    return createFlowMessage(
      {
        text: 'You have not set up any businesses yet. You can add a separate business ledger anytime in Settings and keep its wallets and reports isolated from personal funds.',
        reaction: 'curious',
        actions: [{ label: 'Open settings', route: '/settings' }],
        followUps: [
          'Where did my money go this week?',
          'What are my wallet balances?',
          'How are my savings goals doing?',
        ],
      },
      timestamp,
    );
  }

  if (snapshot.businesses.length === 1) {
    const onlyBiz = summarizeScope(snapshot, 'business', refDate, snapshot.businesses[0].id);
    return handleSingleBusiness(snapshot, onlyBiz, refDate);
  }

  const businessScopes = snapshot.businesses.map((biz) =>
    summarizeScope(snapshot, 'business', refDate, biz.id),
  );
  const sortedByNet = [...businessScopes].sort(
    (a, b) => b.monthly.netMinor - a.monthly.netMinor,
  );
  const leader = sortedByNet[0];
  const trailer = sortedByNet[sortedByNet.length - 1];

  const combinedBalanceMinor = businessScopes.reduce((sum, s) => sum + s.totalBalanceMinor, 0);
  const combinedIncomeMinor = businessScopes.reduce((sum, s) => sum + s.monthly.incomeMinor, 0);
  const combinedExpenseMinor = businessScopes.reduce((sum, s) => sum + s.monthly.expenseMinor, 0);

  const parts = businessScopes.map((biz) => {
    const topCost = biz.insights30d.byCategory[0];
    const marginStr = biz.netMarginPct !== null ? ` (${biz.netMarginPct}% margin)` : '';
    const costStr = topCost
      ? `, led by ${topCost.name} at ${formatMoney(topCost.totalMinor, currency)}`
      : '';
    return `${biz.label} holds ${formatMoney(biz.totalBalanceMinor, currency)} with ${formatMoney(biz.monthly.incomeMinor, currency)} in inflows, ${formatMoney(biz.monthly.expenseMinor, currency)} in outflows, and ${formatMoney(biz.monthly.netMinor, currency, { showPlus: biz.monthly.netMinor > 0 })} net${marginStr}${costStr}`;
  });

  const comparisonNote =
    leader.businessId !== trailer.businessId
      ? `${leader.label} currently leads on monthly net flow, while ${trailer.label} is running tighter this cycle.`
      : '';

  const text = `Here is a side-by-side look across your ${businessScopes.length} businesses (combined balance ${formatMoney(combinedBalanceMinor, currency)}): ${parts.join('. ')}. ${comparisonNote}`;

  const balancePcts = allocateLargestRemainderPercentages(
    businessScopes.map((biz) => Math.max(0, biz.totalBalanceMinor)),
  );

  const breakdown: ChatBreakdownRow[] = businessScopes.map((biz, index) => ({
    label: biz.label,
    value: `${formatMoney(biz.totalBalanceMinor, currency)} · Net ${formatCompactMoney(biz.monthly.netMinor, currency)}`,
    percent: balancePcts[index] ?? 0,
  }));

  const metrics: ChatMetricPill[] = [
    ...businessScopes.slice(0, 3).map((biz) => ({
      label: biz.label,
      value: formatMoney(biz.totalBalanceMinor, currency),
      tone: (biz.monthly.netMinor >= 0 ? 'positive' : 'warning') as ChatMetricPill['tone'],
    })),
    {
      label: 'All business net',
      value: formatMoney(combinedIncomeMinor - combinedExpenseMinor, currency, {
        showPlus: combinedIncomeMinor - combinedExpenseMinor > 0,
      }),
      tone: combinedIncomeMinor >= combinedExpenseMinor ? 'positive' : 'negative',
    },
  ];

  const tips: string[] = [];
  if (trailer.monthly.netMinor < 0) {
    const trailerTopCost = trailer.insights30d.byCategory[0];
    const salesNeeded = Math.abs(trailer.monthly.netMinor);
    tips.push(
      `${trailer.label} needs ${formatMoney(salesNeeded, currency)} in additional inflows this month to break even${trailerTopCost ? ` after ${trailerTopCost.name} (${formatMoney(trailerTopCost.totalMinor, currency)})` : ''}.`,
    );
  }
  if (leader.monthly.netMinor > 0) {
    const reserveSlice = Math.round(leader.monthly.netMinor * 0.15);
    tips.push(
      `Consider moving 15% of ${leader.label}'s monthly surplus (${formatMoney(reserveSlice, currency)}) into its reserve or tax buffer.`,
    );
  }
  tips.push('Keep each business ledger isolated so margins, guards, and client summaries stay clean.');

  const actions: ChatActionLink[] = businessScopes.slice(0, 4).map((biz) => ({
    label: `Open ${biz.label}`,
    route: '/',
    switchWorkspace: 'business',
    switchBusinessId: biz.businessId,
  }));

  const allPositive = businessScopes.every((biz) => biz.monthly.netMinor >= 0);

  return createFlowMessage(
    {
      text,
      reaction: allPositive ? 'happy' : 'analyst',
      metrics,
      breakdown,
      tips,
      actions,
      followUps: [
        `How is ${businessScopes[0].label} doing?`,
        `How is ${businessScopes[1].label} doing?`,
        `Give me tips for ${trailer.label}`,
      ],
    },
    timestamp,
  );
}

function handleSingleBusiness(
  snapshot: FlowSnapshot,
  biz: ScopeAnalytics,
  refDate: Date,
): FlowChatMessage {
  const currency = snapshot.preferences.currency;
  const timestamp = refDate.toISOString();
  const topCost = biz.insights30d.byCategory[0];
  const marginText =
    biz.netMarginPct !== null ? ` (${biz.netMarginPct}% net margin)` : '';
  const costClause = topCost
    ? ` Top cost is ${topCost.name} at ${formatMoney(topCost.totalMinor, currency)} (${topCost.percentage}%).`
    : '';
  const guardWatch = biz.guards[0];
  const guardClause = guardWatch
    ? ` ${guardWatch.categoryName} guard sits at ${guardWatch.progress.percentage}% (${getTideStatusLabel(guardWatch.progress.status).toLowerCase()}).`
    : '';

  const text = `${biz.label} holds ${formatMoney(biz.totalBalanceMinor, currency)} across ${biz.wallets.length} ${biz.wallets.length === 1 ? 'wallet' : 'wallets'}. This month shows ${formatMoney(biz.monthly.incomeMinor, currency)} in inflows and ${formatMoney(biz.monthly.expenseMinor, currency)} in outflows for a net of ${formatMoney(biz.monthly.netMinor, currency, { showPlus: biz.monthly.netMinor > 0 })}${marginText}.${costClause}${guardClause}`;

  const metrics: ChatMetricPill[] = [
    {
      label: 'Balance',
      value: formatMoney(biz.totalBalanceMinor, currency),
      tone: 'neutral',
    },
    {
      label: 'Inflows',
      value: formatMoney(biz.monthly.incomeMinor, currency, { showPlus: biz.monthly.incomeMinor > 0 }),
      tone: biz.monthly.incomeMinor > 0 ? 'positive' : 'neutral',
    },
    {
      label: 'Outflows',
      value: formatMoney(biz.monthly.expenseMinor, currency),
      tone: 'neutral',
    },
    {
      label: 'Monthly net',
      value: formatMoney(biz.monthly.netMinor, currency, { showPlus: biz.monthly.netMinor > 0 }),
      tone: biz.monthly.netMinor >= 0 ? 'positive' : 'negative',
    },
  ];

  const breakdown: ChatBreakdownRow[] = biz.insights30d.byCategory.slice(0, 5).map((row) => ({
    label: row.name,
    value: formatMoney(row.totalMinor, currency),
    percent: row.percentage,
  }));

  const tips: string[] = [];
  if (topCost) {
    const trim15 = Math.round(topCost.totalMinor * 0.15);
    tips.push(
      `Trimming ${topCost.name} by 15% saves about ${formatMoney(trim15, currency)} per cycle and directly lifts ${biz.label}'s net margin.`,
    );
  }
  if (biz.monthly.netMinor < 0) {
    tips.push(
      `${biz.label} is currently ${formatMoney(Math.abs(biz.monthly.netMinor), currency)} below monthly inflows. Logging daily sales consistently will show how quickly fixed rent or supply runs pay back.`,
    );
  } else if (biz.goals[0] && biz.goals[0].progress.remainingMinor > 0) {
    const reserveBoost = Math.round(biz.monthly.netMinor * 0.15);
    tips.push(
      `Setting aside ${formatMoney(reserveBoost, currency)} (15% of monthly net) toward ${biz.goals[0].goal.name} builds steady operating resilience.`,
    );
  }
  if (biz.topMerchant) {
    tips.push(
      `Largest supplier recently is ${biz.topMerchant.merchant} at ${formatMoney(biz.topMerchant.totalMinor, currency)}.`,
    );
  }

  const hasHotGuard = biz.guards.some(
    (g) => g.progress.status === 'near-brim' || g.progress.status === 'over-brim',
  );
  const reaction: FlowReaction =
    biz.monthly.netMinor < 0 || hasHotGuard
      ? 'careful'
      : biz.netMarginPct !== null && biz.netMarginPct >= 50
        ? 'excited'
        : biz.monthly.netMinor > 0
          ? 'happy'
          : 'analyst';

  const switchProps: Pick<ChatActionLink, 'switchWorkspace' | 'switchBusinessId'> = {
    switchWorkspace: 'business',
    switchBusinessId: biz.businessId,
  };

  const otherBiz = snapshot.businesses.find((b) => b.id !== biz.businessId);

  return createFlowMessage(
    {
      text,
      reaction,
      metrics,
      breakdown: breakdown.length > 0 ? breakdown : undefined,
      tips,
      actions: [
        { label: `Open ${biz.label}`, route: '/', ...switchProps },
        { label: `${biz.label} stats`, route: '/insights', ...switchProps },
      ],
      followUps: [
        otherBiz ? 'Compare all my businesses' : 'Summarize my recent business logs',
        `Summarize ${biz.label} logs`,
        topCost ? `Give me tips on ${topCost.name}` : `Give me tips for ${biz.label}`,
      ],
    },
    timestamp,
  );
}

function handleTipsAndSavingsExamples(
  snapshot: FlowSnapshot,
  scope: ScopeAnalytics,
  matchedCategory: CategoryMatch | null,
  historyCtx: HistoryContext,
  normQuery: string,
  refDate: Date,
): FlowChatMessage {
  const currency = snapshot.preferences.currency;
  const timestamp = refDate.toISOString();
  const switchProps = buildSwitchProps(snapshot, scope.workspace, scope.businessId);

  const effectiveCatMatch = matchedCategory ?? historyCtx.category ?? null;
  const targetCatRow =
    effectiveCatMatch &&
    effectiveCatMatch.workspace === scope.workspace &&
    (scope.workspace !== 'business' || effectiveCatMatch.businessId === scope.businessId)
      ? scope.insights30d.byCategory.find(
          (row) => row.categoryId === effectiveCatMatch.category.id,
        ) ?? null
      : null;

  const primaryCat = targetCatRow ?? scope.insights30d.byCategory[0] ?? null;
  const secondaryCat =
    scope.insights30d.byCategory.find((row) => row.categoryId !== primaryCat?.categoryId) ?? null;

  const openGoals = scope.goals
    .filter((g) => g.progress.remainingMinor > 0)
    .sort((a, b) => a.progress.remainingMinor - b.progress.remainingMinor);
  const targetGoal =
    (historyCtx.goal
      ? scope.goals.find((g) => g.goal.id === historyCtx.goal?.id && g.progress.remainingMinor > 0)
      : null) ??
    openGoals[0] ??
    null;

  if (!primaryCat) {
    return createFlowMessage(
      {
        text: `${scope.label} has no recent expense categories logged yet, so there is nothing heavy to trim right now. A clean starting rule is setting a Flow Guard on your top 2 everyday categories and routing 15% of every inflow straight into a savings pot.`,
        reaction: 'coach',
        tips: [
          'Log expenses as they happen so your real top category surfaces within a week.',
          'Add one monthly Flow Guard to create a calm daily safe-to-spend target.',
          'Create a Savings Pot for your next milestone so extra cash has a clear home.',
        ],
        actions: [
          { label: 'Set a flow guard', route: '/budgets', ...switchProps },
          { label: 'Open savings pots', route: '/goals', ...switchProps },
        ],
        followUps: [
          'What are my wallet balances?',
          'How are my savings goals doing?',
          snapshot.businesses.length >= 2 ? 'Compare my businesses' : 'Where did my money go?',
        ],
      },
      timestamp,
    );
  }

  const trimPct = 20;
  const monthlySaveMinor = Math.max(100, Math.round(primaryCat.totalMinor * (trimPct / 100)));
  const yearlySaveMinor = monthlySaveMinor * 12;

  const catTxs = scope.transactions.filter(
    (tx) => tx.type === 'expense' && tx.categoryId === primaryCat.categoryId,
  );
  const topCatMerchant = computeTopMerchant(catTxs);
  const matchingGuard = scope.guards.find((g) => g.guard.categoryId === primaryCat.categoryId);

  let goalSentence = '';
  let monthsToGoal: number | null = null;
  if (targetGoal) {
    monthsToGoal = Math.max(1, Math.ceil(targetGoal.progress.remainingMinor / monthlySaveMinor));
    goalSentence = ` Redirecting that ${formatMoney(monthlySaveMinor, currency)} into ${targetGoal.goal.name} (${formatMoney(targetGoal.progress.remainingMinor, currency)} left) closes the remaining gap in about ${monthsToGoal} ${monthsToGoal === 1 ? 'month' : 'months'}.`;
  } else if (scope.goals.length > 0) {
    goalSentence = ` With your current pots already funded, that extra ${formatMoney(yearlySaveMinor, currency)} a year can launch a brand-new savings goal.`;
  } else {
    goalSentence = ` Over 12 months, that single habit builds ${formatMoney(yearlySaveMinor, currency)} in extra cushion.`;
  }

  const merchantExample = topCatMerchant
    ? ` For instance, your largest ${primaryCat.name} entry is ${topCatMerchant.merchant} (${formatMoney(topCatMerchant.totalMinor, currency)}).`
    : '';

  const text = `In ${scope.label}, ${primaryCat.name} is your best lever right now at ${formatMoney(primaryCat.totalMinor, currency)} (${primaryCat.percentage}% of recent spending). Concrete example: trimming ${primaryCat.name} by ${trimPct}% frees ${formatMoney(monthlySaveMinor, currency)} a month (${formatMoney(yearlySaveMinor, currency)} a year).${goalSentence}${merchantExample}`;

  const metrics: ChatMetricPill[] = [
    {
      label: `${primaryCat.name} spend`,
      value: formatMoney(primaryCat.totalMinor, currency),
      tone: 'neutral',
    },
    {
      label: `${trimPct}% trim / mo`,
      value: formatMoney(monthlySaveMinor, currency, { showPlus: true }),
      tone: 'positive',
    },
    {
      label: '12-month impact',
      value: formatMoney(yearlySaveMinor, currency, { showPlus: true }),
      tone: 'positive',
    },
    ...(targetGoal && monthsToGoal !== null
      ? [
          {
            label: targetGoal.goal.name,
            value: `~${monthsToGoal} mo`,
            tone: 'positive' as const,
          },
        ]
      : []),
  ];

  const tips: string[] = [];
  if (matchingGuard) {
    const suggestedLimit = Math.max(
      primaryCat.totalMinor,
      Math.round(matchingGuard.guard.limitMinor * 0.9),
    );
    tips.push(
      `Your ${primaryCat.name} guard is at ${matchingGuard.progress.percentage}% (${formatMoney(matchingGuard.progress.spentMinor, currency)} of ${formatMoney(matchingGuard.guard.limitMinor, currency)}). Try tightening next month's cap toward ${formatMoney(suggestedLimit, currency)} once you feel ready.`,
    );
  } else {
    const suggestedCap = Math.max(100, Math.round(primaryCat.totalMinor * 0.85));
    tips.push(
      `Add a ${primaryCat.name} Flow Guard around ${formatMoney(suggestedCap, currency)} so Flow tracks your daily safe pace automatically.`,
    );
  }

  if (secondaryCat) {
    const comboSave = monthlySaveMinor + Math.round(secondaryCat.totalMinor * 0.15);
    tips.push(
      `Pairing a 20% trim on ${primaryCat.name} with 15% on ${secondaryCat.name} unlocks ${formatMoney(comboSave, currency)} a month with minimal lifestyle change.`,
    );
  } else {
    tips.push(
      `Aim for 2 calm no-spend days per week (you logged ${scope.insights7d.calmDays} in the last 7 days) to let surplus build naturally.`,
    );
  }

  const creditWallet = scope.wallets.find(
    (w) => w.wallet.type === 'credit' && w.balanceMinor < 0,
  );
  if (creditWallet) {
    tips.push(
      `Clearing ${creditWallet.wallet.name}'s ${formatMoney(Math.abs(creditWallet.balanceMinor), currency)} balance from your monthly surplus keeps credit charges at zero.`,
    );
  } else if (targetGoal) {
    tips.push(
      `Schedule a small automatic top-up to ${targetGoal.goal.name} right after payday before everyday spending begins.`,
    );
  } else {
    tips.push(
      `Protect your ${scope.insights7d.calmDays} calm days per week by batching errands into fewer trips.`,
    );
  }

  const isWhatIf = matchesAnyKeyword(normQuery, ['what if', 'calculate', 'math']);
  const allGoalsDone =
    scope.goals.length > 0 && scope.goals.every((g) => g.progress.percentage >= 100);
  const reaction: FlowReaction = isWhatIf
    ? 'thinking'
    : allGoalsDone
      ? 'happy'
      : 'coach';

  return createFlowMessage(
    {
      text,
      reaction,
      metrics,
      tips: tips.slice(0, 3),
      actions: [
        { label: 'Adjust flow guards', route: '/budgets', ...switchProps },
        { label: 'View savings pots', route: '/goals', ...switchProps },
      ],
      followUps: [
        `How much did I spend on ${primaryCat.name}?`,
        targetGoal ? `How is ${targetGoal.goal.name} doing?` : 'How are my savings goals doing?',
        'Summarize my recent logs',
      ],
    },
    timestamp,
  );
}

function handleCategoryDeepDive(
  snapshot: FlowSnapshot,
  matched: CategoryMatch,
  refDate: Date,
): FlowChatMessage {
  const currency = snapshot.preferences.currency;
  const timestamp = refDate.toISOString();
  const scope = summarizeScope(snapshot, matched.workspace, refDate, matched.businessId);
  const switchProps = buildSwitchProps(snapshot, scope.workspace, scope.businessId);
  const cat = matched.category;

  const catTxs = scope.transactions.filter((tx) => tx.categoryId === cat.id);
  const totalMinor = catTxs.reduce((sum, tx) => sum + tx.amountMinor, 0);
  const count = catTxs.length;
  const avgMinor = count > 0 ? Math.round(totalMinor / count) : 0;

  const shareDenom =
    cat.kind === 'income'
      ? scope.insights30d.totalIncomeMinor
      : scope.insights30d.totalExpenseMinor;
  const sharePct =
    shareDenom > 0 ? Math.min(100, Math.round((totalMinor / shareDenom) * 100)) : 0;

  const matchingGuard = scope.guards.find((g) => g.guard.categoryId === cat.id);

  // Check if another workspace/business also has a category with the same name
  const siblingCategories = snapshot.categories.filter(
    (other) =>
      other.id !== cat.id &&
      other.name.toLowerCase() === cat.name.toLowerCase(),
  );
  let crossScopeNote = '';
  for (const sib of siblingCategories) {
    const sibTxs = getWorkspaceTransactions(
      snapshot.transactions,
      sib.workspace,
      sib.businessId,
    ).filter((tx) => tx.categoryId === sib.id);
    const sibTotal = sibTxs.reduce((sum, tx) => sum + tx.amountMinor, 0);
    if (sibTotal > 0) {
      const sibLabel =
        sib.workspace === 'business'
          ? (snapshot.businesses.find((b) => b.id === sib.businessId)?.name ?? 'Business')
          : 'Personal';
      crossScopeNote = ` Separately, ${sibLabel} also has ${formatMoney(sibTotal, currency)} under ${sib.name}.`;
      break;
    }
  }

  if (count === 0) {
    return createFlowMessage(
      {
        text: `No entries have been logged under ${cat.name} in ${scope.label} yet. Whenever you log one, I will track its share, average ticket, and guard headroom here.${crossScopeNote}`,
        reaction: 'curious',
        actions: [{ label: `Log ${cat.name}`, route: '/add', ...switchProps }],
        followUps: [
          'Where did my money go this week?',
          'How are my budget guards?',
          'What are my wallet balances?',
        ],
      },
      timestamp,
    );
  }

  const topEntries = [...catTxs]
    .sort((a, b) => b.amountMinor - a.amountMinor)
    .slice(0, 4);
  const entryPcts = allocateLargestRemainderPercentages(
    topEntries.map((tx) => tx.amountMinor),
  );
  const breakdown: ChatBreakdownRow[] = topEntries.map((tx, idx) => ({
    label: `${tx.merchant || cat.name} · ${formatShortDate(tx.timestamp)}`,
    value: formatMoney(tx.amountMinor, currency),
    percent: entryPcts[idx] ?? 0,
  }));

  const largest = topEntries[0];
  const guardNote = matchingGuard
    ? ` Your ${cat.name} guard is at ${matchingGuard.progress.percentage}% (${formatMoney(matchingGuard.progress.spentMinor, currency)} of ${formatMoney(matchingGuard.guard.limitMinor, currency)}, ${getTideStatusLabel(matchingGuard.progress.status).toLowerCase()}).`
    : '';

  const verb = cat.kind === 'income' ? 'recorded' : 'spent';
  const text = `In ${scope.label}, you ${verb} ${formatMoney(totalMinor, currency)} on ${cat.name} across ${count} ${count === 1 ? 'entry' : 'entries'} (${sharePct}% of recent ${cat.kind === 'income' ? 'inflows' : 'spending'}, averaging ${formatMoney(avgMinor, currency)} each). Largest entry: ${largest.merchant || cat.name} at ${formatMoney(largest.amountMinor, currency)} on ${formatShortDate(largest.timestamp)}.${guardNote}${crossScopeNote}`;

  const metrics: ChatMetricPill[] = [
    {
      label: cat.name,
      value: formatMoney(totalMinor, currency),
      tone: cat.kind === 'income' ? 'positive' : 'neutral',
    },
    {
      label: 'Share',
      value: `${sharePct}%`,
      tone: sharePct >= 40 && cat.kind === 'expense' ? 'warning' : 'neutral',
    },
    {
      label: 'Entries',
      value: `${count} · avg ${formatCompactMoney(avgMinor, currency)}`,
      tone: 'neutral',
    },
    ...(matchingGuard
      ? [
          {
            label: 'Guard',
            value: `${matchingGuard.progress.percentage}%`,
            tone: (matchingGuard.progress.status === 'over-brim'
              ? 'negative'
              : matchingGuard.progress.status === 'near-brim' ||
                  matchingGuard.progress.status === 'cozy'
                ? 'warning'
                : 'positive') as ChatMetricPill['tone'],
          },
        ]
      : []),
  ];

  const trim15 = Math.round(totalMinor * 0.15);
  const tips: string[] =
    cat.kind === 'income'
      ? [
          `Setting aside 15% of ${cat.name} inflows (${formatMoney(trim15, currency)}) straight into savings locks in progress early.`,
        ]
      : [
          `Trimming ${cat.name} by 15% would save about ${formatMoney(trim15, currency)} per cycle.`,
          matchingGuard
            ? `You have ${formatMoney(Math.max(0, matchingGuard.progress.remainingMinor), currency)} left inside your ${cat.name} monthly guard.`
            : `Consider setting a monthly Flow Guard on ${cat.name} if you want gentle pacing nudges.`,
        ];

  const reaction: FlowReaction =
    cat.kind === 'income'
      ? 'happy'
      : matchingGuard &&
          (matchingGuard.progress.status === 'near-brim' ||
            matchingGuard.progress.status === 'over-brim')
        ? 'careful'
        : 'analyst';

  return createFlowMessage(
    {
      text,
      reaction,
      metrics,
      breakdown,
      tips,
      actions: [
        {
          label: `View ${cat.name} logs`,
          route: `/activity?category=${encodeURIComponent(cat.id)}`,
          ...switchProps,
        },
        { label: 'Manage guards', route: '/budgets', ...switchProps },
      ],
      followUps: [
        `Give me tips to save on ${cat.name}`,
        `Summarize my ${cat.name} logs`,
        'Where did my money go this week?',
      ],
    },
    timestamp,
  );
}

function handleGoals(
  snapshot: FlowSnapshot,
  scope: ScopeAnalytics,
  matchedGoal: SavingsGoal | null,
  refDate: Date,
): FlowChatMessage {
  const currency = snapshot.preferences.currency;
  const timestamp = refDate.toISOString();

  const effectiveScope =
    matchedGoal &&
    (matchedGoal.workspace !== scope.workspace || matchedGoal.businessId !== scope.businessId)
      ? summarizeScope(snapshot, matchedGoal.workspace, refDate, matchedGoal.businessId)
      : scope;
  const switchProps = buildSwitchProps(
    snapshot,
    effectiveScope.workspace,
    effectiveScope.businessId,
  );

  if (effectiveScope.goals.length === 0) {
    return createFlowMessage(
      {
        text: `${effectiveScope.label} does not have any savings pots yet. Starting even one focused pot makes every monthly surplus feel tangible.`,
        reaction: 'curious',
        actions: [{ label: 'Create a savings pot', route: '/goals', ...switchProps }],
        followUps: [
          'What are my wallet balances?',
          'Give me tips to save more',
          'Where did my money go this week?',
        ],
      },
      timestamp,
    );
  }

  const totalSaved = effectiveScope.goals.reduce((sum, g) => sum + g.goal.savedMinor, 0);
  const totalTarget = effectiveScope.goals.reduce((sum, g) => sum + g.goal.targetMinor, 0);
  const completed = effectiveScope.goals.filter((g) => g.progress.percentage >= 100);
  const open = effectiveScope.goals
    .filter((g) => g.progress.remainingMinor > 0)
    .sort((a, b) => b.progress.percentage - a.progress.percentage);

  const focusGoal = matchedGoal
    ? effectiveScope.goals.find((g) => g.goal.id === matchedGoal.id) ?? open[0] ?? effectiveScope.goals[0]
    : open[0] ?? completed[0];

  const completedClause =
    completed.length > 0
      ? ` ${completed.map((g) => g.goal.name).join(' and ')} reached 100% funded.`
      : '';

  const nextClause =
    focusGoal && focusGoal.progress.remainingMinor > 0
      ? ` ${focusGoal.goal.name} sits at ${focusGoal.progress.percentage}% (${formatMoney(focusGoal.goal.savedMinor, currency)} of ${formatMoney(focusGoal.goal.targetMinor, currency)}, with ${formatMoney(focusGoal.progress.remainingMinor, currency)} left).`
      : '';

  const text = `Across ${effectiveScope.label}'s ${effectiveScope.goals.length} savings ${effectiveScope.goals.length === 1 ? 'pot' : 'pots'}, you have saved ${formatMoney(totalSaved, currency)} toward ${formatMoney(totalTarget, currency)}.${completedClause}${nextClause}`;

  const breakdown: ChatBreakdownRow[] = effectiveScope.goals.map((entry) => ({
    label: entry.goal.name,
    value: `${formatMoney(entry.goal.savedMinor, currency)} / ${formatCompactMoney(entry.goal.targetMinor, currency)}`,
    percent: entry.progress.percentage,
  }));

  const metrics: ChatMetricPill[] = [
    {
      label: 'Total saved',
      value: formatMoney(totalSaved, currency),
      tone: 'positive',
    },
    {
      label: 'Completed pots',
      value: `${completed.length} of ${effectiveScope.goals.length}`,
      tone: completed.length > 0 ? 'positive' : 'neutral',
    },
    ...(focusGoal && focusGoal.progress.remainingMinor > 0
      ? [
          {
            label: `${focusGoal.goal.name} left`,
            value: formatMoney(focusGoal.progress.remainingMinor, currency),
            tone: 'neutral' as const,
          },
        ]
      : []),
  ];

  const tips: string[] = [];
  if (focusGoal && focusGoal.progress.remainingMinor > 0) {
    const monthlySurplus = Math.max(0, effectiveScope.monthly.netMinor);
    const suggestedTopUp =
      monthlySurplus > 0
        ? Math.min(focusGoal.progress.remainingMinor, Math.round(monthlySurplus * 0.25))
        : Math.max(100, Math.round(focusGoal.progress.remainingMinor / 6));
    const months = Math.max(1, Math.ceil(focusGoal.progress.remainingMinor / Math.max(1, suggestedTopUp)));
    tips.push(
      `Adding ${formatMoney(suggestedTopUp, currency)} a month to ${focusGoal.goal.name} finishes it in roughly ${months} ${months === 1 ? 'month' : 'months'}.`,
    );
  }
  if (completed.length > 0) {
    tips.push(
      `Your ${completed[0].goal.name} milestone is complete. You can channel its regular contribution into your next open pot.`,
    );
  } else {
    tips.push('Focusing extra top-ups on the closest pot gives you a quick 100% milestone win.');
  }

  const reaction: FlowReaction =
    completed.length > 0
      ? 'excited'
      : effectiveScope.goals.some((g) => g.progress.percentage >= 75)
        ? 'happy'
        : 'coach';

  return createFlowMessage(
    {
      text,
      reaction,
      metrics,
      breakdown,
      tips,
      actions: [{ label: 'Open savings pots', route: '/goals', ...switchProps }],
      followUps: [
        'Give me tips to fund my goals faster',
        'What are my wallet balances?',
        'How are my budget guards?',
      ],
    },
    timestamp,
  );
}

function handleGuards(
  snapshot: FlowSnapshot,
  scope: ScopeAnalytics,
  refDate: Date,
): FlowChatMessage {
  const currency = snapshot.preferences.currency;
  const timestamp = refDate.toISOString();
  const switchProps = buildSwitchProps(snapshot, scope.workspace, scope.businessId);

  if (scope.guards.length === 0) {
    return createFlowMessage(
      {
        text: `${scope.label} has no active Flow Guards yet. Adding a monthly cap to your top spending category unlocks gentle water-level tracking and a sharper safe-to-spend daily pace.`,
        reaction: 'coach',
        actions: [{ label: 'Add a flow guard', route: '/budgets', ...switchProps }],
        followUps: [
          'Where did my money go this week?',
          'Give me tips to save more',
          'What are my wallet balances?',
        ],
      },
      timestamp,
    );
  }

  const highest = scope.guards[0];
  const hotGuards = scope.guards.filter(
    (g) => g.progress.status === 'near-brim' || g.progress.status === 'over-brim',
  );
  const calmGuards = scope.guards.filter((g) => g.progress.status === 'calm');

  const statusLine =
    hotGuards.length > 0
      ? `${hotGuards.map((g) => `${g.categoryName} (${g.progress.percentage}%)`).join(', ')} ${hotGuards.length === 1 ? 'needs' : 'need'} a gentle eye right now.`
      : `All ${scope.guards.length} guards sit comfortably below their brim, with ${highest.categoryName} highest at ${highest.progress.percentage}% (${getTideStatusLabel(highest.progress.status).toLowerCase()}).`;

  const text = `In ${scope.label}, ${statusLine} Your current safe-to-spend pace is ${formatMoney(scope.safeToSpendTodayMinor, currency)} per day for the rest of the month.`;

  const breakdown: ChatBreakdownRow[] = scope.guards.map((g) => ({
    label: `${g.categoryName} · ${getTideStatusLabel(g.progress.status)}`,
    value: `${formatMoney(g.progress.spentMinor, currency)} / ${formatCompactMoney(g.guard.limitMinor, currency)}`,
    percent: Math.min(100, g.progress.percentage),
  }));

  const metrics: ChatMetricPill[] = [
    {
      label: 'Safe today',
      value: formatMoney(scope.safeToSpendTodayMinor, currency),
      tone: scope.safeToSpendTodayMinor > 0 ? 'positive' : 'warning',
    },
    {
      label: `Highest · ${highest.categoryName}`,
      value: `${highest.progress.percentage}%`,
      tone:
        highest.progress.status === 'over-brim'
          ? 'negative'
          : highest.progress.status === 'near-brim' || highest.progress.status === 'cozy'
            ? 'warning'
            : 'positive',
    },
    {
      label: 'Calm guards',
      value: `${calmGuards.length} of ${scope.guards.length}`,
      tone: calmGuards.length === scope.guards.length ? 'positive' : 'neutral',
    },
  ];

  const tips: string[] = [
    `${highest.categoryName} has ${formatMoney(Math.max(0, highest.progress.remainingMinor), currency)} of monthly room left.`,
    hotGuards.length > 0
      ? 'Shift discretionary spends to later in the cycle or adjust the guard limit anytime with zero stress.'
      : 'Keeping steady calm days each week protects your cozy guards from tipping near the brim.',
  ];

  const reaction: FlowReaction = hotGuards.length > 0 ? 'careful' : 'coach';

  return createFlowMessage(
    {
      text,
      reaction,
      metrics,
      breakdown,
      tips,
      actions: [
        { label: 'Manage flow guards', route: '/budgets', ...switchProps },
        { label: 'View statistics', route: '/insights', ...switchProps },
      ],
      followUps: [
        `Give me tips to save on ${highest.categoryName}`,
        `How much did I spend on ${highest.categoryName}?`,
        'Where did my money go this week?',
      ],
    },
    timestamp,
  );
}

function handleWallets(
  snapshot: FlowSnapshot,
  scope: ScopeAnalytics,
  normQuery: string,
  refDate: Date,
): FlowChatMessage {
  const currency = snapshot.preferences.currency;
  const timestamp = refDate.toISOString();
  const switchProps = buildSwitchProps(snapshot, scope.workspace, scope.businessId);
  const asksAllAccounts = matchesAnyKeyword(normQuery, [
    'net worth',
    'all wallets',
    'all accounts',
    'everything',
    'combined',
  ]);

  const positiveWallets = scope.wallets.filter((w) => w.balanceMinor > 0);
  const pcts = allocateLargestRemainderPercentages(
    positiveWallets.map((w) => w.balanceMinor),
  );
  const breakdown: ChatBreakdownRow[] = positiveWallets.map((entry, idx) => ({
    label: entry.wallet.name,
    value: formatMoney(entry.balanceMinor, currency),
    percent: pcts[idx] ?? 0,
  }));

  const negativeWallets = scope.wallets.filter((w) => w.balanceMinor < 0);
  const negNote =
    negativeWallets.length > 0
      ? ` ${negativeWallets.map((w) => `${w.wallet.name} carries ${formatMoney(w.balanceMinor, currency)}`).join(', ')}.`
      : '';

  let combinedNote = '';
  if (asksAllAccounts && snapshot.businesses.length > 0) {
    const personalBal = computeTotalBalance(snapshot.wallets, snapshot.transactions, 'personal');
    const bizBal = snapshot.businesses.reduce(
      (sum, b) =>
        sum + computeTotalBalance(snapshot.wallets, snapshot.transactions, 'business', b.id),
      0,
    );
    combinedNote = ` Across Personal (${formatMoney(personalBal, currency)}) and all ${snapshot.businesses.length} ${snapshot.businesses.length === 1 ? 'business' : 'businesses'} (${formatMoney(bizBal, currency)}), combined total is ${formatMoney(personalBal + bizBal, currency)}.`;
  }

  const text = `${scope.label} holds ${formatMoney(scope.totalBalanceMinor, currency)} across ${scope.wallets.length} active ${scope.wallets.length === 1 ? 'wallet' : 'wallets'}, with ${formatMoney(scope.liquidBalanceMinor, currency)} liquid.${negNote}${combinedNote}`;

  const metrics: ChatMetricPill[] = [
    {
      label: 'Total balance',
      value: formatMoney(scope.totalBalanceMinor, currency),
      tone: scope.totalBalanceMinor >= 0 ? 'positive' : 'negative',
    },
    {
      label: 'Liquid',
      value: formatMoney(scope.liquidBalanceMinor, currency),
      tone: 'neutral',
    },
    {
      label: 'Wallets',
      value: `${scope.wallets.length} active`,
      tone: 'neutral',
    },
  ];

  const tips: string[] = [];
  if (negativeWallets.length > 0) {
    tips.push(
      `Paying off ${negativeWallets[0].wallet.name} (${formatMoney(Math.abs(negativeWallets[0].balanceMinor), currency)}) from your top liquid wallet keeps credit utilization clean.`,
    );
  }
  const largestWallet = [...positiveWallets].sort((a, b) => b.balanceMinor - a.balanceMinor)[0];
  if (largestWallet) {
    tips.push(
      `${largestWallet.wallet.name} holds the largest share at ${formatMoney(largestWallet.balanceMinor, currency)}.`,
    );
  }

  return createFlowMessage(
    {
      text,
      reaction: scope.liquidBalanceMinor <= 0 ? 'careful' : 'coach',
      metrics,
      breakdown: breakdown.length > 0 ? breakdown : undefined,
      tips: tips.length > 0 ? tips : undefined,
      actions: [
        { label: 'Open wallets', route: '/wallets', ...switchProps },
        { label: 'Transfer funds', route: '/add?type=transfer', ...switchProps },
      ],
      followUps: [
        'Where did my money go this week?',
        'How are my savings goals doing?',
        snapshot.businesses.length >= 2 ? 'Compare my businesses' : 'How are my budget guards?',
      ],
    },
    timestamp,
  );
}

function handleStatistics(
  snapshot: FlowSnapshot,
  scope: ScopeAnalytics,
  periodDays: 7 | 30 | 90,
  refDate: Date,
): FlowChatMessage {
  const currency = snapshot.preferences.currency;
  const timestamp = refDate.toISOString();
  const switchProps = buildSwitchProps(snapshot, scope.workspace, scope.businessId);
  const report = getInsightsForPeriod(scope, periodDays);
  const periodLabel =
    periodDays === 7 ? 'the last 7 days' : periodDays === 90 ? 'the last 90 days' : 'the last 30 days';

  if (report.totalExpenseMinor === 0 && report.totalIncomeMinor === 0) {
    return createFlowMessage(
      {
        text: `${scope.label} has been quiet over ${periodLabel} with no logged inflows or outflows yet. Your current balance stays steady at ${formatMoney(scope.totalBalanceMinor, currency)}.`,
        reaction: 'curious',
        metrics: [
          { label: 'Balance', value: formatMoney(scope.totalBalanceMinor, currency) },
          { label: 'Calm days', value: `${report.calmDays} of ${periodDays}d`, tone: 'positive' },
        ],
        actions: [
          { label: 'Open statistics', route: '/insights', ...switchProps },
          { label: 'Log an entry', route: '/add', ...switchProps },
        ],
        followUps: [
          'What are my wallet balances?',
          'How are my savings goals doing?',
          snapshot.businesses.length >= 2 ? 'Compare my businesses' : 'Give me tips to set up budgets',
        ],
      },
      timestamp,
    );
  }

  const topCat = report.byCategory[0];
  const secondCat = report.byCategory[1];
  const breakdown: ChatBreakdownRow[] = report.byCategory.slice(0, 5).map((row) => ({
    label: row.name,
    value: formatMoney(row.totalMinor, currency),
    percent: row.percentage,
  }));

  const leaderClause = topCat
    ? `${topCat.name} led at ${formatMoney(topCat.totalMinor, currency)} (${topCat.percentage}%)${secondCat ? `, followed by ${secondCat.name} at ${formatMoney(secondCat.totalMinor, currency)} (${secondCat.percentage}%)` : ''}.`
    : 'All logged entries were inflows with zero outflows.';

  const merchantClause = scope.topMerchant
    ? ` Top merchant was ${scope.topMerchant.merchant} (${formatMoney(scope.topMerchant.totalMinor, currency)}).`
    : '';

  const text = `Over ${periodLabel} in ${scope.label}, outflows totaled ${formatMoney(report.totalExpenseMinor, currency)} against ${formatMoney(report.totalIncomeMinor, currency)} in inflows (net ${formatMoney(report.netMinor, currency, { showPlus: report.netMinor > 0 })}). ${leaderClause}${merchantClause} You logged ${report.calmDays} calm no-spend ${report.calmDays === 1 ? 'day' : 'days'}.`;

  const metrics: ChatMetricPill[] = [
    {
      label: `${periodDays}d outflows`,
      value: formatMoney(report.totalExpenseMinor, currency),
      tone: 'neutral',
    },
    {
      label: `${periodDays}d inflows`,
      value: formatMoney(report.totalIncomeMinor, currency, {
        showPlus: report.totalIncomeMinor > 0,
      }),
      tone: report.totalIncomeMinor > 0 ? 'positive' : 'neutral',
    },
    {
      label: 'Net flow',
      value: formatMoney(report.netMinor, currency, { showPlus: report.netMinor > 0 }),
      tone: report.netMinor >= 0 ? 'positive' : 'negative',
    },
    {
      label: 'Calm days',
      value: `${report.calmDays} of ${periodDays}d`,
      tone: report.calmDays >= 2 ? 'positive' : 'neutral',
    },
  ];

  const tips: string[] = [];
  if (topCat) {
    const save15 = Math.round(topCat.totalMinor * 0.15);
    tips.push(
      `Trimming ${topCat.name} by 15% would free about ${formatMoney(save15, currency)} over a similar stretch.`,
    );
  }
  if (report.byWallet[0]) {
    tips.push(
      `Most spending flowed through ${report.byWallet[0].name} (${formatMoney(report.byWallet[0].totalMinor, currency)} across ${report.byWallet[0].count} ${report.byWallet[0].count === 1 ? 'entry' : 'entries'}).`,
    );
  }
  tips.push('Tap Build summary to turn these entries into a clean shareable Flow card.');

  const recentExpenseIds = scope.transactions
    .filter((tx) => tx.type === 'expense')
    .slice(0, 6)
    .map((tx) => tx.id);
  const summaryRoute =
    recentExpenseIds.length > 0
      ? `/summary?ids=${encodeURIComponent(recentExpenseIds.join(','))}`
      : '/summary';

  const hasOverGuard = scope.guards.some(
    (g) => g.progress.status === 'over-brim' || g.progress.status === 'near-brim',
  );
  const reaction: FlowReaction =
    report.netMinor < 0 && hasOverGuard ? 'careful' : 'analyst';

  return createFlowMessage(
    {
      text,
      reaction,
      metrics,
      breakdown: breakdown.length > 0 ? breakdown : undefined,
      tips,
      actions: [
        { label: 'Open statistics', route: '/insights', ...switchProps },
        { label: 'Build summary', route: summaryRoute, ...switchProps },
      ],
      followUps: [
        topCat ? `How much did I spend on ${topCat.name}?` : 'What are my wallet balances?',
        topCat ? `Give me tips to save on ${topCat.name}` : 'Give me tips to save more',
        snapshot.businesses.length >= 2 ? 'Compare my businesses' : 'How are my budget guards?',
      ],
    },
    timestamp,
  );
}

function handleFallback(
  snapshot: FlowSnapshot,
  normQuery: string,
  refDate: Date,
): FlowChatMessage {
  const currency = snapshot.preferences.currency;
  const timestamp = refDate.toISOString();
  const personal = summarizeScope(snapshot, 'personal', refDate);
  const activeBiz =
    snapshot.businesses.length > 0
      ? summarizeScope(snapshot, 'business', refDate, getActiveBusinessId(snapshot))
      : null;

  const isThanks = matchesAnyKeyword(normQuery, ['thanks', 'thank you', 'appreciate', 'awesome', 'great']);
  const isGreeting = matchesAnyKeyword(normQuery, [
    'hi',
    'hello',
    'hey',
    'good morning',
    'good afternoon',
    'good evening',
    'help',
    'what can you do',
  ]);

  const personalTop = personal.insights30d.byCategory[0];
  const personalNote = `Personal holds ${formatMoney(personal.totalBalanceMinor, currency)}${personalTop ? ` (led by ${personalTop.name} at ${personalTop.percentage}%)` : ''}`;
  const bizNote = activeBiz
    ? `, and ${activeBiz.label} holds ${formatMoney(activeBiz.totalBalanceMinor, currency)} with ${formatMoney(activeBiz.monthly.netMinor, currency, { showPlus: activeBiz.monthly.netMinor > 0 })} net this month`
    : '';
  const extraBizNote =
    snapshot.businesses.length >= 2
      ? ` across ${snapshot.businesses.length} tracked businesses`
      : '';

  const lead = isThanks
    ? 'Glad that helped.'
    : isGreeting
      ? 'Always ready to check your numbers.'
      : 'Here is a quick live pulse across your ledgers while we narrow in.';

  const text = `${lead} ${personalNote}${bizNote}${extraBizNote}. Ask me about spending statistics, shop profits, affordability checks, custom summaries, or concrete savings examples.`;

  const metrics: ChatMetricPill[] = [
    {
      label: 'Personal balance',
      value: formatMoney(personal.totalBalanceMinor, currency),
      tone: 'neutral',
    },
    ...(activeBiz
      ? [
          {
            label: activeBiz.label,
            value: formatMoney(activeBiz.totalBalanceMinor, currency),
            tone: activeBiz.monthly.netMinor >= 0 ? ('positive' as const) : ('warning' as const),
          },
        ]
      : []),
    {
      label: 'Safe today',
      value: formatMoney(personal.safeToSpendTodayMinor, currency),
      tone: 'positive',
    },
  ];

  const sampleAmt = formatMoney(
    parseMajorToMinor(sampleAffordabilityMajor(currency, personal.safeToSpendTodayMinor), currency),
    currency,
    { compact: true },
  );

  return createFlowMessage(
    {
      text,
      reaction: isThanks ? 'happy' : isGreeting ? 'curious' : 'thinking',
      metrics,
      actions: [
        { label: 'View statistics', route: '/insights' },
        { label: 'Explore wallets', route: '/wallets' },
      ],
      followUps: [
        'Where did my money go this week?',
        snapshot.businesses.length >= 2 ? 'Compare my businesses' : 'Give me tips to save more',
        `Can I spend ${sampleAmt} today?`,
      ],
    },
    timestamp,
  );
}

export function generateFlowReply(
  snapshot: FlowSnapshot,
  userMessage: string,
  history: FlowChatMessage[] = [],
  explicitRefDate?: Date,
): FlowChatMessage {
  const refDate = resolveReferenceDate(snapshot, explicitRefDate);
  const currency = snapshot.preferences.currency;
  const trimmed = userMessage.trim();
  const norm = normalizeText(trimmed);

  if (!norm) {
    return handleFallback(snapshot, 'help', refDate);
  }

  const historyCtx = extractHistoryContext(snapshot, history);
  const matchedBusinesses = findMatchingBusinesses(snapshot, trimmed);
  const targetScope = resolveTargetScope(snapshot, norm, matchedBusinesses, historyCtx);
  const matchedCategory = findMatchingCategory(snapshot, trimmed, targetScope);
  const matchedGoal = findMatchingGoal(snapshot, trimmed, targetScope);
  const extractedAmountMinor = extractNumericAmountMinor(trimmed, currency);

  const scopeAnalytics = summarizeScope(
    snapshot,
    targetScope.workspace,
    refDate,
    targetScope.businessId,
  );

  // 1. Affordability / "Can I spend X?"
  const hasAffordabilityCue = matchesAnyKeyword(norm, [
    'can i spend',
    'can i afford',
    'can i buy',
    'should i spend',
    'should i buy',
    'afford',
    'okay to spend',
    'ok to spend',
    'enough to buy',
    'enough for',
    'safe to spend',
    'within budget',
    'if i spend',
    'if i buy',
  ]);
  const hasSpendWithAmount =
    extractedAmountMinor !== null &&
    matchesAnyKeyword(norm, ['spend', 'buy', 'purchase', 'cost', 'costs', 'pay', 'paying']);

  if (hasAffordabilityCue || hasSpendWithAmount) {
    const affordScope =
      !targetScope.explicit &&
      matchedCategory &&
      (matchedCategory.workspace !== targetScope.workspace ||
        matchedCategory.businessId !== targetScope.businessId)
        ? summarizeScope(snapshot, matchedCategory.workspace, refDate, matchedCategory.businessId)
        : scopeAnalytics;
    return handleAffordability(snapshot, affordScope, extractedAmountMinor, matchedCategory, refDate);
  }

  // 2. Summaries on demand
  if (matchesAnyKeyword(norm, ['summary', 'summarize', 'summarise', 'recap', 'report', 'digest'])) {
    return handleSummaryOnDemand(snapshot, scopeAnalytics, matchedCategory, refDate);
  }

  // 3. Multi-business comparison
  const asksComparison =
    matchedBusinesses.length >= 2 ||
    matchesAnyKeyword(norm, [
      'compare',
      'vs',
      'versus',
      'all businesses',
      'all shops',
      'both businesses',
      'both shops',
      'which business',
      'which shop',
      'my businesses',
      'my shops',
      'businesses',
      'shops',
      'side by side',
    ]);

  if (asksComparison && snapshot.businesses.length >= 1) {
    return handleBusinessComparison(snapshot, refDate);
  }

  // 4. Tips, saving advice, concrete math examples
  const asksTipsOrExamples = matchesAnyKeyword(norm, [
    'tip',
    'tips',
    'advice',
    'example',
    'examples',
    'how can i',
    'how do i',
    'how to save',
    'save more',
    'save money',
    'ways to save',
    'saving plan',
    'cut',
    'trim',
    'reduce',
    'lower',
    'optimize',
    'improve',
    'what if',
    'plan',
    'coach',
    'stretch',
    'suggest',
    'recommendation',
  ]);

  if (asksTipsOrExamples) {
    const tipScope =
      !targetScope.explicit &&
      matchedCategory &&
      (matchedCategory.workspace !== targetScope.workspace ||
        matchedCategory.businessId !== targetScope.businessId)
        ? summarizeScope(snapshot, matchedCategory.workspace, refDate, matchedCategory.businessId)
        : !targetScope.explicit &&
            !matchedCategory &&
            historyCtx.category &&
            (historyCtx.category.workspace !== targetScope.workspace ||
              historyCtx.category.businessId !== targetScope.businessId)
          ? summarizeScope(
              snapshot,
              historyCtx.category.workspace,
              refDate,
              historyCtx.category.businessId,
            )
          : scopeAnalytics;

    return handleTipsAndSavingsExamples(
      snapshot,
      tipScope,
      matchedCategory,
      historyCtx,
      norm,
      refDate,
    );
  }

  // 5. Savings goals & milestones
  const asksGoals =
    matchedGoal !== null ||
    matchesAnyKeyword(norm, ['goal', 'goals', 'pot', 'pots', 'milestone', 'milestones', 'savings', 'saving']);

  if (asksGoals) {
    return handleGoals(snapshot, scopeAnalytics, matchedGoal, refDate);
  }

  // 6. Budget guards
  const asksGuards = matchesAnyKeyword(norm, [
    'guard',
    'guards',
    'budget',
    'budgets',
    'limit',
    'limits',
    'cap',
    'caps',
    'brim',
    'overspend',
    'over budget',
    'pace',
  ]);

  if (asksGuards && !matchedCategory) {
    return handleGuards(snapshot, scopeAnalytics, refDate);
  }

  // 7. Specific business deep-dive (when a business is named without a category, or asking business profit/revenue/margin)
  const asksBusiness = matchesAnyKeyword(norm, [
    'business',
    'shop',
    'store',
    'kiosk',
    'profit',
    'revenue',
    'sales',
    'margin',
    'company',
    'venture',
    'clients',
  ]);
  const asksBusinessPerformance = matchesAnyKeyword(norm, [
    'profit',
    'revenue',
    'margin',
    'performing',
    'doing',
  ]);

  if (
    matchedBusinesses.length === 1 &&
    (!matchedCategory || asksBusinessPerformance)
  ) {
    const bizAnalytics = summarizeScope(snapshot, 'business', refDate, matchedBusinesses[0].id);
    return handleSingleBusiness(snapshot, bizAnalytics, refDate);
  }

  if (
    asksBusiness &&
    snapshot.businesses.length > 0 &&
    (asksBusinessPerformance || !matchedCategory || matchedCategory.workspace !== 'business')
  ) {
    const bizId =
      targetScope.businessId ?? historyCtx.businessId ?? getActiveBusinessId(snapshot);
    const bizAnalytics = summarizeScope(snapshot, 'business', refDate, bizId);
    return handleSingleBusiness(snapshot, bizAnalytics, refDate);
  }

  // 8. Specific category deep-dive (dynamically matches Personal OR Business OR custom categories)
  if (matchedCategory) {
    return handleCategoryDeepDive(snapshot, matchedCategory, refDate);
  }

  // 9. General business / shop performance fallback
  if (asksBusiness && snapshot.businesses.length > 0) {
    const bizId =
      targetScope.businessId ?? historyCtx.businessId ?? getActiveBusinessId(snapshot);
    const bizAnalytics = summarizeScope(snapshot, 'business', refDate, bizId);
    return handleSingleBusiness(snapshot, bizAnalytics, refDate);
  }

  // 10. Wallets & account balances
  const asksWallets = matchesAnyKeyword(norm, [
    'wallet',
    'wallets',
    'balance',
    'balances',
    'bank',
    'gcash',
    'ewallet',
    'e-wallet',
    'cash',
    'card',
    'credit',
    'vault',
    'account',
    'accounts',
    'net worth',
    'how much do i have',
    'how much money',
    'money left',
  ]);

  if (asksWallets) {
    return handleWallets(snapshot, scopeAnalytics, norm, refDate);
  }

  // 11. Statistics & "Where did my money go?"
  const asksStats = matchesAnyKeyword(norm, [
    'where',
    'spend',
    'spent',
    'spending',
    'stat',
    'stats',
    'statistics',
    'insight',
    'insights',
    'breakdown',
    'trend',
    'trends',
    'analytics',
    'top',
    'biggest',
    'highest',
    'most',
    'merchant',
    'calm',
    'week',
    'month',
    'income',
    'inflow',
    'outflow',
    'cashflow',
    'expense',
    'expenses',
    'how am i doing',
    'money go',
    'money went',
  ]);

  if (asksStats) {
    const periodDays = resolvePeriodDays(norm);
    return handleStatistics(snapshot, scopeAnalytics, periodDays, refDate);
  }

  // 12. Flexible conversational fallback
  return handleFallback(snapshot, norm, refDate);
}

export function buildLedgerContextPrompt(
  snapshot: FlowSnapshot,
  explicitRefDate?: Date,
): string {
  const refDate = resolveReferenceDate(snapshot, explicitRefDate);
  const currency = snapshot.preferences.currency;
  const activeBiz = getActiveBusiness(snapshot);
  const personal = summarizeScope(snapshot, 'personal', refDate);

  const formatScopeBlock = (scope: ScopeAnalytics, heading: string): string => {
    const walletLine =
      scope.wallets.length > 0
        ? scope.wallets
            .map((w) => `${w.wallet.name} (${w.wallet.type}): ${formatMoney(w.balanceMinor, currency)}`)
            .join(', ')
        : 'None';

    const catLine =
      scope.insights30d.byCategory.length > 0
        ? scope.insights30d.byCategory
            .slice(0, 6)
            .map(
              (c) => `${c.name}: ${formatMoney(c.totalMinor, currency)} (${c.percentage}%, ${c.count} entries)`,
            )
            .join('; ')
        : 'No recent expenses';

    const guardLine =
      scope.guards.length > 0
        ? scope.guards
            .map(
              (g) =>
                `${g.categoryName}: ${formatMoney(g.progress.spentMinor, currency)} / ${formatMoney(g.guard.limitMinor, currency)} (${g.progress.percentage}%, ${g.progress.status})`,
            )
            .join('; ')
        : 'None';

    const goalLine =
      scope.goals.length > 0
        ? scope.goals
            .map(
              (g) =>
                `${g.goal.name}: ${formatMoney(g.goal.savedMinor, currency)} / ${formatMoney(g.goal.targetMinor, currency)} (${g.progress.percentage}%)`,
            )
            .join('; ')
        : 'None';

    const catNameMap = new Map(scope.categories.map((c) => [c.id, c.name]));
    const recentLine =
      scope.transactions.length > 0
        ? scope.transactions
            .slice(0, 5)
            .map(
              (tx) =>
                `${toLocalDateKey(tx.timestamp)} | ${tx.type} | ${formatMoney(tx.amountMinor, currency)} | ${catNameMap.get(tx.categoryId) ?? 'Other'} | ${tx.merchant || tx.note || 'Entry'}`,
            )
            .join(' ; ')
        : 'None';

    const marginClause =
      scope.netMarginPct !== null ? ` | Net margin: ${scope.netMarginPct}%` : '';

    return [
      `## ${heading}`,
      `Total balance: ${formatMoney(scope.totalBalanceMinor, currency)} | Liquid: ${formatMoney(scope.liquidBalanceMinor, currency)} | Safe today: ${formatMoney(scope.safeToSpendTodayMinor, currency)}`,
      `This month: Inflows ${formatMoney(scope.monthly.incomeMinor, currency)}, Outflows ${formatMoney(scope.monthly.expenseMinor, currency)}, Net ${formatMoney(scope.monthly.netMinor, currency, { showPlus: scope.monthly.netMinor > 0 })}${marginClause} | 7d calm days: ${scope.insights7d.calmDays}`,
      `Wallets: ${walletLine}`,
      `30d Categories: ${catLine}`,
      `Flow Guards: ${guardLine}`,
      `Savings Pots: ${goalLine}`,
      `Recent Entries: ${recentLine}`,
    ].join('\n');
  };

  const lines: string[] = [
    `FLOW LIVE LEDGER SNAPSHOT (Reference date: ${toLocalDateKey(refDate)})`,
    `Currency: ${currency} | Active workspace: ${snapshot.activeWorkspace} | Active business: ${activeBiz.name}`,
    '',
    formatScopeBlock(personal, 'Personal Ledger'),
  ];

  for (const biz of snapshot.businesses) {
    const bizScope = summarizeScope(snapshot, 'business', refDate, biz.id);
    const activeTag = biz.id === activeBiz.id ? ' [Active]' : '';
    lines.push('', formatScopeBlock(bizScope, `Business: ${biz.name}${activeTag}`));
  }

  return lines.join('\n');
}
