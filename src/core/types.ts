export type WorkspaceScope = 'personal' | 'business';

export type CurrencyCode = 'PHP' | 'USD' | 'EUR' | 'JPY' | 'SGD';

export type WalletType =
  | 'bank'
  | 'ewallet'
  | 'cash'
  | 'credit'
  | 'business-operating'
  | 'savings-vault';

export type WalletFinish = 'slate' | 'linen' | 'charcoal' | 'camel';

export type CategorySwatch =
  | 'terracotta'
  | 'ochre'
  | 'sage'
  | 'aqua'
  | 'slate'
  | 'brick'
  | 'stone'
  | 'indigo';

export type TransactionType = 'expense' | 'income' | 'transfer';

export type SuitId =
  | '3d-coach'
  | '3d-peeking'
  | '3d-happy'
  | '3d-focused'
  | 'coach-blazer'
  | 'ceo-suit'
  | 'celebration-tux'
  | 'analyst-suit';

export type FishColorId = 'orange' | 'black' | 'red' | 'yellow' | 'purple';

export type SuitColorId = 'brown' | 'black' | 'purple' | 'blue';

export type ThemeMode = 'default' | 'monochrome';

export type PrivacyStyle = 'blur' | 'dots';

export type TideStatus = 'calm' | 'cozy' | 'near-brim' | 'over-brim';

export type MascotMood =
  | 'steady'
  | 'celebrating'
  | 'attentive'
  | 'analytical'
  | 'private';

export interface BusinessProfile {
  id: string;
  name: string;
  swatch: CategorySwatch;
  logoDataUrl?: string;
}

export interface Wallet {
  id: string;
  workspace: WorkspaceScope;
  businessId?: string;
  name: string;
  type: WalletType;
  finish: WalletFinish;
  initialBalanceMinor: number;
  creditLimitMinor?: number;
  lastFour?: string;
  isDefault?: boolean;
  archived?: boolean;
}

export interface Category {
  id: string;
  workspace: WorkspaceScope;
  businessId?: string;
  name: string;
  swatch: CategorySwatch;
  icon: string;
  kind: TransactionType;
  isCustom?: boolean;
}

export interface Transaction {
  id: string;
  workspace: WorkspaceScope;
  businessId?: string;
  type: TransactionType;
  amountMinor: number;
  walletId: string;
  toWalletId?: string;
  categoryId: string;
  merchant: string;
  note: string;
  timestamp: string;
  tags?: string[];
  goalId?: string;
  serialCode: string;
}

export interface BudgetGuard {
  id: string;
  workspace: WorkspaceScope;
  businessId?: string;
  categoryId: string;
  limitMinor: number;
  period: 'monthly';
}

export interface GoalContribution {
  id: string;
  amountMinor: number;
  timestamp: string;
  walletId?: string;
  note?: string;
}

export interface SavingsGoal {
  id: string;
  workspace: WorkspaceScope;
  businessId?: string;
  name: string;
  targetMinor: number;
  savedMinor: number;
  icon: string;
  swatch: CategorySwatch;
  targetDate?: string;
  /** Compressed offline data URL of the item the user is saving for */
  imageDataUrl?: string;
  /** Optional store or product reference URL */
  productUrl?: string;
  /** Optional motivation or store note */
  note?: string;
  /** Locked Pot guard: warns about timeline delay before withdrawing early */
  locked?: boolean;
  /** ISO timestamp when the goal was created */
  createdAt?: string;
  /** Per-goal deposit & withdrawal timeline */
  contributions?: GoalContribution[];
  /** ISO timestamp when marked as bought (moves goal to Trophy Shelf) */
  boughtAt?: string;
  /** Linked expense transaction ID if logged when marked as bought */
  boughtTransactionId?: string;
}

export interface MascotPreferences {
  defaultSuitId: SuitId;
  appIconId: SuitId;
  autoTailor: boolean;
  boopCount: number;
  fishColor: FishColorId;
  suitColor: SuitColorId;
}

export interface UserPreferences {
  currency: CurrencyCode;
  theme: ThemeMode;
  privacyEnabled: boolean;
  privacyStyle: PrivacyStyle;
  onboarded: boolean;
  demoMode: boolean;
}

export interface CustomSummaryCategoryRow {
  categoryId: string;
  name: string;
  swatch: CategorySwatch;
  icon: string;
  totalMinor: number;
  percentage: number;
  count: number;
}

export interface CustomSummaryWalletRow {
  walletId: string;
  name: string;
  totalMinor: number;
  count: number;
}

export interface CustomSummary {
  workspace: WorkspaceScope;
  businessId?: string;
  businessName?: string;
  title: string;
  transactionIds: string[];
  count: number;
  totalExpenseMinor: number;
  totalIncomeMinor: number;
  totalTransferMinor: number;
  netMinor: number;
  dateSpanLabel: string;
  byCategory: CustomSummaryCategoryRow[];
  byWallet: CustomSummaryWalletRow[];
  items: Transaction[];
  narrative: string;
  privacyNarrative: string;
}

export type FishRarity =
  | 'starved'
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary';

export interface AquariumFishRecord {
  id: string;
  name: string;
  suitId: SuitId;
  hunger: number;
  happiness: number;
  feedsCount: number;
  spawnedAt: string;
}

export interface AquariumState {
  fish: AquariumFishRecord[];
  totalFeeds: number;
  lastFedAt?: string;
}

export interface FlowSnapshot {
  version: 1;
  activeWorkspace: WorkspaceScope;
  businesses: BusinessProfile[];
  activeBusinessId: string;
  preferences: UserPreferences;
  mascotPrefs: MascotPreferences;
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  guards: BudgetGuard[];
  goals: SavingsGoal[];
  aquarium?: AquariumState;
}
