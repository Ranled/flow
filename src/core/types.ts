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
}

export interface MascotPreferences {
  defaultSuitId: SuitId;
  appIconId: SuitId;
  autoTailor: boolean;
  boopCount: number;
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
