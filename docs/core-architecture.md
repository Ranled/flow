# FLOW — Expo-Portable Core Data & Architecture Spec

> **Goal:** Ship a fast, local-first **React + Vite + TypeScript Web MVP** today with a 100% pure TypeScript `src/core/` layer that moves cleanly into **Expo (React Native)** with **zero rewrite** of types, ledger math, workspace isolation, Select-to-Summary aggregation, budget water-level math, mascot mood resolution, or backup schemas.

---

## 1. Folder Separation: React Web MVP → Expo Later

### 1.1 Module Boundary Map

```text
src/
├── core/                           # 100% PURE TypeScript (Zero DOM, Zero React UI, Zero window/localStorage)
│   ├── types/
│   │   ├── primitives.ts           # Branded IDs, MinorUnits, CurrencyCode, LocalDateKey, WorkspaceScope
│   │   ├── domain.ts               # Wallet, Category, Transaction, BudgetGuard, SavingsGoal
│   │   ├── summary.ts              # CustomSummaryInput, CustomSummary, group & line-item types
│   │   ├── mascot.ts               # CoreSuitId, SuitId, MascotMood, MascotPreferences, MascotResolvedState
│   │   └── state.ts                # AppPreferences, FlowPersistedData, FlowPersistedSnapshot, CoreValidationError
│   ├── math/
│   │   ├── money.ts                # Integer minor-unit math, CURRENCY_META, formatMoneyParts(), parseMoneyInput()
│   │   ├── dates.ts                # LocalDateKey ("YYYY-MM-DD"), period bounds, day spans, relative labels
│   │   ├── ledger.ts               # Derived wallet balances, liquid total, safe-to-spend, day grouping
│   │   └── budgetMath.ts           # Water-level fill ratios, tide levels (calm/cozy/brim), gentle rebalance
│   ├── engines/
│   │   ├── summaryEngine.ts        # Select-to-Summary aggregator + plain-English takeaway generator
│   │   ├── mascotEngine.ts         # Deterministic mood state machine, Auto-Tailor suit resolver, unlock checks
│   │   ├── mascotCopy.ts           # Zero-shame copy bank (populated from docs/mascot-playbook.md)
│   │   └── insightsEngine.ts       # Where / When / How period analytics
│   ├── storage/
│   │   ├── StorageAdapter.ts       # Async persistence contract + platform adapter interfaces
│   │   ├── migrations.ts           # Schema v1 -> vN migrator & referential integrity validator
│   │   └── memoryAdapter.ts        # In-memory StorageAdapter for Vitest unit tests
│   ├── export/
│   │   ├── jsonBackup.ts           # FlowBackupFileV1 serializer, checksum & safe parser/validator
│   │   └── csvExport.ts            # RFC 4180 + formula-safe CSV exporter (full ledger or CustomSummary)
│   ├── seed/
│   │   └── demoSeed.ts             # Clean Personal + Business demo dataset
│   └── store/
│       ├── createFlowStore.ts      # Platform-agnostic Zustand store factory (takes StorageAdapter)
│       └── selectors.ts            # Strict workspace-scoped memoizable selectors
│
├── adapters/                       # Thin platform glue (ONLY folder swapped when moving Web -> Expo)
│   ├── web/
│   │   ├── localStorageAdapter.ts  # MVP default StorageAdapter (debounced atomic write + quota guard)
│   │   ├── indexedDbAdapter.ts     # Upgrade path for >5MB ledgers / future receipt attachments
│   │   ├── webExportAdapter.ts     # Blob download, html-to-image PNG, dynamic favicon/app-icon swap
│   │   └── webHapticsAdapter.ts    # Lightweight navigator.vibrate / no-op fallback
│   └── expo/                       # Drop-in mobile implementations (Phase 4)
│       ├── asyncStorageAdapter.ts  # @react-native-async-storage/async-storage
│       ├── expoSqliteAdapter.ts    # expo-sqlite relational driver for 100k+ logs
│       ├── expoExportAdapter.ts    # expo-file-system + expo-sharing + react-native-view-shot
│       └── expoHapticsAdapter.ts   # expo-haptics tactile impacts
│
└── ui/                             # React Web MVP views ONLY (replaced by Expo Router screens later)
    ├── styles/tokens.css           # Exact OKLCH tokens from docs/design-system.md
    ├── shell/                      # BottomDock, DesktopRail, WorkspaceSwitcher, PrivacyShield
    ├── components/                 # MoneyAmount, MascotMedallion, WaterVessel, WalletCard, BottomSheet
    └── routes/                     # Web routes mapped 1:1 to Expo Router (app/)
```

### 1.2 Hard Portability Rules (Enforce via ESLint `no-restricted-imports`)

1. **`src/core/**` imports nothing outside `src/core/**` and pure packages (`zustand`).** No `react-dom`, no `src/ui/**`, no `src/adapters/web/**`, no `window`, `document`, `localStorage`, or `navigator`.
2. **Integer minor units everywhere.** Never store or sum floating-point currency values (`$14.50` = `1450`). Eliminates IEEE-754 drift identically across V8, JavaScriptCore, and Hermes.
3. **Explicit clock & ID injection.** Pure engines accept `nowIso: IsoDateTimeString` and `localToday: LocalDateKey` as parameters instead of calling `new Date()` internally — making unit tests, timezone safety, and demo dates deterministic.
4. **Async `StorageAdapter` from commit 1.** Even though Web `localStorage` is synchronous, IndexedDB, `AsyncStorage`, and `expo-sqlite` are async. Keeping the interface `Promise`-based avoids any store refactor later.
5. **UI-agnostic outputs.** `money.ts` returns structured display parts (`symbol`, `integerPart`, `decimalPart`); `mascotEngine.ts` returns `{ suitId, moodId, assetKey, line, bubbleCount }`; `budgetMath.ts` returns `clampedFillRatio` (`0..1`) + `tideLevel`. Web and React Native render their own primitives from the exact same view-models.

---

## 2. Complete TypeScript Data Interfaces (`src/core/types/`)

### 2.1 Primitives & Strict Workspace Isolation (`primitives.ts`)

```ts
export type WorkspaceScope = 'personal' | 'business';

export type WalletId = string;
export type CategoryId = string;
export type TransactionId = string;
export type BudgetId = string;
export type GoalId = string;
export type SummaryId = string;

/** Safe integer in smallest currency unit (e.g., 100000 = $1,000.00; 1500 = ¥1,500). */
export type MinorUnits = number;

/** UTC ISO-8601 timestamp (e.g., "2026-04-14T08:05:00.000Z"). */
export type IsoDateTimeString = string;

/** User's local calendar date at log time ("YYYY-MM-DD"). Prevents timezone day-shift bugs. */
export type LocalDateKey = `${number}-${number}-${number}`;

export type CurrencyCode =
  | 'USD' | 'PHP' | 'EUR' | 'GBP' | 'JPY'
  | 'SGD' | 'AUD' | 'CAD' | 'KRW' | 'IDR' | 'VND'
  | (string & {});

/** Exact 8 calm stationery swatches calibrated for Light & Dark OKLCH in docs/design-system.md. */
export type CategorySwatchToken =
  | 'koi-terracotta'
  | 'bubble-aqua'
  | 'tailored-slate'
  | 'camel-ochre'
  | 'botanical-sage'
  | 'warm-brick'
  | 'indigo-ink'
  | 'warm-stone';

/** Rounded-stroke SVG icon keys (Lucide / Phosphor semantic names — never OS emojis). */
export type IconToken =
  | 'utensils' | 'coffee' | 'car' | 'fuel' | 'hammer' | 'wrench' | 'box' | 'truck'
  | 'shopping-bag' | 'home' | 'briefcase' | 'building' | 'receipt' | 'wallet'
  | 'landmark' | 'smartphone' | 'credit-card' | 'piggy-bank' | 'heart'
  | 'plane' | 'zap' | 'sparkles' | 'users' | 'file-text' | 'tag';
```

**Workspace Isolation Invariants (Enforced in Store & Selectors):**
1. Every ledger entity (`Wallet`, `Category`, `Transaction`, `BudgetGuard`, `SavingsGoal`, `SavedSummary`) carries a mandatory immutable `workspace: WorkspaceScope`.
2. **Zero cross-workspace references:** Creating or updating a `Transaction` verifies `wallet.workspace === tx.workspace`, `toWallet?.workspace === tx.workspace`, `category?.workspace === tx.workspace`, and `goal?.workspace === tx.workspace`. Violations reject with `CoreValidationError('WORKSPACE_MISMATCH')`.
3. **Scoped selectors only:** Views never read raw arrays on store state; every selector filters strictly by `state.activeWorkspace` (or an explicit `workspace` arg).
4. **Clean switch reset:** Calling `setActiveWorkspace(next)` immediately clears `selectedTransactionIds` and exits Select Mode so Personal and Business logs can never be combined into one `CustomSummary`.
5. **Cross-scope transfers are disallowed:** Moving owner pay from Business to Personal is recorded cleanly as a Business `expense` (e.g., *Owner Draw*) and a Personal `income` (e.g., *Paycheck / Draw*), preserving clean bookkeeping in both ledgers.

---

### 2.2 Domain Entities (`domain.ts`)

```ts
export type WalletKind =
  | 'cash'
  | 'bank'
  | 'e-wallet'
  | 'credit'
  | 'business-operating'
  | 'savings-vault';

export type WalletFinish =
  | 'linen-pearl'    // Cash
  | 'slate-navy'     // Bank / Business Operating
  | 'bubble-aqua'    // E-Wallet
  | 'warm-charcoal'  // Credit
  | 'camel-leather'  // Business Operating / Warm Vault
  | 'sage-vault';    // Savings Vault

export interface Wallet {
  readonly id: WalletId;
  readonly workspace: WorkspaceScope;
  name: string;
  kind: WalletKind;
  currency: CurrencyCode;
  /** Starting balance when created; current balance is derived deterministically from ledger. */
  openingBalanceMinor: MinorUnits;
  /** Optional credit limit when kind === 'credit' (enables calm utilization bar). */
  creditLimitMinor?: MinorUnits | null;
  /** Optional last 4 digits shown in IBM Plex Mono ("•••• 4821"). Never full card numbers. */
  last4?: string | null;
  finish: WalletFinish;
  icon: IconToken;
  includeInLiquidTotal: boolean;
  includeInSafeToSpend: boolean;
  isDefault: boolean;
  archived: boolean;
  sortOrder: number;
  readonly createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
}

export type CategoryKind = 'expense' | 'income' | 'both';

export interface Category {
  readonly id: CategoryId;
  readonly workspace: WorkspaceScope;
  /** User-creatable label, e.g., "Construction", "Food", "Transportation", "Gas". */
  name: string;
  kind: CategoryKind;
  icon: IconToken;
  swatch: CategorySwatchToken;
  isSystemDefault: boolean;
  archived: boolean;
  sortOrder: number;
  readonly createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
}

export type TransactionType = 'expense' | 'income' | 'transfer';

export interface Transaction {
  readonly id: TransactionId;
  /** Stationery receipt stamp rendered in IBM Plex Mono (e.g., "FLW-2026-0412" / "FLW-BIZ-2026-0412"). */
  readonly serialCode: string;
  readonly workspace: WorkspaceScope;
  type: TransactionType;
  /** Always a positive safe integer (> 0). Direction is defined by `type`. */
  amountMinor: MinorUnits;
  currency: CurrencyCode;

  // --- HOW (Wallet / Payment Source) ---
  /** Source wallet for `expense` & `transfer`; destination wallet for `income`. */
  walletId: WalletId;
  /** Required (and !== walletId, same workspace) when type === 'transfer'; null otherwise. */
  toWalletId: WalletId | null;
  /** Optional SavingsGoal link when topping up or withdrawing a Savings Pot. */
  goalId: GoalId | null;

  // --- WHERE (Category & Merchant / Place) ---
  /** Required for `expense` and `income`; null for `transfer`. */
  categoryId: CategoryId | null;
  /** Merchant or place ("Hardware supply", "Shell Station", "Blue Bottle"). May be "" on 3-sec log. */
  merchant: string;

  // --- WHAT (Item detail & tags) ---
  /** Specific item or context ("Cement & rebar", "Team lunch", "Fuel refill"). */
  note: string;
  /** Normalized lowercase tags without leading "#" (e.g., ["site-a", "reimbursable"]). */
  tags: readonly string[];

  // --- WHEN (Instant + Local Calendar Anchor) ---
  timestamp: IsoDateTimeString;
  localDate: LocalDateKey;

  /** True for manual balance adjustments; updates wallet balance without skewing insights/guards. */
  isReconciliation?: boolean;
  readonly createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
}

export type BudgetPeriod = 'weekly' | 'monthly';
export type WaterTideLevel = 'calm' | 'cozy' | 'brim';

export interface BudgetGuard {
  readonly id: BudgetId;
  readonly workspace: WorkspaceScope;
  /** Category being guarded, or null for an overall workspace spend guard. */
  categoryId: CategoryId | null;
  name: string;
  limitMinor: MinorUnits;
  currency: CurrencyCode;
  period: BudgetPeriod;
  rolloverUnused: boolean;
  archived: boolean;
  readonly createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
}

export type GoalMilestone = 0 | 25 | 50 | 75 | 100;

export interface SavingsGoal {
  readonly id: GoalId;
  readonly workspace: WorkspaceScope;
  name: string;
  targetMinor: MinorUnits;
  savedMinor: MinorUnits;
  currency: CurrencyCode;
  linkedWalletId: WalletId | null;
  icon: IconToken;
  swatch: CategorySwatchToken;
  targetDate: LocalDateKey | null;
  /** Prevents re-firing celebration animation for already-celebrated quarter milestones. */
  celebratedMilestones: readonly GoalMilestone[];
  archived: boolean;
  readonly createdAt: IsoDateTimeString;
  updatedAt: IsoDateTimeString;
}
```

---

### 2.3 Select-to-Summary Interfaces (`summary.ts`)

```ts
export type SummaryDensity = 'auto' | 'compact' | 'full';
export type SummaryPrivacyMode = 'exact' | 'blurred' | 'ratios-only';
export type SummaryHeadlineKind = 'expense' | 'income' | 'transfer' | 'mixed';

export interface CustomSummaryInput {
  workspace: WorkspaceScope;
  transactionIds: readonly TransactionId[];
  /** Editable header; defaults to "Selected flows" (Personal) or "Business expense summary" (Business). */
  title?: string;
  /** Optional one-tap suit override in the summary preview bar. */
  suitOverride?: SuitId | null;
  density?: SummaryDensity;
  privacyMode?: SummaryPrivacyMode;
  nowIso: IsoDateTimeString;
}

export interface CustomSummaryDateSpan {
  startTimestamp: IsoDateTimeString;
  endTimestamp: IsoDateTimeString;
  startDate: LocalDateKey;
  endDate: LocalDateKey;
  /** Inclusive calendar day count (>= 1). */
  dayCount: number;
  /** Human-readable range: "Apr 12 – Apr 14, 2026" or "Apr 14, 2026". */
  formattedRange: string;
}

export interface CustomSummaryCategoryGroup {
  categoryId: CategoryId | null;
  categoryName: string;
  swatch: CategorySwatchToken;
  icon: IconToken;
  totalMinor: MinorUnits;
  /** Exact proportion 0..1 of the summary's primary flow pool. */
  shareRatio: number;
  /** Largest-remainder rounded integer 0..100 so displayed percentages sum cleanly to 100%. */
  sharePercent: number;
  count: number;
  merchants: readonly string[];
  transactionIds: readonly TransactionId[];
}

export interface CustomSummaryWalletGroup {
  walletId: WalletId;
  walletName: string;
  walletKind: WalletKind;
  walletFinish: WalletFinish;
  totalMinor: MinorUnits;
  shareRatio: number;
  sharePercent: number;
  count: number;
}

export interface CustomSummaryLineItem {
  transactionId: TransactionId;
  serialCode: string;
  type: TransactionType;
  /** Primary display label for WHAT ("Hardware supply", "Team lunch", fallback to categoryName). */
  whatLabel: string;
  /** Secondary WHERE label (merchant if distinct from whatLabel, else categoryName). */
  whereLabel: string;
  categoryId: CategoryId | null;
  categoryName: string;
  categorySwatch: CategorySwatchToken;
  walletId: WalletId;
  walletName: string;
  amountMinor: MinorUnits;
  /** Negative for expense, positive for income, 0-neutral for transfer display. */
  signedAmountMinor: MinorUnits;
  timestamp: IsoDateTimeString;
  localDate: LocalDateKey;
  /** e.g., "Apr 12" */
  formattedDate: string;
  /** e.g., "10:15" */
  formattedTime: string;
}

export interface CustomSummary {
  readonly id: SummaryId;
  readonly serialCode: string;
  readonly workspace: WorkspaceScope;
  title: string;
  currency: CurrencyCode;
  transactionIds: readonly TransactionId[];
  itemCount: number;

  // --- TOTALS ---
  totalExpenseMinor: MinorUnits;
  totalIncomeMinor: MinorUnits;
  totalTransferMinor: MinorUnits;
  netFlowMinor: MinorUnits;
  headlineTotalMinor: MinorUnits;
  headlineKind: SummaryHeadlineKind;

  // --- WHEN / WHERE / WHAT / HOW ---
  dateSpan: CustomSummaryDateSpan;
  /** Sorted descending by totalMinor (WHERE — Category breakdown). */
  byCategory: readonly CustomSummaryCategoryGroup[];
  /** Sorted descending by totalMinor (HOW — Wallet breakdown). */
  byWallet: readonly CustomSummaryWalletGroup[];
  /** Full chronologically sorted itemized list (WHAT & WHEN). */
  items: readonly CustomSummaryLineItem[];
  /** Items shown directly on card under `density` (auto caps at 6 clean rows). */
  visibleItems: readonly CustomSummaryLineItem[];
  hiddenOverflowCount: number;

  // --- TAKEAWAY & MASCOT ---
  /** Exact plain-English readout mentioning total, span, top category/where, and wallet. */
  takeaway: string;
  /** Ratio-only plain-English readout with zero currency amounts (for Privacy Blur / Share). */
  privacySafeTakeaway: string;
  mascotSuit: SuitId;
  generatedAt: IsoDateTimeString;
}

/** Optional persisted bookmark if a user saves a Custom Summary for later re-export. */
export interface SavedSummaryRecord {
  readonly id: SummaryId;
  readonly workspace: WorkspaceScope;
  title: string;
  transactionIds: readonly TransactionId[];
  suitOverride: SuitId | null;
  createdAt: IsoDateTimeString;
}
```

---

### 2.4 Mascot Preferences & Engine Types (`mascot.ts`)

```ts
/** Maps 1:1 to `public/mascots/flow-${suitId}.jpg` (and future cutouts). */
export type CoreSuitId =
  | 'coach-blazer'     // DEFAULT primary mascot & app icon (warm camel blazer + mini navy wallet)
  | 'ceo-suit'         // Selectable alternate icon/outfit (slate-navy blazer, waving fin)
  | 'celebration-tux'  // Selectable alternate icon/outfit (midnight tuxedo + gold coins)
  | 'analyst-suit';    // Selectable alternate icon/outfit (charcoal pinstripe + spectacles)

export type UnlockableSuitId =
  | 'resort-linen'
  | 'trench-rainy'
  | 'robe-midnight'
  | 'vest-sage'
  | 'jacket-varsity'
  | 'gala-gold';

export type SuitId = CoreSuitId | UnlockableSuitId;

export type MascotMood =
  | 'celebrating'   // High Tide (payday, goal milestone, 7/14/30d streak)
  | 'curious'       // Reading Currents (/insights, /activity/:id, /summary)
  | 'gentle_nudge'  // Shallow Pool (Flow Guard >= 80% with >= 4d left, or low safe-to-spend)
  | 'steady_pro'    // Tailored Cruise (>= 3d streak & all guards < 70% & net-positive, or Business default)
  | 'resting'       // Quiet Waters (22:00–05:00 dark mode, Privacy active, or quiet evening)
  | 'buoyant';      // Everyday Wallet Guard (default)

export interface MascotPreferences {
  /** Everyday mascot outfit. Defaults to 'coach-blazer'. */
  defaultSuit: SuitId;
  /** Selectable App Icon (PWA icon / native alternate icon). Defaults to 'coach-blazer'. */
  appIconSuit: CoreSuitId;
  /** True = Flow swaps suits by route, mood & workspace; False = pins `defaultSuit` everywhere. */
  autoTailor: boolean;
  /** All 4 core suits start unlocked on Day 1 so users can freely switch icons & outfits. */
  unlockedSuits: readonly SuitId[];
  showSpeechBubbles: boolean;
  quietModeAtNight: boolean;
}

export const DEFAULT_MASCOT_PREFERENCES: MascotPreferences = {
  defaultSuit: 'coach-blazer',
  appIconSuit: 'coach-blazer',
  autoTailor: true,
  unlockedSuits: ['coach-blazer', 'ceo-suit', 'celebration-tux', 'analyst-suit'],
  showSpeechBubbles: true,
  quietModeAtNight: true,
};

export type MascotRouteContext =
  | 'home' | 'add' | 'activity' | 'receipt'
  | 'wallets' | 'insights' | 'budgets' | 'goals'
  | 'summary' | 'share' | 'mascot' | 'welcome' | 'settings';

export interface MascotResolvedState {
  mood: MascotMood;
  suitId: SuitId;
  /** Relative asset identifier (Web resolves `/mascots/flow-${id}.jpg`, Expo maps `require(...)`). */
  assetKey: `flow-${SuitId}`;
  ringTone: 'default' | 'aqua' | 'caution' | 'income' | 'navy';
  bubbleCount: number;
  line: string;
  /** Transparent 1-line reason shown inside the Mood Breakdown sheet on `/mascot`. */
  moodReason: string;
}
```

---

### 2.5 Preferences, Persisted Snapshot & Validation Errors (`state.ts`)

```ts
export type ThemeMode = 'system' | 'light' | 'dark';
export type PrivacyMaskStyle = 'water-blur' | 'pearl-dots';
export type SharePrivacyDefault = 'ratios-only' | 'masked' | 'exact';

export interface AppPreferences {
  displayName: string;
  currency: CurrencyCode;
  themeMode: ThemeMode;
  privacyBlurDefault: boolean;
  privacyMaskStyle: PrivacyMaskStyle;
  sharePrivacyDefault: SharePrivacyDefault;
  /** Billing / monthly budget cycle reset day (1..28). */
  monthStartDay: number;
  reducedMotionOverride: boolean | null;
  hasCompletedOnboarding: boolean;
  isDemoDataActive: boolean;
  graceDaysRemaining: number;
  mascot: MascotPreferences;
}

export const CURRENT_SCHEMA_VERSION = 1 as const;

export interface FlowPersistedData {
  activeWorkspace: WorkspaceScope;
  wallets: readonly Wallet[];
  categories: readonly Category[];
  transactions: readonly Transaction[];
  budgetGuards: readonly BudgetGuard[];
  savingsGoals: readonly SavingsGoal[];
  savedSummaries: readonly SavedSummaryRecord[];
  preferences: AppPreferences;
}

export interface FlowPersistedSnapshot {
  readonly schemaVersion: number;
  readonly updatedAt: IsoDateTimeString;
  readonly data: FlowPersistedData;
}

export type CoreErrorCode =
  | 'WORKSPACE_MISMATCH'
  | 'INVALID_AMOUNT'
  | 'WALLET_NOT_FOUND'
  | 'CATEGORY_NOT_FOUND'
  | 'DUPLICATE_CATEGORY'
  | 'SAME_TRANSFER_WALLET'
  | 'INSUFFICIENT_SELECTION'
  | 'INVALID_BACKUP_SCHEMA'
  | 'STORAGE_QUOTA_EXCEEDED';

export class CoreValidationError extends Error {
  constructor(public readonly code: CoreErrorCode, message: string) {
    super(message);
    this.name = 'CoreValidationError';
  }
}
```

---

## 3. Pure Core Engines (`src/core/`)

### 3.1 Currency & Date Math (`math/money.ts`, `math/dates.ts`, `math/ledger.ts`)

```ts
export interface CurrencyMeta {
  readonly code: CurrencyCode;
  readonly symbol: string;
  readonly decimals: 0 | 2;
  readonly groupingSep: ',' | '.';
  readonly decimalSep: '.' | ',';
}

export const CURRENCY_META: Record<string, CurrencyMeta> = {
  USD: { code: 'USD', symbol: '$',  decimals: 2, groupingSep: ',', decimalSep: '.' },
  PHP: { code: 'PHP', symbol: '₱',  decimals: 2, groupingSep: ',', decimalSep: '.' },
  EUR: { code: 'EUR', symbol: '€',  decimals: 2, groupingSep: '.', decimalSep: ',' },
  GBP: { code: 'GBP', symbol: '£',  decimals: 2, groupingSep: ',', decimalSep: '.' },
  JPY: { code: 'JPY', symbol: '¥',  decimals: 0, groupingSep: ',', decimalSep: '.' },
  SGD: { code: 'SGD', symbol: 'S$', decimals: 2, groupingSep: ',', decimalSep: '.' },
  AUD: { code: 'AUD', symbol: 'A$', decimals: 2, groupingSep: ',', decimalSep: '.' },
  CAD: { code: 'CAD', symbol: 'C$', decimals: 2, groupingSep: ',', decimalSep: '.' },
  KRW: { code: 'KRW', symbol: '₩',  decimals: 0, groupingSep: ',', decimalSep: '.' },
  IDR: { code: 'IDR', symbol: 'Rp', decimals: 0, groupingSep: '.', decimalSep: ',' },
  VND: { code: 'VND', symbol: '₫',  decimals: 0, groupingSep: '.', decimalSep: ',' },
};

export interface FormattedMoneyParts {
  sign: '+' | '−' | '⇄' | '';     // True minus U+2212 (never ASCII '-')
  symbol: string;
  integerPart: string;            // e.g., "3,300"
  decimalPart: string;            // e.g., ".00" or "" for zero-decimal currencies
  isZeroDecimal: boolean;
  formatted: string;              // e.g., "− $14.50"
  maskedDots: string;             // e.g., "$ ••••" (for Pearl Dots privacy mode)
  charCount: number;              // Drives long-denomination auto-scaling (>= 10 chars)
}
```

**Key pure functions:**
- `parseMoneyInput(raw: string, currency: CurrencyCode): MinorUnits | null` — parses keypad/input strings (`"1,000.5"`, `"300"`) into safe integer `MinorUnits` without float multiplication error (splits on decimal separator and pads/truncates string digits before `Number(...)`).
- `formatMoneyParts(amountMinor: MinorUnits, currency: CurrencyCode, opts?: { flowType?: TransactionType; showPlus?: boolean }): FormattedMoneyParts` — single source of truth for `<MoneyAmount />` on both Web and Expo.
- `deriveWalletBalanceMinor(wallet: Wallet, transactions: readonly Transaction[]): MinorUnits`:
  ```ts
  // Strictly filters to wallet.workspace === tx.workspace
  // +tx.amountMinor if (income && tx.walletId === wallet.id) || (transfer && tx.toWalletId === wallet.id)
  // -tx.amountMinor if (expense && tx.walletId === wallet.id) || (transfer && tx.walletId === wallet.id)
  ```
- `computeSafeToSpendToday(liquidMinor: MinorUnits, activeGuardsRemainingMinor: MinorUnits, daysLeftInPeriod: number): MinorUnits`:
  - If active monthly/weekly Flow Guards exist: `Math.max(0, Math.floor(Math.min(liquidMinor, activeGuardsRemainingMinor) / Math.max(1, daysLeftInPeriod)))`.
  - If no Flow Guards are set yet: `Math.max(0, Math.floor(liquidMinor / Math.max(1, daysLeftInPeriod)))`.
- `dates.ts` uses pure Gregorian date arithmetic on `LocalDateKey` (`"YYYY-MM-DD"`) — `compareLocalDates`, `daysBetweenInclusive`, `getBillingPeriodWindow(localToday, period, monthStartDay)` — never constructing local-timezone-ambiguous `new Date("2026-04-14")`.

---

### 3.2 Select-to-Summary Aggregator (`engines/summaryEngine.ts`)

Pure function `buildCustomSummary(input: CustomSummaryInput, state: FlowPersistedData): CustomSummary`:

1. **Workspace & Selection Guard:**
   - Resolves `input.transactionIds` (deduplicated) against `state.transactions` filtering strictly to `tx.workspace === input.workspace`.
   - Throws `CoreValidationError('INSUFFICIENT_SELECTION', ...)` if `0` valid transactions remain.
2. **Totals & Headline Determination:**
   - Accumulates `totalExpenseMinor`, `totalIncomeMinor`, `totalTransferMinor`, and `netFlowMinor = totalIncomeMinor - totalExpenseMinor`.
   - Sets `headlineKind` & `headlineTotalMinor`:
     - All expenses → `'expense'` / `totalExpenseMinor`
     - All income → `'income'` / `totalIncomeMinor`
     - All transfers → `'transfer'` / `totalTransferMinor`
     - Mixed types → `'mixed'` / `netFlowMinor`
3. **WHEN (Date Span):**
   - Sorts matching transactions chronologically by `(localDate ASC, timestamp ASC, id ASC)`.
   - Derives `startDate`, `endDate`, inclusive `dayCount`, and `formattedRange` (`"Apr 12 – Apr 14, 2026"`, `"Apr 14, 2026"`, or `"Dec 30, 2025 – Jan 2, 2026"`).
4. **WHERE (Category Breakdown with Exact 100% Share Rounding):**
   - Groups selected items by `categoryId` (with fallback `"Transfers"` / `"Uncategorized"`).
   - Sorts descending by `totalMinor` (tie-break alphabetically by `categoryName`).
   - Computes `sharePercent` using the **Largest Remainder Method** so category percentages always sum to `100` (no `33% + 33% + 33% = 99%` screenshot blemishes!).
5. **HOW (Wallet Breakdown):**
   - Groups by `walletId` (resolved against workspace wallets) with `totalMinor`, `shareRatio`, `sharePercent`, and `count`.
6. **WHAT & WHEN (Itemized Rows + Auto Density):**
   - Maps each transaction to `CustomSummaryLineItem`:
     - `whatLabel = tx.note.trim() || tx.merchant.trim() || categoryName`
     - `whereLabel = tx.merchant.trim() || categoryName`
   - Under `density = 'auto'`: `visibleItems = items.slice(0, 6)`, `hiddenOverflowCount = Math.max(0, items.length - 6)`. Under `'compact'`: `0` rows (category bars only). Under `'full'`: all rows.
7. **Auto-Generated Plain-English Takeaway (Exact + Privacy-Safe):**
   - Deterministic, zero-shame phrasing tailored to `workspace` and tie detection:
     - *Single top category:* `"4 business logs totaling $3,300.00 across Apr 12 – Apr 14 — Construction led at 45% ($1,500.00), mostly via Business Operating."`
     - *Tied leaders (e.g., Construction 1,000, Food 1,000, Transportation 1,000, Gas 300):* `"4 business logs totaling $3,300.00 across 3 days — led evenly by Construction, Food, and Transportation (30% each), mostly via Business Operating."`
     - *`privacySafeTakeaway` (zero amounts):* `"4 business logs across 3 days — led evenly by Construction, Food, and Transportation (30% each)."`
8. **Mascot Suit Resolution:**
   - Priority: `input.suitOverride` → `preferences.mascot.autoTailor ? (workspace === 'business' ? 'analyst-suit' : preferences.mascot.defaultSuit) : preferences.mascot.defaultSuit` (defaults to `'coach-blazer'` in Personal Mode).

---

### 3.3 Budget Water-Level Math (`math/budgetMath.ts`)

Single canonical threshold table reconciled across Design System & UX Routes:

```ts
export const WATER_THRESHOLDS = {
  /** 0% – 74.9%: Calm Tide (translucent aqua fill) */
  cozyRatio: 0.75,
  /** 80%+: Triggers Coach Blazer gentle nudge when >= 4 days remain */
  nudgeRatio: 0.80,
  nudgeMinDaysLeft: 4,
  /** 95%+: Over the Brim (soft terracotta-coral fill, never siren red) */
  brimRatio: 0.95,
} as const;

export interface BudgetGuardSnapshot {
  guard: BudgetGuard;
  periodStart: LocalDateKey;
  periodEnd: LocalDateKey;
  spentMinor: MinorUnits;
  remainingMinor: MinorUnits;         // Can be negative if over limit
  overageMinor: MinorUnits;           // Math.max(0, -remainingMinor)
  rawRatio: number;                   // spent / limit (e.g. 1.12 for 112%)
  clampedFillRatio: number;           // Math.min(1, Math.max(0, rawRatio)) for CSS scaleX/scaleY
  percentUsed: number;                // Math.round(rawRatio * 100)
  tideLevel: WaterTideLevel;          // 'calm' | 'cozy' | 'brim'
  daysLeftInPeriod: number;
  dailySafePaceMinor: MinorUnits;     // Math.max(0, Math.floor(remainingMinor / daysLeft))
  shouldGentleNudge: boolean;
  matchingTransactionIds: readonly TransactionId[];
}
```

- **Pure Rebalance Helper:** `computeGuardRebalance(fromGuard, toGuard, transferMinor)` validates same workspace, positive `transferMinor <= fromGuard.limitMinor`, and returns updated limits (`fromGuard.limitMinor - transferMinor`, `toGuard.limitMinor + transferMinor`) without mutating ledger transactions.

---

### 3.4 Mascot Mood Engine (`engines/mascotEngine.ts`)

Pure deterministic state machine (`resolveMascotState(input): MascotResolvedState`):

```ts
export interface MascotEngineInput {
  workspace: WorkspaceScope;
  route: MascotRouteContext;
  preferences: MascotPreferences;
  nowIso: IsoDateTimeString;
  localHour: number;                   // 0..23 injected from host clock
  privacyActive: boolean;
  darkModeActive: boolean;
  /** Pre-computed workspace metrics from selectors.ts */
  metrics: {
    hasRecentIncome24h: boolean;
    recentGoalMilestone: GoalMilestone | null;
    loggingStreakDays: number;
    maxGuardRawRatio: number;
    hasGentleNudgeGuard: boolean;
    safeToSpendLow: boolean;
    isNetPositiveWeek: boolean;
    loggedTodayCount: number;
  };
  /** Optional live preview on `/add` while typing */
  activeDraft?: {
    type: TransactionType;
    amountMinor: MinorUnits;
    wouldTriggerNudge: boolean;
  } | null;
}
```

**Deterministic Resolution Order:**
1. **Live `/add` Draft Override** (when `route === 'add'` and `activeDraft` present):
   - `income` → `mood: 'celebrating'`, contextual suit `'celebration-tux'`, `ringTone: 'income'`
   - `transfer` → `mood: 'buoyant'`, contextual suit `'ceo-suit'`, `ringTone: 'aqua'`
   - `expense` & `wouldTriggerNudge` → `mood: 'gentle_nudge'`, contextual suit `'coach-blazer'`, `ringTone: 'caution'`
   - `expense` (normal) → `mood: 'buoyant'`, contextual suit `preferences.defaultSuit` (`'coach-blazer'`)
2. **Mood Priority (Standard Routes):**
   1. `celebrating` — `hasRecentIncome24h || recentGoalMilestone !== null || [7, 14, 30].includes(loggingStreakDays)` → Auto-Tailor suit `'celebration-tux'`
   2. `curious` — `route === 'insights' || route === 'receipt' || (route === 'summary' && workspace === 'business')` → Auto-Tailor suit `'analyst-suit'`
   3. `gentle_nudge` — `route === 'budgets' && hasGentleNudgeGuard` OR `hasGentleNudgeGuard || safeToSpendLow` → Auto-Tailor suit `'coach-blazer'`
   4. `steady_pro` — `(loggingStreakDays >= 3 && maxGuardRawRatio < 0.70 && isNetPositiveWeek)` OR `(workspace === 'business' && (route === 'home' || route === 'wallets'))` → Auto-Tailor suit `'ceo-suit'`
   5. `resting` — `preferences.quietModeAtNight && ((darkModeActive && (localHour >= 22 || localHour < 5)) || (localHour >= 20 && loggedTodayCount === 0))` OR `privacyActive` → user's `defaultSuit`
   6. `buoyant` *(Default)* → user's `defaultSuit` (`'coach-blazer'`)
3. **Auto-Tailor Gate:**
   - If `preferences.autoTailor === false`, `suitId` ALWAYS locks to `preferences.defaultSuit` (mood, bubbles, and copy still reflect real financial state!).
   - If `preferences.autoTailor === true`, contextual suit applies only if present in `preferences.unlockedSuits` (all 4 core suits are unlocked by default), falling back to `preferences.defaultSuit`.

---

## 4. Platform-Agnostic Zustand Store (`src/core/store/`)

### 4.1 Persisted vs. Ephemeral State Split

```ts
export interface UndoableSnapshot {
  label: string;
  previousData: FlowPersistedData;
  createdAt: IsoDateTimeString;
}

export interface FlowSessionState {
  hydrated: boolean;
  privacyShieldActive: boolean;
  selectModeActive: boolean;
  /** Guaranteed to contain ONLY IDs from `data.activeWorkspace`. Cleared on workspace switch. */
  selectedTransactionIds: readonly TransactionId[];
  lastUndoable: UndoableSnapshot | null;
  lastError: CoreValidationError | null;
  /** Holds user's real ledger while exploring Demo Data Sandbox so toggling off restores safely. */
  preDemoBackup: FlowPersistedData | null;
}

export interface FlowStoreActions {
  hydrate(): Promise<void>;
  setActiveWorkspace(workspace: WorkspaceScope): void;

  // Wallets
  addWallet(input: Omit<Wallet, 'id' | 'workspace' | 'createdAt' | 'updatedAt'>): Wallet;
  updateWallet(id: WalletId, patch: Partial<Wallet>): void;
  reconcileWalletBalance(id: WalletId, targetBalanceMinor: MinorUnits, nowIso: IsoDateTimeString, localDate: LocalDateKey): Transaction | null;
  archiveWallet(id: WalletId): void;

  // Custom Categories
  addCategory(input: Pick<Category, 'name' | 'kind' | 'icon' | 'swatch'>): Category;
  updateCategory(id: CategoryId, patch: Partial<Pick<Category, 'name' | 'kind' | 'icon' | 'swatch' | 'archived'>>): void;

  // Transactions (auto-stamped with activeWorkspace & serialCode)
  logTransaction(input: Omit<Transaction, 'id' | 'serialCode' | 'workspace' | 'createdAt' | 'updatedAt'>): Transaction;
  updateTransaction(id: TransactionId, patch: Partial<Transaction>): void;
  deleteTransaction(id: TransactionId): void;
  bulkRecategorize(ids: readonly TransactionId[], categoryId: CategoryId): void;
  undoLastAction(): void;

  // Select-to-Summary State
  enterSelectMode(initialId?: TransactionId): void;
  toggleSelectTransaction(id: TransactionId): void;
  selectAllVisible(ids: readonly TransactionId[]): void;
  clearSelection(): void;
  saveSummaryRecord(title: string, suitOverride?: SuitId | null): SavedSummaryRecord;

  // Flow Guards & Savings Pots
  upsertBudgetGuard(input: Partial<BudgetGuard> & Pick<BudgetGuard, 'name' | 'limitMinor' | 'period' | 'categoryId'>): BudgetGuard;
  rebalanceBudgetGuards(fromId: BudgetId, toId: BudgetId, amountMinor: MinorUnits): void;
  upsertSavingsGoal(input: Partial<SavingsGoal> & Pick<SavingsGoal, 'name' | 'targetMinor' | 'icon' | 'swatch'>): SavingsGoal;
  topUpSavingsGoal(goalId: GoalId, amountMinor: MinorUnits, fromWalletId: WalletId, nowIso: IsoDateTimeString, localDate: LocalDateKey): { tx: Transaction; crossedMilestone: GoalMilestone | null };

  // Mascot, Privacy, Demo & Backup
  updatePreferences(patch: Partial<AppPreferences>): void;
  updateMascotPreferences(patch: Partial<MascotPreferences>): void;
  togglePrivacyShield(force?: boolean): void;
  setDemoMode(enabled: boolean): void;
  importBackup(backup: FlowBackupFileV1, mode: 'replace-all' | 'replace-workspace'): void;
  resetAllData(): Promise<void>;
}

export type FlowStoreState = { data: FlowPersistedData } & FlowSessionState & FlowStoreActions;
```

### 4.2 Store Factory & Scoped Selectors

- `createFlowStore(storage: StorageAdapter, clock?: () => IsoDateTimeString)` uses vanilla Zustand (`createStore` from `'zustand/vanilla'`) wrapped with `useStore` in `src/ui/store.ts` (Web) or `src/mobile/store.ts` (Expo).
- **Debounced Persistence Subscriber:** Subscribes to `state.data` reference changes (ignoring ephemeral `FlowSessionState` ticks!) and flushes `storage.saveSnapshot(...)` after a `200ms` trailing debounce, plus immediate flush on `importBackup` / `resetAllData`.
- **Canonical Scoped Selectors (`src/core/store/selectors.ts`):**
  - `selectActiveWorkspace(state)`
  - `selectWallets(state)` → `state.data.wallets.filter(w => w.workspace === ws && !w.archived)`
  - `selectCategories(state, kind?)` → active workspace categories sorted by `sortOrder`
  - `selectTransactions(state, filters?)` → active workspace transactions filtered by `type`, `walletId`, `categoryId`, `month`, `query`
  - `selectLiquidBalanceMinor(state)` → sum of `deriveWalletBalanceMinor` across active workspace wallets where `includeInLiquidTotal === true`
  - `selectBudgetGuardSnapshots(state, localToday)` → `BudgetGuardSnapshot[]` for active workspace
  - `selectSelectedSummary(state, options)` → live `CustomSummary | null` from `selectedTransactionIds`

---

## 5. `StorageAdapter` Contract & JSON / CSV Backup Schema

### 5.1 Async `StorageAdapter` + Companion Platform Contracts (`src/core/storage/StorageAdapter.ts`)

```ts
export type StorageDriverName =
  | 'localStorage'
  | 'indexeddb'
  | 'async-storage'
  | 'expo-sqlite'
  | 'memory';

export interface StorageStats {
  driver: StorageDriverName;
  bytesUsed: number;
  updatedAt: IsoDateTimeString | null;
}

export interface StorageAdapter {
  readonly driverName: StorageDriverName;
  loadSnapshot(): Promise<FlowPersistedSnapshot | null>;
  saveSnapshot(snapshot: FlowPersistedSnapshot): Promise<void>;
  clear(): Promise<void>;
  getStats?(): Promise<StorageStats>;
}

export interface HapticsAdapter {
  lightTap(): void;
  selectionTick(): void;
  successPop(): void;
  gentleWarn(): void;
}

export interface ExportAdapter {
  downloadTextFile(filename: string, content: string, mimeType: string): Promise<void>;
  shareOrSaveImage(filename: string, dataUrlOrUri: string): Promise<void>;
  copyImage?(dataUrlOrUri: string): Promise<boolean>;
  /** Updates browser favicon / PWA icon on Web, or alternate native icon on Expo. */
  setAppIcon?(suit: CoreSuitId): Promise<void>;
}
```

### 5.2 Web MVP & Expo Drop-In Driver Matrix

| Driver | Location | Storage Mechanism | Best For | Swap Effort |
| --- | --- | --- | --- | --- |
| **`LocalStorageAdapter`** *(Web MVP Default)* | `src/adapters/web/localStorageAdapter.ts` | Single JSON key `flow.ledger.v1` + atomic temp-key check + `QuotaExceededError` guard | Instant zero-dep Web MVP (`< ~4MB`, ~12,000+ logs) | Default |
| **`IndexedDbAdapter`** *(Web Scale Upgrade)* | `src/adapters/web/indexedDbAdapter.ts` | IndexedDB DB `flow_db`, object store `snapshots` (key `'primary'`) | Large histories, Safari storage resilience, future receipt blobs | Swap 1 line at app init |
| **`MemoryStorageAdapter`** *(Tests)* | `src/core/storage/memoryAdapter.ts` | Plain JS object in RAM | Fast Vitest suite for `src/core/` without `jsdom` | Built-in |
| **`AsyncStorageAdapter`** *(Expo Drop-In)* | `src/adapters/expo/asyncStorageAdapter.ts` | `@react-native-async-storage/async-storage` key `flow.ledger.v1` | Day-1 Expo iOS/Android port (~25 LOC) | Swap 1 line at app init |
| **`ExpoSqliteAdapter`** *(Expo Scale)* | `src/adapters/expo/expoSqliteAdapter.ts` | `expo-sqlite` tables (`wallets`, `categories`, `transactions`, `budgets`, `goals`, `meta`) indexed on `(workspace, local_date DESC)` | 100k+ offline transactions & instant SQL filters | Drop-in `StorageAdapter` |

> **Pre-Paint Theme Note (Web Only):** `src/adapters/web/` mirrors `preferences.themeMode` to a tiny `flow-mode` key in `localStorage` solely so `index.html`'s 4-line pre-paint script prevents a Light→Dark flash before React hydrates. `src/core/` never reads it.

### 5.3 Migration & Integrity Gate (`src/core/storage/migrations.ts`)

`migrateSnapshot(raw: unknown): FlowPersistedSnapshot` runs on every `loadSnapshot()` and JSON restore:
1. Verifies top-level `schemaVersion` and applies sequential pure migrators (`v1 -> v2 -> ...`).
2. Ensures every entity has a valid `workspace` (`'personal' | 'business'`).
3. Ensures all 4 `CoreSuitId`s exist in `preferences.mascot.unlockedSuits` and `appIconSuit` defaults safely to `'coach-blazer'`.
4. Rejects or repairs dangling cross-workspace foreign keys before state enters Zustand.

---

### 5.4 Versioned JSON Backup Schema (`FlowBackupFileV1`)

Lossless round-trip export (`flow-backup-all-2026-04-14.json` or `flow-backup-business-2026-04-14.json`):

```ts
export interface FlowBackupFileV1 {
  readonly format: 'flow-backup';
  readonly schemaVersion: 1;
  readonly appVersion: string;
  readonly exportedAt: IsoDateTimeString;
  /** 'all' exports both workspaces; 'personal' | 'business' exports one isolated workspace. */
  readonly scope: 'all' | WorkspaceScope;
  /** Deterministic FNV-1a hex checksum over canonical JSON of `data` to catch corrupted files. */
  readonly checksum: string;
  readonly stats: {
    walletCount: number;
    categoryCount: number;
    transactionCount: number;
    budgetGuardCount: number;
    savingsGoalCount: number;
  };
  readonly data: FlowPersistedData;
}

export type BackupValidationResult =
  | {
      ok: true;
      backup: FlowBackupFileV1;
      warnings: readonly string[];
    }
  | {
      ok: false;
      error: CoreValidationError;
    };
```

- **Safe Restore Flow (`/settings`):** `parseBackupJson(rawText)` validates format, `schemaVersion`, checksum, and workspace referential integrity, returning `backup.stats` so the UI renders a confirmation preview sheet before calling `store.importBackup(...)`.

---

### 5.5 Spreadsheet-Ready CSV Export Schema (`src/core/export/csvExport.ts`)

Supports exporting: **(a)** active workspace full ledger, **(b)** both workspaces together, or **(c)** a single `CustomSummary` selection (`flow-summary-business-2026-04-14.csv`).

**Exact Column Order (RFC 4180, UTF-8 with BOM `\uFEFF` for clean Excel currency symbols):**

| # | Header | Source Field / Format | Example |
| --- | --- | --- | --- |
| 1 | `Serial` | `tx.serialCode` | `FLW-BIZ-2026-0412` |
| 2 | `Workspace` | `tx.workspace` | `business` |
| 3 | `Date` | `tx.localDate` (`YYYY-MM-DD`) | `2026-04-12` |
| 4 | `Time` | Local `HH:mm` from `tx.timestamp` | `10:15` |
| 5 | `Type` | `tx.type` (`expense` / `income` / `transfer`) | `expense` |
| 6 | `Where` | `tx.merchant` (merchant/place) | `Hardware supply` |
| 7 | `Category` | Resolved `category.name` (blank for transfers) | `Construction` |
| 8 | `What` | `tx.note` (item detail) | `Cement and rebar` |
| 9 | `How` | Resolved source `wallet.name` | `Business Operating` |
| 10 | `To Wallet` | Resolved destination `wallet.name` (transfers only) | `` |
| 11 | `Amount` | Signed decimal string (`-1000.00`, `2400.00`) | `-1000.00` |
| 12 | `Currency` | `tx.currency` | `USD` |
| 13 | `Tags` | Semicolon-joined `tx.tags` | `site-a;materials` |

**CSV Security & Reliability Rules:**
- **Formula-Injection Sanitization:** Any text cell (`Where`, `Category`, `What`, `How`, `To Wallet`, `Tags`) beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` is prefixed with `'` before quoting so Excel/Sheets never executes untrusted text as a formula.
- **Strict RFC 4180 Quoting:** Wrap any cell containing `,`, `"`, `\n`, or `\r` in double quotes and escape internal `"` as `""`; terminate rows with `\r\n`.
