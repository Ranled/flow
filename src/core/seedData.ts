import { createDefaultAquariumState } from './aquarium';
import {
  CURRENCIES,
  DEFAULT_CURRENCY,
  DEFAULT_FISH_COLOR,
  DEFAULT_SUIT_COLOR,
  DEFAULT_SUIT_ID,
  FISH_COLOR_CATALOG,
  SUIT_CATALOG,
  SUIT_COLOR_CATALOG,
} from './constants';
import { daysAgoIso } from './dateUtils';
import type {
  BudgetGuard,
  BusinessProfile,
  Category,
  CategorySwatch,
  CurrencyCode,
  FishColorId,
  FlowSnapshot,
  MascotPreferences,
  SavingsGoal,
  SuitColorId,
  SuitId,
  ThemeMode,
  Transaction,
  UserPreferences,
  Wallet,
  WorkspaceScope,
} from './types';

export const SITEWORKS_BUSINESS_ID = 'biz-siteworks';
export const KIOSK_BUSINESS_ID = 'biz-kiosk';
export const FRESH_BUSINESS_ID = 'biz-main';

function stampBusiness<T extends { workspace: WorkspaceScope; businessId?: string }>(
  items: T[],
  businessId: string,
): T[] {
  return items.map((item) =>
    item.workspace === 'business' && !item.businessId ? { ...item, businessId } : item,
  );
}

export function createDefaultCategories(businessId: string = SITEWORKS_BUSINESS_ID): Category[] {
  return stampBusiness(createBaseCategories(), businessId);
}

function createBaseCategories(): Category[] {
  return [
    // Personal categories
    {
      id: 'cat-p-food',
      workspace: 'personal',
      name: 'Food',
      swatch: 'terracotta',
      icon: 'utensils',
      kind: 'expense',
    },
    {
      id: 'cat-p-transport',
      workspace: 'personal',
      name: 'Transportation',
      swatch: 'aqua',
      icon: 'bus',
      kind: 'expense',
    },
    {
      id: 'cat-p-gas',
      workspace: 'personal',
      name: 'Gas',
      swatch: 'ochre',
      icon: 'fuel',
      kind: 'expense',
    },
    {
      id: 'cat-p-coffee',
      workspace: 'personal',
      name: 'Coffee',
      swatch: 'brick',
      icon: 'coffee',
      kind: 'expense',
    },
    {
      id: 'cat-p-bills',
      workspace: 'personal',
      name: 'Bills',
      swatch: 'slate',
      icon: 'home',
      kind: 'expense',
    },
    {
      id: 'cat-p-savings',
      workspace: 'personal',
      name: 'Savings',
      swatch: 'sage',
      icon: 'piggy-bank',
      kind: 'transfer',
    },
    {
      id: 'cat-p-payday',
      workspace: 'personal',
      name: 'Payday',
      swatch: 'sage',
      icon: 'wallet',
      kind: 'income',
    },

    // Business categories
    {
      id: 'cat-b-construction',
      workspace: 'business',
      name: 'Construction',
      swatch: 'terracotta',
      icon: 'hard-hat',
      kind: 'expense',
    },
    {
      id: 'cat-b-food',
      workspace: 'business',
      name: 'Food',
      swatch: 'brick',
      icon: 'utensils',
      kind: 'expense',
    },
    {
      id: 'cat-b-transport',
      workspace: 'business',
      name: 'Transportation',
      swatch: 'aqua',
      icon: 'truck',
      kind: 'expense',
    },
    {
      id: 'cat-b-gas',
      workspace: 'business',
      name: 'Gas',
      swatch: 'stone',
      icon: 'fuel',
      kind: 'expense',
    },
    {
      id: 'cat-b-materials',
      workspace: 'business',
      name: 'Materials',
      swatch: 'ochre',
      icon: 'package',
      kind: 'expense',
    },
    {
      id: 'cat-b-logistics',
      workspace: 'business',
      name: 'Logistics',
      swatch: 'indigo',
      icon: 'route',
      kind: 'expense',
    },
    {
      id: 'cat-b-clients',
      workspace: 'business',
      name: 'Client Payments',
      swatch: 'sage',
      icon: 'briefcase',
      kind: 'income',
    },
  ];
}

export function createSeedBusinesses(): BusinessProfile[] {
  return [
    { id: SITEWORKS_BUSINESS_ID, name: 'Site Works Co.', swatch: 'slate' },
    { id: KIOSK_BUSINESS_ID, name: 'Brew & Bake Kiosk', swatch: 'ochre' },
  ];
}

interface BusinessSeedBundle {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  guards: BudgetGuard[];
  goals: SavingsGoal[];
}

/**
 * Brew & Bake Kiosk demo data. Derived balances: Kiosk Cash Register P18,500 and Kiosk GCash P24,200.
 */
export function createKioskSeed(refDate: Date = new Date()): BusinessSeedBundle {
  const businessId = KIOSK_BUSINESS_ID;

  const wallets: Wallet[] = [
    {
      id: 'w-k-register',
      workspace: 'business',
      businessId,
      name: 'Kiosk Cash Register',
      type: 'cash',
      finish: 'linen',
      initialBalanceMinor: 1_405_000,
      isDefault: true,
    },
    {
      id: 'w-k-gcash',
      workspace: 'business',
      businessId,
      name: 'Kiosk GCash',
      type: 'ewallet',
      finish: 'camel',
      initialBalanceMinor: 3_690_000,
      lastFour: '5531',
    },
  ];

  const categories: Category[] = [
    {
      id: 'cat-k-beans',
      workspace: 'business',
      businessId,
      name: 'Coffee Beans',
      swatch: 'brick',
      icon: 'coffee',
      kind: 'expense',
    },
    {
      id: 'cat-k-pastries',
      workspace: 'business',
      businessId,
      name: 'Pastries',
      swatch: 'ochre',
      icon: 'shopping-bag',
      kind: 'expense',
    },
    {
      id: 'cat-k-rent',
      workspace: 'business',
      businessId,
      name: 'Rent & Utilities',
      swatch: 'slate',
      icon: 'home',
      kind: 'expense',
    },
    {
      id: 'cat-k-sales',
      workspace: 'business',
      businessId,
      name: 'Daily Sales',
      swatch: 'sage',
      icon: 'banknote',
      kind: 'income',
    },
  ];

  const transactions: Transaction[] = [
    {
      id: 'tx-k-01',
      workspace: 'business',
      businessId,
      type: 'income',
      amountMinor: 680_000,
      walletId: 'w-k-register',
      categoryId: 'cat-k-sales',
      merchant: 'Walk-in sales',
      note: 'Morning and lunch rush counter sales',
      timestamp: daysAgoIso(0, 18, 30, refDate),
      serialCode: 'FLW-BIZ-2026-0301',
    },
    {
      id: 'tx-k-02',
      workspace: 'business',
      businessId,
      type: 'expense',
      amountMinor: 420_000,
      walletId: 'w-k-gcash',
      categoryId: 'cat-k-beans',
      merchant: 'Batangas Coffee Roasters',
      note: 'Weekly arabica beans, 8 kg',
      timestamp: daysAgoIso(1, 10, 5, refDate),
      serialCode: 'FLW-BIZ-2026-0302',
    },
    {
      id: 'tx-k-03',
      workspace: 'business',
      businessId,
      type: 'expense',
      amountMinor: 235_000,
      walletId: 'w-k-register',
      categoryId: 'cat-k-pastries',
      merchant: 'Sweet Crumbs Bakery',
      note: 'Ensaymada, pandesal, and croissant batch',
      timestamp: daysAgoIso(2, 6, 40, refDate),
      serialCode: 'FLW-BIZ-2026-0303',
    },
    {
      id: 'tx-k-04',
      workspace: 'business',
      businessId,
      type: 'expense',
      amountMinor: 850_000,
      walletId: 'w-k-gcash',
      categoryId: 'cat-k-rent',
      merchant: 'Mall kiosk lease and Meralco',
      note: 'Monthly stall rent and power share',
      timestamp: daysAgoIso(3, 9, 15, refDate),
      serialCode: 'FLW-BIZ-2026-0304',
    },
  ];

  const guards: BudgetGuard[] = [
    {
      id: 'guard-k-beans',
      workspace: 'business',
      businessId,
      categoryId: 'cat-k-beans',
      limitMinor: 600_000,
      period: 'monthly',
    },
  ];

  const goals: SavingsGoal[] = [
    {
      id: 'goal-k-espresso',
      workspace: 'business',
      businessId,
      name: 'Espresso Machine',
      targetMinor: 6_000_000,
      savedMinor: 2_200_000,
      icon: 'coffee',
      swatch: 'ochre',
    },
  ];

  return { wallets, categories, transactions, guards, goals };
}

export function createSeedSnapshot(refDate: Date = new Date()): FlowSnapshot {
  const kiosk = createKioskSeed(refDate);
  const wallets: Wallet[] = [
    // Personal wallets (derived balances match: ₱28,450, ₱4,820, ₱2,350, -₱1,850)
    {
      id: 'w-p-bank',
      workspace: 'personal',
      name: 'Everyday Bank',
      type: 'bank',
      finish: 'slate',
      initialBalanceMinor: 915_000,
      lastFour: '4821',
      isDefault: true,
    },
    {
      id: 'w-p-gcash',
      workspace: 'personal',
      name: 'GCash E-Wallet',
      type: 'ewallet',
      finish: 'camel',
      initialBalanceMinor: 136_500,
      lastFour: '0917',
    },
    {
      id: 'w-p-cash',
      workspace: 'personal',
      name: 'Cash Envelope',
      type: 'cash',
      finish: 'linen',
      initialBalanceMinor: 510_000,
    },
    {
      id: 'w-p-card',
      workspace: 'personal',
      name: 'Everyday Card',
      type: 'credit',
      finish: 'charcoal',
      initialBalanceMinor: 0,
      creditLimitMinor: 3_000_000,
      lastFour: '8834',
    },

    // Business wallets (derived balances match: ₱145,000, ₱12,500, ₱24,800, ₱65,000)
    {
      id: 'w-b-operating',
      workspace: 'business',
      name: 'Operating Bank',
      type: 'business-operating',
      finish: 'slate',
      initialBalanceMinor: 5_350_000,
      lastFour: '7710',
      isDefault: true,
    },
    {
      id: 'w-b-petty',
      workspace: 'business',
      name: 'Site Petty Cash',
      type: 'cash',
      finish: 'linen',
      initialBalanceMinor: 1_280_000,
    },
    {
      id: 'w-b-ewallet',
      workspace: 'business',
      name: 'Business E-Wallet',
      type: 'ewallet',
      finish: 'camel',
      initialBalanceMinor: 2_900_000,
      lastFour: '2044',
    },
    {
      id: 'w-b-reserve',
      workspace: 'business',
      name: 'Reserve Vault',
      type: 'savings-vault',
      finish: 'charcoal',
      initialBalanceMinor: 5_000_000,
    },
  ];

  const categories = createDefaultCategories();

  const transactions: Transaction[] = [
    // Personal transactions (10 realistic PHP entries; 2 days ago intentionally empty for a Calm Day)
    {
      id: 'tx-p-01',
      workspace: 'personal',
      type: 'expense',
      amountMinor: 24_500,
      walletId: 'w-p-gcash',
      categoryId: 'cat-p-coffee',
      merchant: 'Yardstick Coffee',
      note: 'Iced oat latte and morning pastry',
      timestamp: daysAgoIso(0, 9, 15, refDate),
      serialCode: 'FLW-2026-0101',
    },
    {
      id: 'tx-p-02',
      workspace: 'personal',
      type: 'expense',
      amountMinor: 88_000,
      walletId: 'w-p-gcash',
      categoryId: 'cat-p-food',
      merchant: 'Manam Comfort Filipino',
      note: 'Lunch table for two',
      timestamp: daysAgoIso(0, 12, 35, refDate),
      serialCode: 'FLW-2026-0102',
    },
    {
      id: 'tx-p-03',
      workspace: 'personal',
      type: 'expense',
      amountMinor: 345_000,
      walletId: 'w-p-bank',
      categoryId: 'cat-p-food',
      merchant: 'The Marketplace',
      note: 'Weekly produce and pantry groceries',
      timestamp: daysAgoIso(1, 18, 10, refDate),
      serialCode: 'FLW-2026-0103',
    },
    {
      id: 'tx-p-04',
      workspace: 'personal',
      type: 'expense',
      amountMinor: 185_000,
      walletId: 'w-p-card',
      categoryId: 'cat-p-gas',
      merchant: 'Shell SLEX',
      note: 'Full tank unleaded refill',
      timestamp: daysAgoIso(1, 15, 20, refDate),
      serialCode: 'FLW-2026-0104',
    },
    // Note: daysAgo(2) intentionally has 0 outflows for a Calm Day
    {
      id: 'tx-p-05',
      workspace: 'personal',
      type: 'income',
      amountMinor: 3_200_000,
      walletId: 'w-p-bank',
      categoryId: 'cat-p-payday',
      merchant: 'Studio Payroll',
      note: 'Semi-monthly salary deposit',
      timestamp: daysAgoIso(3, 9, 0, refDate),
      serialCode: 'FLW-2026-0105',
    },
    {
      id: 'tx-p-06',
      workspace: 'personal',
      type: 'transfer',
      amountMinor: 500_000,
      walletId: 'w-p-bank',
      toWalletId: 'w-p-gcash',
      categoryId: 'cat-p-savings',
      merchant: 'GCash Top-up',
      note: 'Weekly pocket allowance transfer',
      timestamp: daysAgoIso(3, 9, 30, refDate),
      serialCode: 'FLW-2026-0106',
    },
    {
      id: 'tx-p-07',
      workspace: 'personal',
      type: 'expense',
      amountMinor: 175_000,
      walletId: 'w-p-cash',
      categoryId: 'cat-p-food',
      merchant: 'Mendokoro Ramenba',
      note: 'Dinner ramen and gyoza',
      timestamp: daysAgoIso(4, 19, 20, refDate),
      serialCode: 'FLW-2026-0107',
    },
    {
      id: 'tx-p-08',
      workspace: 'personal',
      type: 'expense',
      amountMinor: 42_000,
      walletId: 'w-p-gcash',
      categoryId: 'cat-p-transport',
      merchant: 'GrabCar',
      note: 'Morning ride into Makati',
      timestamp: daysAgoIso(5, 8, 40, refDate),
      serialCode: 'FLW-2026-0108',
    },
    {
      id: 'tx-p-09',
      workspace: 'personal',
      type: 'expense',
      amountMinor: 425_000,
      walletId: 'w-p-bank',
      categoryId: 'cat-p-bills',
      merchant: 'Meralco and Converge',
      note: 'Monthly power and fiber internet',
      timestamp: daysAgoIso(6, 10, 15, refDate),
      serialCode: 'FLW-2026-0109',
    },
    {
      id: 'tx-p-10',
      workspace: 'personal',
      type: 'expense',
      amountMinor: 100_000,
      walletId: 'w-p-cash',
      categoryId: 'cat-p-transport',
      merchant: 'Autosweep RFID',
      note: 'Expressway toll reload',
      timestamp: daysAgoIso(6, 17, 45, refDate),
      serialCode: 'FLW-2026-0110',
    },

    // Business transactions (Top 4 expenses are the exact ₱3,300.00 Select-to-Summary demo)
    {
      id: 'tx-b-01',
      workspace: 'business',
      type: 'expense',
      amountMinor: 100_000,
      walletId: 'w-b-operating',
      categoryId: 'cat-b-construction',
      merchant: 'Wilcon Depot',
      note: 'Site phase 2 framing supplies',
      timestamp: daysAgoIso(0, 10, 15, refDate),
      tags: ['phase-2'],
      serialCode: 'FLW-BIZ-2026-0201',
    },
    {
      id: 'tx-b-02',
      workspace: 'business',
      type: 'expense',
      amountMinor: 100_000,
      walletId: 'w-b-ewallet',
      categoryId: 'cat-b-food',
      merchant: 'Crew Catering',
      note: 'Site crew lunch boxes',
      timestamp: daysAgoIso(0, 12, 40, refDate),
      tags: ['phase-2'],
      serialCode: 'FLW-BIZ-2026-0202',
    },
    {
      id: 'tx-b-03',
      workspace: 'business',
      type: 'expense',
      amountMinor: 100_000,
      walletId: 'w-b-operating',
      categoryId: 'cat-b-transport',
      merchant: 'Metro Fleet Van',
      note: 'Equipment and crew transport',
      timestamp: daysAgoIso(1, 16, 20, refDate),
      tags: ['phase-2'],
      serialCode: 'FLW-BIZ-2026-0203',
    },
    {
      id: 'tx-b-04',
      workspace: 'business',
      type: 'expense',
      amountMinor: 30_000,
      walletId: 'w-b-petty',
      categoryId: 'cat-b-gas',
      merchant: 'Petron Fleet Station',
      note: 'Delivery van and generator fuel',
      timestamp: daysAgoIso(1, 8, 5, refDate),
      tags: ['phase-2'],
      serialCode: 'FLW-BIZ-2026-0204',
    },
    {
      id: 'tx-b-05',
      workspace: 'business',
      type: 'income',
      amountMinor: 8_500_000,
      walletId: 'w-b-operating',
      categoryId: 'cat-b-clients',
      merchant: 'Northgate Remodel',
      note: 'Milestone 2 progress billing',
      timestamp: daysAgoIso(2, 14, 0, refDate),
      serialCode: 'FLW-BIZ-2026-0205',
    },
    {
      id: 'tx-b-06',
      workspace: 'business',
      type: 'expense',
      amountMinor: 1_850_000,
      walletId: 'w-b-operating',
      categoryId: 'cat-b-materials',
      merchant: 'Pacific Hardware',
      note: 'Cement, lumber, and rebar batch',
      timestamp: daysAgoIso(3, 11, 30, refDate),
      serialCode: 'FLW-BIZ-2026-0206',
    },
    {
      id: 'tx-b-07',
      workspace: 'business',
      type: 'expense',
      amountMinor: 320_000,
      walletId: 'w-b-ewallet',
      categoryId: 'cat-b-logistics',
      merchant: 'Lalamove Freight',
      note: 'Pallet delivery to project site',
      timestamp: daysAgoIso(4, 9, 45, refDate),
      serialCode: 'FLW-BIZ-2026-0207',
    },
    {
      id: 'tx-b-08',
      workspace: 'business',
      type: 'transfer',
      amountMinor: 1_500_000,
      walletId: 'w-b-operating',
      toWalletId: 'w-b-reserve',
      categoryId: 'cat-b-materials',
      merchant: 'Reserve Vault',
      note: 'Set aside reserve from milestone payment',
      timestamp: daysAgoIso(5, 15, 10, refDate),
      serialCode: 'FLW-BIZ-2026-0208',
    },
    {
      id: 'tx-b-09',
      workspace: 'business',
      type: 'income',
      amountMinor: 4_200_000,
      walletId: 'w-b-operating',
      categoryId: 'cat-b-clients',
      merchant: 'Ortigas Studio Fit-out',
      note: 'Design and site prep retainer',
      timestamp: daysAgoIso(6, 10, 20, refDate),
      serialCode: 'FLW-BIZ-2026-0209',
    },
  ];

  const guards: BudgetGuard[] = [
    // Personal Flow Guards (Food is ₱6,080 / ₱8,000 = 76% cozy)
    {
      id: 'guard-p-food',
      workspace: 'personal',
      categoryId: 'cat-p-food',
      limitMinor: 800_000,
      period: 'monthly',
    },
    {
      id: 'guard-p-transport',
      workspace: 'personal',
      categoryId: 'cat-p-transport',
      limitMinor: 300_000,
      period: 'monthly',
    },
    {
      id: 'guard-p-gas',
      workspace: 'personal',
      categoryId: 'cat-p-gas',
      limitMinor: 400_000,
      period: 'monthly',
    },

    // Business Flow Guards
    {
      id: 'guard-b-construction',
      workspace: 'business',
      categoryId: 'cat-b-construction',
      limitMinor: 500_000,
      period: 'monthly',
    },
    {
      id: 'guard-b-materials',
      workspace: 'business',
      categoryId: 'cat-b-materials',
      limitMinor: 2_400_000,
      period: 'monthly',
    },
    {
      id: 'guard-b-logistics',
      workspace: 'business',
      categoryId: 'cat-b-logistics',
      limitMinor: 600_000,
      period: 'monthly',
    },
  ];

  const goals: SavingsGoal[] = [
    // Personal Savings Pots
    {
      id: 'goal-p-emergency',
      workspace: 'personal',
      name: 'Emergency Fund',
      targetMinor: 12_000_000,
      savedMinor: 6_500_000,
      icon: 'piggy-bank',
      swatch: 'sage',
    },
    {
      id: 'goal-p-japan',
      workspace: 'personal',
      name: 'Japan Trip',
      targetMinor: 8_000_000,
      savedMinor: 6_000_000,
      icon: 'sparkles',
      swatch: 'aqua',
    },
    {
      id: 'goal-p-desk',
      workspace: 'personal',
      name: 'Desk Setup',
      targetMinor: 2_500_000,
      savedMinor: 2_500_000,
      icon: 'home',
      swatch: 'ochre',
    },

    // Business Savings Pots
    {
      id: 'goal-b-reserve',
      workspace: 'business',
      name: 'Project Reserve',
      targetMinor: 10_000_000,
      savedMinor: 6_500_000,
      icon: 'building-2',
      swatch: 'slate',
    },
    {
      id: 'goal-b-tax',
      workspace: 'business',
      name: 'Quarterly Tax Buffer',
      targetMinor: 4_000_000,
      savedMinor: 3_000_000,
      icon: 'briefcase',
      swatch: 'sage',
    },
  ];

  return {
    version: 1,
    activeWorkspace: 'personal',
    businesses: createSeedBusinesses(),
    activeBusinessId: SITEWORKS_BUSINESS_ID,
    preferences: {
      currency: DEFAULT_CURRENCY,
      theme: 'default',
      privacyEnabled: false,
      privacyStyle: 'blur',
      onboarded: true,
      demoMode: true,
    },
    mascotPrefs: {
      defaultSuitId: DEFAULT_SUIT_ID,
      appIconId: DEFAULT_SUIT_ID,
      autoTailor: true,
      boopCount: 0,
      fishColor: DEFAULT_FISH_COLOR,
      suitColor: DEFAULT_SUIT_COLOR,
    },
    wallets: [...stampBusiness(wallets, SITEWORKS_BUSINESS_ID), ...kiosk.wallets],
    categories: [...categories, ...kiosk.categories],
    transactions: [...stampBusiness(transactions, SITEWORKS_BUSINESS_ID), ...kiosk.transactions],
    guards: [...stampBusiness(guards, SITEWORKS_BUSINESS_ID), ...kiosk.guards],
    goals: [...stampBusiness(goals, SITEWORKS_BUSINESS_ID), ...kiosk.goals],
  };
}

export interface FreshSetupOptions {
  businessName?: string;
  theme?: ThemeMode;
  fishName?: string;
  fishColor?: FishColorId;
  suitColor?: SuitColorId;
}

/**
 * Brand-new first-launch snapshot with ZERO demo data, ZERO wallets, ZERO transactions,
 * and `onboarded: false` so every first-time user starts from scratch:
 * Intro -> Onboarding -> Setup -> Home.
 */
export function createBlankInitialSnapshot(): FlowSnapshot {
  return {
    version: 1,
    activeWorkspace: 'personal',
    businesses: [],
    activeBusinessId: '',
    preferences: {
      currency: DEFAULT_CURRENCY,
      theme: 'default',
      privacyEnabled: false,
      privacyStyle: 'blur',
      onboarded: false,
      demoMode: false,
    },
    mascotPrefs: {
      defaultSuitId: DEFAULT_SUIT_ID,
      appIconId: DEFAULT_SUIT_ID,
      autoTailor: true,
      boopCount: 0,
      fishColor: DEFAULT_FISH_COLOR,
      suitColor: DEFAULT_SUIT_COLOR,
    },
    wallets: [],
    categories: [],
    transactions: [],
    guards: [],
    goals: [],
    aquarium: createDefaultAquariumState(),
  };
}

export function createFreshSnapshot(
  currency: CurrencyCode,
  workspace: WorkspaceScope,
  walletName: string,
  initialMinor: number,
  options?: FreshSetupOptions,
): FlowSnapshot {
  const cleanName = walletName.trim() || (workspace === 'business' ? 'Operating Bank' : 'Everyday Wallet');
  const otherWorkspace: WorkspaceScope = workspace === 'personal' ? 'business' : 'personal';
  const cleanBizName = options?.businessName?.trim() || 'My business';
  const theme = normalizeTheme(options?.theme ?? 'default');
  const cleanFishName = options?.fishName?.trim().slice(0, 22) || 'Flow';
  const fishColor = normalizeFishColor(options?.fishColor);
  const suitColor = normalizeSuitColor(options?.suitColor);

  const primaryWallet: Wallet = {
    id: `w-${workspace === 'business' ? 'b' : 'p'}-main`,
    workspace,
    name: cleanName,
    type: workspace === 'business' ? 'business-operating' : 'bank',
    finish: 'slate',
    initialBalanceMinor: Number.isFinite(initialMinor) ? Math.round(initialMinor) : 0,
    isDefault: true,
  };

  const secondaryWallet: Wallet = {
    id: `w-${otherWorkspace === 'business' ? 'b' : 'p'}-main`,
    workspace: otherWorkspace,
    name: otherWorkspace === 'business' ? 'Operating Bank' : 'Everyday Wallet',
    type: otherWorkspace === 'business' ? 'business-operating' : 'bank',
    finish: 'slate',
    initialBalanceMinor: 0,
    isDefault: true,
  };

  const baseAquarium = createDefaultAquariumState();
  baseAquarium.fish[0] = {
    ...baseAquarium.fish[0],
    name: cleanFishName,
  };

  return {
    version: 1,
    activeWorkspace: workspace,
    businesses: [{ id: FRESH_BUSINESS_ID, name: cleanBizName, swatch: 'slate' }],
    activeBusinessId: FRESH_BUSINESS_ID,
    preferences: {
      currency,
      theme,
      privacyEnabled: false,
      privacyStyle: 'blur',
      onboarded: true,
      demoMode: false,
    },
    mascotPrefs: {
      defaultSuitId: DEFAULT_SUIT_ID,
      appIconId: DEFAULT_SUIT_ID,
      autoTailor: true,
      boopCount: 0,
      fishColor,
      suitColor,
    },
    wallets: stampBusiness([primaryWallet, secondaryWallet], FRESH_BUSINESS_ID),
    categories: createDefaultCategories(FRESH_BUSINESS_ID),
    transactions: [],
    guards: [],
    goals: [],
    aquarium: baseAquarium,
  };
}

const ALL_SWATCHES: CategorySwatch[] = [
  'terracotta',
  'ochre',
  'sage',
  'aqua',
  'slate',
  'brick',
  'stone',
  'indigo',
];

export function isCategorySwatch(value: unknown): value is CategorySwatch {
  return typeof value === 'string' && (ALL_SWATCHES as string[]).includes(value);
}

export type RawFlowSnapshot = Omit<Partial<FlowSnapshot>, 'preferences' | 'mascotPrefs'> & {
  preferences?: Partial<Omit<UserPreferences, 'theme'>> & { theme?: string };
  mascotPrefs?: Partial<
    Omit<MascotPreferences, 'defaultSuitId' | 'appIconId' | 'fishColor' | 'suitColor'>
  > & {
    defaultSuitId?: string;
    appIconId?: string;
    fishColor?: string;
    suitColor?: string;
  };
};

export function normalizeTheme(theme: unknown): ThemeMode {
  return theme === 'monochrome' ? 'monochrome' : 'default';
}

function normalizeSuitId(suitId: unknown): SuitId {
  return typeof suitId === 'string' && suitId in SUIT_CATALOG
    ? (suitId as SuitId)
    : DEFAULT_SUIT_ID;
}

function normalizeFishColor(color: unknown): FishColorId {
  return typeof color === 'string' && color in FISH_COLOR_CATALOG
    ? (color as FishColorId)
    : DEFAULT_FISH_COLOR;
}

function normalizeSuitColor(color: unknown): SuitColorId {
  return typeof color === 'string' && color in SUIT_COLOR_CATALOG
    ? (color as SuitColorId)
    : DEFAULT_SUIT_COLOR;
}

function normalizeCurrency(currency: unknown): CurrencyCode {
  return typeof currency === 'string' && currency in CURRENCIES
    ? (currency as CurrencyCode)
    : DEFAULT_CURRENCY;
}

const MAX_LOGO_DATA_URL_LENGTH = 260_000;

export function sanitizeLogoDataUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_LOGO_DATA_URL_LENGTH) return undefined;
  if (!/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

/**
 * Migration helper. Accepts any previously saved snapshot (including ones saved before
 * multi-business support or using legacy 'light' | 'dark' themes) and returns one that
 * always has valid ThemeMode ('default' | 'monochrome'), valid SuitIds, `businesses`,
 * a valid `activeBusinessId`, and a businessId stamped on every Business record.
 * Personal records are never given a businessId. Pure: does not mutate the input.
 */
export function normalizeSnapshot(raw: RawFlowSnapshot): FlowSnapshot {
  const wallets = Array.isArray(raw.wallets) ? raw.wallets : [];
  const categories = Array.isArray(raw.categories) ? raw.categories : [];
  const transactions = Array.isArray(raw.transactions) ? raw.transactions : [];
  const guards = Array.isArray(raw.guards) ? raw.guards : [];
  const goals = Array.isArray(raw.goals) ? raw.goals : [];

  const rawPrefs = raw.preferences;
  const preferences: UserPreferences = {
    currency: normalizeCurrency(rawPrefs?.currency),
    theme: normalizeTheme(rawPrefs?.theme),
    privacyEnabled: Boolean(rawPrefs?.privacyEnabled),
    privacyStyle: rawPrefs?.privacyStyle === 'dots' ? 'dots' : 'blur',
    onboarded: typeof rawPrefs?.onboarded === 'boolean' ? rawPrefs.onboarded : true,
    demoMode: typeof rawPrefs?.demoMode === 'boolean' ? rawPrefs.demoMode : false,
  };

  const rawMascot = raw.mascotPrefs;
  const mascotPrefs: MascotPreferences = {
    defaultSuitId: normalizeSuitId(rawMascot?.defaultSuitId),
    appIconId: normalizeSuitId(rawMascot?.appIconId),
    autoTailor: typeof rawMascot?.autoTailor === 'boolean' ? rawMascot.autoTailor : true,
    boopCount:
      typeof rawMascot?.boopCount === 'number' && Number.isFinite(rawMascot.boopCount)
        ? Math.max(0, Math.round(rawMascot.boopCount))
        : 0,
    fishColor: normalizeFishColor(rawMascot?.fishColor),
    suitColor: normalizeSuitColor(rawMascot?.suitColor),
  };

  const hasExplicitBusinessesArray = Array.isArray(raw.businesses);
  let businesses: BusinessProfile[] = hasExplicitBusinessesArray
    ? (raw.businesses as BusinessProfile[]).filter(
        (biz) =>
          biz && typeof biz.id === 'string' && biz.id.length > 0 && typeof biz.name === 'string',
      )
    : [];
  let legacyDemo = false;

  const isBlankPreOnboarding =
    !preferences.onboarded &&
    businesses.length === 0 &&
    wallets.length === 0 &&
    transactions.length === 0;

  // Only backfill a default business for genuine pre-multi-business legacy snapshots
  // (where `businesses` was not an array yet). If the user explicitly deleted all
  // businesses (`businesses: []`), respect that empty array on reload.
  if (!hasExplicitBusinessesArray && businesses.length === 0 && !isBlankPreOnboarding) {
    legacyDemo = preferences.demoMode;
    businesses = legacyDemo
      ? [createSeedBusinesses()[0]]
      : [{ id: FRESH_BUSINESS_ID, name: 'My business', swatch: 'slate' }];
  }

  businesses = businesses.map((biz) => {
    const cleanLogo = sanitizeLogoDataUrl(biz.logoDataUrl);
    return {
      id: biz.id,
      name: biz.name.trim() || 'Business',
      swatch: isCategorySwatch(biz.swatch) ? biz.swatch : 'slate',
      ...(cleanLogo ? { logoDataUrl: cleanLogo } : {}),
    };
  });

  const defaultId = businesses[0]?.id ?? '';
  const stamp = <T extends { workspace: WorkspaceScope; businessId?: string }>(items: T[]): T[] =>
    items.map((item) => {
      if (item.workspace !== 'business') {
        if (item.businessId === undefined) return item;
        const copy = { ...item };
        delete copy.businessId;
        return copy;
      }
      return item.businessId ? item : { ...item, businessId: defaultId };
    });

  let nextWallets = stamp(wallets);
  let nextCategories = stamp(categories);
  let nextTransactions = stamp(transactions);
  let nextGuards = stamp(guards);
  let nextGoals = stamp(goals);

  // Older demo saves gain the second demo business so the switcher has something to show.
  if (legacyDemo && !businesses.some((biz) => biz.id === KIOSK_BUSINESS_ID)) {
    const kiosk = createKioskSeed();
    businesses = [...businesses, createSeedBusinesses()[1]];
    const hasId = <T extends { id: string }>(list: T[], id: string) =>
      list.some((item) => item.id === id);
    nextWallets = [...nextWallets, ...kiosk.wallets.filter((w) => !hasId(nextWallets, w.id))];
    nextCategories = [
      ...nextCategories,
      ...kiosk.categories.filter((c) => !hasId(nextCategories, c.id)),
    ];
    nextTransactions = [
      ...nextTransactions,
      ...kiosk.transactions.filter((t) => !hasId(nextTransactions, t.id)),
    ];
    nextGuards = [...nextGuards, ...kiosk.guards.filter((g) => !hasId(nextGuards, g.id))];
    nextGoals = [...nextGoals, ...kiosk.goals.filter((g) => !hasId(nextGoals, g.id))];
  }

  const activeBusinessId =
    typeof raw.activeBusinessId === 'string' &&
    businesses.some((biz) => biz.id === raw.activeBusinessId)
      ? raw.activeBusinessId
      : defaultId;

  const activeWorkspace: WorkspaceScope =
    raw.activeWorkspace === 'business' ? 'business' : 'personal';

  const rawAquarium = raw.aquarium;
  const aquarium =
    rawAquarium && Array.isArray(rawAquarium.fish) && rawAquarium.fish.length > 0
      ? {
          fish: rawAquarium.fish
            .filter((f) => f && typeof f.id === 'string' && typeof f.name === 'string')
            .map((f) => ({
              id: f.id,
              name: f.name.trim().slice(0, 22) || 'Flow',
              suitId: normalizeSuitId(f.suitId),
              hunger:
                typeof f.hunger === 'number' && Number.isFinite(f.hunger)
                  ? Math.max(0, Math.min(100, Math.round(f.hunger)))
                  : 74,
              happiness:
                typeof f.happiness === 'number' && Number.isFinite(f.happiness)
                  ? Math.max(0, Math.min(100, Math.round(f.happiness)))
                  : 80,
              feedsCount:
                typeof f.feedsCount === 'number' && Number.isFinite(f.feedsCount)
                  ? Math.max(0, Math.round(f.feedsCount))
                  : 0,
              spawnedAt: typeof f.spawnedAt === 'string' ? f.spawnedAt : new Date().toISOString(),
            })),
          totalFeeds:
            typeof rawAquarium.totalFeeds === 'number' && Number.isFinite(rawAquarium.totalFeeds)
              ? Math.max(0, Math.round(rawAquarium.totalFeeds))
              : 0,
          ...(typeof rawAquarium.lastFedAt === 'string' ? { lastFedAt: rawAquarium.lastFedAt } : {}),
        }
      : undefined;

  return {
    version: 1,
    activeWorkspace,
    businesses,
    activeBusinessId,
    preferences,
    mascotPrefs,
    wallets: nextWallets,
    categories: nextCategories,
    transactions: nextTransactions,
    guards: nextGuards,
    goals: nextGoals,
    ...(aquarium ? { aquarium } : {}),
  };
}
