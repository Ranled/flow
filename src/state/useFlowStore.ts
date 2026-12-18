import { create } from 'zustand';
import type { StorageAdapter } from '../adapters/interfaces';
import { webStorage } from '../adapters/web/webStorage';
import { LEGACY_BUSINESS_ID, matchesScope } from '../core/ledger';
import { buildFishRecord, createDefaultAquariumState } from '../core/aquarium';
import { formatMoney } from '../core/moneyFormat';
import {
  createBlankInitialSnapshot,
  createFreshSnapshot,
  createSeedSnapshot,
  normalizeSnapshot,
  normalizeTheme,
  sanitizeLogoDataUrl,
  type FreshSetupOptions,
} from '../core/seedData';
import type {
  BudgetGuard,
  BusinessProfile,
  Category,
  CategorySwatch,
  CurrencyCode,
  FishColorId,
  FlowSnapshot,
  GoalContribution,
  PrivacyStyle,
  SavingsGoal,
  SuitColorId,
  SuitId,
  ThemeMode,
  Transaction,
  Wallet,
  WorkspaceScope,
} from '../core/types';

export interface FlowToast {
  id: number;
  message: string;
  undoAvailable?: boolean;
}

export type AddTransactionInput = Omit<
  Transaction,
  'id' | 'workspace' | 'businessId' | 'serialCode' | 'timestamp' | 'merchant' | 'note'
> & {
  workspace?: WorkspaceScope;
  timestamp?: string;
  merchant?: string;
  note?: string;
};

export type AddWalletInput = Omit<Wallet, 'id' | 'workspace' | 'businessId'> & {
  workspace?: WorkspaceScope;
};

export type AddCategoryInput = Omit<Category, 'id' | 'workspace' | 'businessId' | 'isCustom'> & {
  workspace?: WorkspaceScope;
  isCustom?: boolean;
};

export type AddGoalInput = Omit<
  SavingsGoal,
  | 'id'
  | 'workspace'
  | 'businessId'
  | 'savedMinor'
  | 'createdAt'
  | 'contributions'
  | 'boughtAt'
  | 'boughtTransactionId'
> & {
  workspace?: WorkspaceScope;
  savedMinor?: number;
};

export type UpdateGoalPatch = Partial<
  Pick<
    SavingsGoal,
    | 'name'
    | 'targetMinor'
    | 'targetDate'
    | 'icon'
    | 'swatch'
    | 'imageDataUrl'
    | 'productUrl'
    | 'note'
    | 'locked'
  >
>;

export interface MarkGoalBoughtOptions {
  logExpense?: boolean;
  categoryId?: string;
  walletId?: string;
  note?: string;
}

export interface FlowStoreState {
  snapshot: FlowSnapshot;
  hydrated: boolean;
  selectedIds: string[];
  selectMode: boolean;
  toast: FlowToast | null;

  hydrate: (adapter?: StorageAdapter) => Promise<void>;
  setWorkspace: (ws: WorkspaceScope) => void;
  toggleWorkspace: () => void;
  setActiveBusiness: (businessId: string) => void;
  addBusiness: (name: string, swatch?: CategorySwatch, logoDataUrl?: string) => BusinessProfile;
  updateBusiness: (
    businessId: string,
    patch: { name?: string; swatch?: CategorySwatch; logoDataUrl?: string | null },
  ) => void;
  renameBusiness: (businessId: string, name: string) => void;
  deleteBusiness: (businessId: string) => void;
  togglePrivacy: () => void;
  setPrivacyStyle: (style: PrivacyStyle) => void;
  setTheme: (theme: ThemeMode) => void;
  setCurrency: (currency: CurrencyCode) => void;
  setOnboarded: (val: boolean) => void;
  setDefaultSuit: (suitId: SuitId) => void;
  setAppIcon: (suitId: SuitId) => void;
  setAutoTailor: (val: boolean) => void;
  setFishColor: (fishColor: FishColorId) => void;
  setSuitColor: (suitColor: SuitColorId) => void;
  boopMascot: () => void;

  addTransaction: (input: AddTransactionInput) => Transaction;
  updateTransaction: (
    id: string,
    patch: Partial<Omit<Transaction, 'id' | 'workspace'>>,
  ) => void;
  deleteTransaction: (id: string) => void;
  undoLastDelete: () => void;

  addWallet: (input: AddWalletInput) => Wallet;
  updateWallet: (id: string, patch: Partial<Omit<Wallet, 'id' | 'workspace'>>) => void;

  addCategory: (input: AddCategoryInput) => Category;
  updateCategory: (
    id: string,
    patch: Partial<Pick<Category, 'name' | 'swatch' | 'icon' | 'kind'>>,
  ) => void;
  deleteCategory: (id: string) => void;

  upsertGuard: (categoryId: string, limitMinor: number) => BudgetGuard;
  deleteGuard: (id: string) => void;

  addGoal: (input: AddGoalInput) => SavingsGoal;
  updateGoal: (goalId: string, patch: UpdateGoalPatch) => void;
  topUpGoal: (goalId: string, amountMinor: number, fromWalletId?: string, note?: string) => void;
  withdrawFromGoal: (goalId: string, amountMinor: number, toWalletId?: string, note?: string) => void;
  markGoalBought: (goalId: string, options?: MarkGoalBoughtOptions) => void;
  deleteGoal: (goalId: string) => void;

  toggleSelectMode: (force?: boolean) => void;
  toggleSelectedId: (id: string) => void;
  selectIds: (ids: string[]) => void;
  clearSelection: () => void;
  bulkRecategorize: (ids: string[], categoryId: string) => void;

  showToast: (message: string, undoAvailable?: boolean) => void;
  dismissToast: () => void;

  feedAquariumFish: (fishId?: string, count?: number) => void;
  renameAquariumFish: (fishId: string, name: string) => void;

  importSnapshot: (snapshot: FlowSnapshot) => void;
  resetDemo: () => void;
  wipeToScratch: () => void;
  startFresh: (
    currency: CurrencyCode,
    workspace: WorkspaceScope,
    walletName: string,
    initialMinor: number,
    options?: FreshSetupOptions,
  ) => void;
}

let activeStorageAdapter: StorageAdapter = webStorage;
const BUSINESS_SWATCH_CYCLE: CategorySwatch[] = [
  'slate',
  'ochre',
  'sage',
  'aqua',
  'terracotta',
  'brick',
  'stone',
  'indigo',
];
let idCounter = 1;
let toastCounter = 1;
let lastDeletedRecord: { tx: Transaction; index: number } | null = null;

export function setFlowStorageAdapter(adapter: StorageAdapter): void {
  activeStorageAdapter = adapter;
}

function generateId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

function generateSerialCode(workspace: WorkspaceScope, existingCount: number): string {
  const year = new Date().getFullYear();
  const seq = String(existingCount + 1).padStart(4, '0');
  return workspace === 'business' ? `FLW-BIZ-${year}-${seq}` : `FLW-${year}-${seq}`;
}

function persistSnapshot(snapshot: FlowSnapshot): void {
  void activeStorageAdapter.save(snapshot).catch(() => {
    // Non-blocking persistence fallback.
  });
}

function nextToast(message: string, undoAvailable = false): FlowToast {
  toastCounter += 1;
  return { id: toastCounter, message, undoAvailable };
}

/**
 * Business that new records should be stamped with: the active business when the
 * target workspace is 'business', otherwise undefined (Personal records carry no businessId).
 */
function scopeBusinessId(snapshot: FlowSnapshot, workspace: WorkspaceScope): string | undefined {
  return workspace === 'business' ? snapshot.activeBusinessId : undefined;
}

function businessOf(item: { businessId?: string }, snapshot: FlowSnapshot): string {
  return item.businessId ?? snapshot.businesses[0]?.id ?? LEGACY_BUSINESS_ID;
}

function assertWorkspaceConsistency(
  snapshot: FlowSnapshot,
  workspace: WorkspaceScope,
  refs: { walletId?: string; toWalletId?: string; categoryId?: string },
  businessId?: string,
): void {
  const wrongBusiness = (item: { workspace: WorkspaceScope; businessId?: string }) =>
    workspace === 'business' &&
    item.workspace === 'business' &&
    businessId !== undefined &&
    businessOf(item, snapshot) !== businessId;

  if (refs.walletId) {
    const wallet = snapshot.wallets.find((w) => w.id === refs.walletId);
    if (wallet && wallet.workspace !== workspace) {
      throw new Error('Workspace mismatch on source wallet');
    }
    if (wallet && wrongBusiness(wallet)) {
      throw new Error('Business mismatch on source wallet');
    }
  }
  if (refs.toWalletId) {
    const targetWallet = snapshot.wallets.find((w) => w.id === refs.toWalletId);
    if (targetWallet && targetWallet.workspace !== workspace) {
      throw new Error('Workspace mismatch on destination wallet');
    }
    if (targetWallet && wrongBusiness(targetWallet)) {
      throw new Error('Business mismatch on destination wallet');
    }
  }
  if (refs.categoryId) {
    const category = snapshot.categories.find((c) => c.id === refs.categoryId);
    if (category && category.workspace !== workspace) {
      throw new Error('Workspace mismatch on category');
    }
    if (category && wrongBusiness(category)) {
      throw new Error('Business mismatch on category');
    }
  }
}

export const useFlowStore = create<FlowStoreState>((set, get) => ({
  snapshot: createBlankInitialSnapshot(),
  hydrated: false,
  selectedIds: [],
  selectMode: false,
  toast: null,

  async hydrate(adapter?: StorageAdapter) {
    if (adapter) {
      activeStorageAdapter = adapter;
    }
    const loaded = await activeStorageAdapter.load();
    if (loaded) {
      set({
        snapshot: normalizeSnapshot(loaded),
        hydrated: true,
        selectedIds: [],
        selectMode: false,
      });
    } else {
      set({
        snapshot: createBlankInitialSnapshot(),
        hydrated: true,
        selectedIds: [],
        selectMode: false,
      });
    }
  },

  setWorkspace(ws: WorkspaceScope) {
    const current = get().snapshot;
    if (current.activeWorkspace === ws) {
      set({ selectedIds: [], selectMode: false });
      return;
    }
    const next: FlowSnapshot = { ...current, activeWorkspace: ws };
    set({
      snapshot: next,
      selectedIds: [],
      selectMode: false,
    });
    persistSnapshot(next);
  },

  toggleWorkspace() {
    const nextWs: WorkspaceScope =
      get().snapshot.activeWorkspace === 'personal' ? 'business' : 'personal';
    get().setWorkspace(nextWs);
  },

  setActiveBusiness(businessId: string) {
    const current = get().snapshot;
    if (!current.businesses.some((biz) => biz.id === businessId)) return;
    if (current.activeBusinessId === businessId) {
      set({ selectedIds: [], selectMode: false });
      return;
    }
    const next: FlowSnapshot = { ...current, activeBusinessId: businessId };
    set({
      snapshot: next,
      selectedIds: [],
      selectMode: false,
    });
    persistSnapshot(next);
  },

  addBusiness(name: string, swatch?: CategorySwatch, logoDataUrl?: string): BusinessProfile {
    const current = get().snapshot;
    const cleanName = name.trim() || 'New business';
    const cleanLogo = sanitizeLogoDataUrl(logoDataUrl);

    const duplicate = current.businesses.find(
      (biz) => biz.name.toLowerCase() === cleanName.toLowerCase(),
    );
    if (duplicate) {
      const switched: FlowSnapshot = {
        ...current,
        activeWorkspace: 'business',
        activeBusinessId: duplicate.id,
      };
      set({ snapshot: switched, selectedIds: [], selectMode: false });
      persistSnapshot(switched);
      return duplicate;
    }

    const businessSwatch: CategorySwatch =
      swatch ?? BUSINESS_SWATCH_CYCLE[current.businesses.length % BUSINESS_SWATCH_CYCLE.length];
    const business: BusinessProfile = {
      id: generateId('biz'),
      name: cleanName,
      swatch: businessSwatch,
      ...(cleanLogo ? { logoDataUrl: cleanLogo } : {}),
    };
    const businessId = business.id;

    const wallet: Wallet = {
      id: generateId('w'),
      workspace: 'business',
      businessId,
      name: 'Operating Wallet',
      type: 'business-operating',
      finish: 'slate',
      initialBalanceMinor: 0,
      isDefault: true,
    };

    const starterCategories: Category[] = [
      { name: 'Supplies', swatch: 'ochre', icon: 'package', kind: 'expense' },
      { name: 'Food', swatch: 'brick', icon: 'utensils', kind: 'expense' },
      { name: 'Transportation', swatch: 'aqua', icon: 'truck', kind: 'expense' },
      { name: 'Client Sales', swatch: 'sage', icon: 'briefcase', kind: 'income' },
    ].map((entry) => ({
      id: generateId('cat'),
      workspace: 'business' as const,
      businessId,
      ...entry,
      kind: entry.kind as Category['kind'],
      swatch: entry.swatch as CategorySwatch,
    }));

    const next: FlowSnapshot = {
      ...current,
      activeWorkspace: 'business',
      businesses: [...current.businesses, business],
      activeBusinessId: businessId,
      wallets: [...current.wallets, wallet],
      categories: [...current.categories, ...starterCategories],
    };
    set({
      snapshot: next,
      selectedIds: [],
      selectMode: false,
      toast: nextToast(`Added business ${business.name}`, false),
    });
    persistSnapshot(next);
    return business;
  },

  updateBusiness(
    businessId: string,
    patch: { name?: string; swatch?: CategorySwatch; logoDataUrl?: string | null },
  ) {
    const current = get().snapshot;
    const existing = current.businesses.find((biz) => biz.id === businessId);
    if (!existing) return;

    const nextName =
      patch.name !== undefined ? patch.name.trim() || existing.name : existing.name;
    const nextSwatch = patch.swatch ?? existing.swatch;

    let nextLogo: string | undefined = existing.logoDataUrl;
    if (patch.logoDataUrl === null || patch.logoDataUrl === '') {
      nextLogo = undefined;
    } else if (patch.logoDataUrl !== undefined) {
      nextLogo = sanitizeLogoDataUrl(patch.logoDataUrl);
    }

    const updatedBiz: BusinessProfile = {
      id: existing.id,
      name: nextName,
      swatch: nextSwatch,
      ...(nextLogo ? { logoDataUrl: nextLogo } : {}),
    };

    const next: FlowSnapshot = {
      ...current,
      businesses: current.businesses.map((biz) => (biz.id === businessId ? updatedBiz : biz)),
    };
    set({
      snapshot: next,
      toast: nextToast(`Updated ${nextName}`, false),
    });
    persistSnapshot(next);
  },

  renameBusiness(businessId: string, name: string) {
    const cleanName = name.trim();
    if (!cleanName) return;
    get().updateBusiness(businessId, { name: cleanName });
  },

  deleteBusiness(businessId: string) {
    const current = get().snapshot;
    const target = current.businesses.find((biz) => biz.id === businessId);
    if (!target) return;

    const remainingBusinesses = current.businesses.filter((biz) => biz.id !== businessId);
    const matchesDeletedBiz = (item: { workspace: WorkspaceScope; businessId?: string }) =>
      item.workspace === 'business' && businessOf(item, current) === businessId;

    const nextActiveBusinessId =
      current.activeBusinessId === businessId
        ? (remainingBusinesses[0]?.id ?? '')
        : current.activeBusinessId;
    const nextWorkspace: WorkspaceScope =
      remainingBusinesses.length === 0 && current.activeWorkspace === 'business'
        ? 'personal'
        : current.activeWorkspace;

    const next: FlowSnapshot = {
      ...current,
      activeWorkspace: nextWorkspace,
      businesses: remainingBusinesses,
      activeBusinessId: nextActiveBusinessId,
      wallets: current.wallets.filter((w) => !matchesDeletedBiz(w)),
      categories: current.categories.filter((c) => !matchesDeletedBiz(c)),
      transactions: current.transactions.filter((tx) => !matchesDeletedBiz(tx)),
      guards: current.guards.filter((g) => !matchesDeletedBiz(g)),
      goals: current.goals.filter((g) => !matchesDeletedBiz(g)),
    };

    if (lastDeletedRecord && matchesDeletedBiz(lastDeletedRecord.tx)) {
      lastDeletedRecord = null;
    }

    set({
      snapshot: next,
      selectedIds: [],
      selectMode: false,
      toast: nextToast(`Deleted business ${target.name}`, false),
    });
    persistSnapshot(next);
  },

  togglePrivacy() {
    const current = get().snapshot;
    const next: FlowSnapshot = {
      ...current,
      preferences: {
        ...current.preferences,
        privacyEnabled: !current.preferences.privacyEnabled,
      },
    };
    set({ snapshot: next });
    persistSnapshot(next);
  },

  setPrivacyStyle(style: PrivacyStyle) {
    const current = get().snapshot;
    const next: FlowSnapshot = {
      ...current,
      preferences: {
        ...current.preferences,
        privacyStyle: style,
      },
    };
    set({ snapshot: next });
    persistSnapshot(next);
  },

  setTheme(theme: ThemeMode) {
    const current = get().snapshot;
    const next: FlowSnapshot = {
      ...current,
      preferences: {
        ...current.preferences,
        theme: normalizeTheme(theme),
      },
    };
    set({ snapshot: next });
    persistSnapshot(next);
  },

  setCurrency(currency: CurrencyCode) {
    const current = get().snapshot;
    const next: FlowSnapshot = {
      ...current,
      preferences: {
        ...current.preferences,
        currency,
      },
    };
    set({ snapshot: next });
    persistSnapshot(next);
  },

  setOnboarded(val: boolean) {
    const current = get().snapshot;
    const next: FlowSnapshot = {
      ...current,
      preferences: {
        ...current.preferences,
        onboarded: val,
      },
    };
    set({ snapshot: next });
    persistSnapshot(next);
  },

  setDefaultSuit(suitId: SuitId) {
    const current = get().snapshot;
    const next: FlowSnapshot = {
      ...current,
      mascotPrefs: {
        ...current.mascotPrefs,
        defaultSuitId: suitId,
      },
    };
    set({ snapshot: next });
    persistSnapshot(next);
  },

  setAppIcon(suitId: SuitId) {
    const current = get().snapshot;
    const next: FlowSnapshot = {
      ...current,
      mascotPrefs: {
        ...current.mascotPrefs,
        appIconId: suitId,
      },
    };
    set({ snapshot: next });
    persistSnapshot(next);
  },

  setAutoTailor(val: boolean) {
    const current = get().snapshot;
    const next: FlowSnapshot = {
      ...current,
      mascotPrefs: {
        ...current.mascotPrefs,
        autoTailor: val,
      },
    };
    set({ snapshot: next });
    persistSnapshot(next);
  },

  setFishColor(fishColor: FishColorId) {
    const current = get().snapshot;
    const next: FlowSnapshot = {
      ...current,
      mascotPrefs: {
        ...current.mascotPrefs,
        fishColor,
      },
    };
    set({ snapshot: next });
    persistSnapshot(next);
  },

  setSuitColor(suitColor: SuitColorId) {
    const current = get().snapshot;
    const next: FlowSnapshot = {
      ...current,
      mascotPrefs: {
        ...current.mascotPrefs,
        suitColor,
      },
    };
    set({ snapshot: next });
    persistSnapshot(next);
  },

  boopMascot() {
    const current = get().snapshot;
    const next: FlowSnapshot = {
      ...current,
      mascotPrefs: {
        ...current.mascotPrefs,
        boopCount: current.mascotPrefs.boopCount + 1,
      },
    };
    set({ snapshot: next });
    persistSnapshot(next);
  },

  addTransaction(input: AddTransactionInput): Transaction {
    const current = get().snapshot;
    const workspace = input.workspace ?? current.activeWorkspace;
    const amountMinor = Math.max(0, Math.round(input.amountMinor));
    const businessId = scopeBusinessId(current, workspace);

    assertWorkspaceConsistency(
      current,
      workspace,
      {
        walletId: input.walletId,
        toWalletId: input.toWalletId,
        categoryId: input.categoryId,
      },
      businessId,
    );

    const created: Transaction = {
      id: generateId('tx'),
      workspace,
      ...(businessId ? { businessId } : {}),
      type: input.type,
      amountMinor,
      walletId: input.walletId,
      toWalletId: input.toWalletId,
      categoryId: input.categoryId,
      merchant: (input.merchant ?? '').trim(),
      note: (input.note ?? '').trim(),
      timestamp: input.timestamp ?? new Date().toISOString(),
      tags: input.tags,
      goalId: input.goalId,
      serialCode: generateSerialCode(workspace, current.transactions.length),
    };

    const next: FlowSnapshot = {
      ...current,
      transactions: [created, ...current.transactions],
    };

    const categoryName =
      current.categories.find((c) => c.id === created.categoryId)?.name ?? 'entry';
    const formatted = formatMoney(created.amountMinor, current.preferences.currency, {
      signed: created.type,
    });

    set({
      snapshot: next,
      toast: nextToast(`Logged ${formatted} under ${categoryName}`, false),
    });
    persistSnapshot(next);
    return created;
  },

  updateTransaction(id, patch) {
    const current = get().snapshot;
    const existing = current.transactions.find((tx) => tx.id === id);
    if (!existing) return;

    assertWorkspaceConsistency(
      current,
      existing.workspace,
      {
        walletId: patch.walletId,
        toWalletId: patch.toWalletId,
        categoryId: patch.categoryId,
      },
      existing.workspace === 'business' ? businessOf(existing, current) : undefined,
    );

    const nextTransactions = current.transactions.map((tx) =>
      tx.id === id
        ? {
            ...tx,
            ...patch,
            amountMinor:
              patch.amountMinor !== undefined
                ? Math.max(0, Math.round(patch.amountMinor))
                : tx.amountMinor,
            id: tx.id,
            workspace: tx.workspace,
            businessId: tx.businessId,
          }
        : tx,
    );

    const next: FlowSnapshot = {
      ...current,
      transactions: nextTransactions,
    };
    set({
      snapshot: next,
      toast: nextToast('Entry updated', false),
    });
    persistSnapshot(next);
  },

  deleteTransaction(id: string) {
    const current = get().snapshot;
    const index = current.transactions.findIndex((tx) => tx.id === id);
    if (index === -1) return;

    const removed = current.transactions[index];
    lastDeletedRecord = { tx: removed, index };

    const nextTransactions = current.transactions.filter((tx) => tx.id !== id);
    const nextSelected = get().selectedIds.filter((selectedId) => selectedId !== id);
    const next: FlowSnapshot = {
      ...current,
      transactions: nextTransactions,
    };

    set({
      snapshot: next,
      selectedIds: nextSelected,
      selectMode: nextSelected.length > 0 ? get().selectMode : false,
      toast: nextToast('Entry removed', true),
    });
    persistSnapshot(next);
  },

  undoLastDelete() {
    if (!lastDeletedRecord) return;
    const { tx, index } = lastDeletedRecord;
    lastDeletedRecord = null;

    const current = get().snapshot;
    const restored = [...current.transactions];
    const insertAt = Math.min(Math.max(0, index), restored.length);
    restored.splice(insertAt, 0, tx);

    const next: FlowSnapshot = {
      ...current,
      transactions: restored,
    };
    set({
      snapshot: next,
      toast: nextToast('Entry restored', false),
    });
    persistSnapshot(next);
  },

  addWallet(input: AddWalletInput): Wallet {
    const current = get().snapshot;
    const workspace = input.workspace ?? current.activeWorkspace;
    const businessId = scopeBusinessId(current, workspace);
    const created: Wallet = {
      ...input,
      id: generateId('w'),
      workspace,
      ...(businessId ? { businessId } : {}),
      name: input.name.trim() || 'Wallet',
      initialBalanceMinor: Math.round(input.initialBalanceMinor),
    };

    const updatedWallets = created.isDefault
      ? current.wallets.map((w) =>
          matchesScope(w, workspace, businessId, current.businesses[0]?.id)
            ? { ...w, isDefault: false }
            : w,
        )
      : current.wallets;

    const next: FlowSnapshot = {
      ...current,
      wallets: [...updatedWallets, created],
    };
    set({
      snapshot: next,
      toast: nextToast(`Added wallet ${created.name}`, false),
    });
    persistSnapshot(next);
    return created;
  },

  updateWallet(id, patch) {
    const current = get().snapshot;
    const target = current.wallets.find((w) => w.id === id);
    if (!target) return;

    const cleanName =
      patch.name !== undefined ? patch.name.trim() || target.name : target.name;

    const updatedWallets = current.wallets.map((w) => {
      if (w.id === id) {
        return {
          ...w,
          ...patch,
          name: cleanName,
          initialBalanceMinor:
            patch.initialBalanceMinor !== undefined
              ? Math.round(patch.initialBalanceMinor)
              : w.initialBalanceMinor,
          id: w.id,
          workspace: w.workspace,
          businessId: w.businessId,
        };
      }
      if (
        patch.isDefault &&
        w.workspace === target.workspace &&
        (target.workspace !== 'business' || businessOf(w, current) === businessOf(target, current))
      ) {
        return { ...w, isDefault: false };
      }
      return w;
    });

    const next: FlowSnapshot = {
      ...current,
      wallets: updatedWallets,
    };

    const editedDetails =
      patch.name !== undefined ||
      patch.type !== undefined ||
      patch.finish !== undefined ||
      patch.initialBalanceMinor !== undefined ||
      patch.lastFour !== undefined ||
      patch.creditLimitMinor !== undefined;

    set({
      snapshot: next,
      ...(editedDetails
        ? { toast: nextToast(`Updated wallet ${cleanName}`, false) }
        : patch.isDefault
          ? { toast: nextToast(`${cleanName} set as default`, false) }
          : {}),
    });
    persistSnapshot(next);
  },

  addCategory(input: AddCategoryInput): Category {
    const current = get().snapshot;
    const workspace = input.workspace ?? current.activeWorkspace;
    const businessId = scopeBusinessId(current, workspace);
    const cleanName = input.name.trim() || 'Custom';

    const existing = current.categories.find(
      (c) =>
        matchesScope(c, workspace, businessId, current.businesses[0]?.id) &&
        c.kind === input.kind &&
        c.name.toLowerCase() === cleanName.toLowerCase(),
    );
    if (existing) {
      return existing;
    }

    const created: Category = {
      id: generateId('cat'),
      workspace,
      ...(businessId ? { businessId } : {}),
      name: cleanName,
      swatch: input.swatch,
      icon: input.icon,
      kind: input.kind,
      isCustom: input.isCustom ?? true,
    };

    const next: FlowSnapshot = {
      ...current,
      categories: [...current.categories, created],
    };
    set({
      snapshot: next,
      toast: nextToast(`Added category ${created.name}`, false),
    });
    persistSnapshot(next);
    return created;
  },

  updateCategory(id, patch) {
    const current = get().snapshot;
    const target = current.categories.find((c) => c.id === id);
    if (!target) return;

    const nextName =
      patch.name !== undefined ? patch.name.trim() || target.name : target.name;
    const nextKind = patch.kind ?? target.kind;

    const duplicate = current.categories.find(
      (c) =>
        c.id !== id &&
        c.workspace === target.workspace &&
        (target.workspace !== 'business' || businessOf(c, current) === businessOf(target, current)) &&
        c.kind === nextKind &&
        c.name.toLowerCase() === nextName.toLowerCase(),
    );
    if (duplicate) {
      set({
        toast: nextToast(`${duplicate.name} already exists`, false),
      });
      return;
    }

    const next: FlowSnapshot = {
      ...current,
      categories: current.categories.map((c) =>
        c.id === id
          ? {
              ...c,
              ...patch,
              name: nextName,
              kind: nextKind,
              id: c.id,
              workspace: c.workspace,
              businessId: c.businessId,
            }
          : c,
      ),
    };
    set({
      snapshot: next,
      toast: nextToast(`Updated category ${nextName}`, false),
    });
    persistSnapshot(next);
  },

  deleteCategory(id: string) {
    const current = get().snapshot;
    const target = current.categories.find((c) => c.id === id);
    if (!target) return;

    const next: FlowSnapshot = {
      ...current,
      categories: current.categories.filter((c) => c.id !== id),
      guards: current.guards.filter((g) => g.categoryId !== id),
    };
    set({
      snapshot: next,
      toast: nextToast(`Removed category ${target.name}`, false),
    });
    persistSnapshot(next);
  },

  upsertGuard(categoryId: string, limitMinor: number): BudgetGuard {
    const current = get().snapshot;
    const category = current.categories.find((c) => c.id === categoryId);
    const workspace = category?.workspace ?? current.activeWorkspace;
    const businessId =
      workspace === 'business'
        ? category
          ? businessOf(category, current)
          : current.activeBusinessId
        : undefined;
    const safeLimit = Math.max(0, Math.round(limitMinor));

    const existing = current.guards.find(
      (g) =>
        g.workspace === workspace &&
        g.categoryId === categoryId &&
        (workspace !== 'business' || businessOf(g, current) === businessId),
    );

    if (existing) {
      const updated: BudgetGuard = { ...existing, limitMinor: safeLimit };
      const next: FlowSnapshot = {
        ...current,
        guards: current.guards.map((g) => (g.id === existing.id ? updated : g)),
      };
      set({
        snapshot: next,
        toast: nextToast('Flow guard updated', false),
      });
      persistSnapshot(next);
      return updated;
    }

    const created: BudgetGuard = {
      id: generateId('guard'),
      workspace,
      ...(businessId ? { businessId } : {}),
      categoryId,
      limitMinor: safeLimit,
      period: 'monthly',
    };
    const next: FlowSnapshot = {
      ...current,
      guards: [...current.guards, created],
    };
    set({
      snapshot: next,
      toast: nextToast('Flow guard saved', false),
    });
    persistSnapshot(next);
    return created;
  },

  deleteGuard(id: string) {
    const current = get().snapshot;
    const next: FlowSnapshot = {
      ...current,
      guards: current.guards.filter((g) => g.id !== id),
    };
    set({
      snapshot: next,
      toast: nextToast('Flow guard removed', false),
    });
    persistSnapshot(next);
  },

  addGoal(input: AddGoalInput): SavingsGoal {
    const current = get().snapshot;
    const workspace = input.workspace ?? current.activeWorkspace;
    const businessId = scopeBusinessId(current, workspace);
    const nowIso = new Date().toISOString();
    const initialSaved = Math.max(0, Math.round(input.savedMinor ?? 0));
    const initialContributions: GoalContribution[] =
      initialSaved > 0
        ? [
            {
              id: generateId('gcon'),
              amountMinor: initialSaved,
              timestamp: nowIso,
              note: 'Starting balance',
            },
          ]
        : [];

    const created: SavingsGoal = {
      id: generateId('goal'),
      workspace,
      ...(businessId ? { businessId } : {}),
      name: input.name.trim() || 'Savings pot',
      targetMinor: Math.max(0, Math.round(input.targetMinor)),
      savedMinor: initialSaved,
      icon: input.icon,
      swatch: input.swatch,
      targetDate: input.targetDate,
      ...(input.imageDataUrl ? { imageDataUrl: input.imageDataUrl } : {}),
      ...(input.productUrl?.trim() ? { productUrl: input.productUrl.trim() } : {}),
      ...(input.note?.trim() ? { note: input.note.trim() } : {}),
      ...(input.locked ? { locked: true } : {}),
      createdAt: nowIso,
      contributions: initialContributions,
    };

    const next: FlowSnapshot = {
      ...current,
      goals: [...current.goals, created],
    };
    set({
      snapshot: next,
      toast: nextToast(`Created pot ${created.name}`, false),
    });
    persistSnapshot(next);
    return created;
  },

  updateGoal(goalId: string, patch: UpdateGoalPatch) {
    const current = get().snapshot;
    const target = current.goals.find((g) => g.id === goalId);
    if (!target) return;

    const updatedGoals = current.goals.map((g) => {
      if (g.id !== goalId) return g;
      return {
        ...g,
        ...(patch.name !== undefined ? { name: patch.name.trim() || g.name } : {}),
        ...(patch.targetMinor !== undefined
          ? { targetMinor: Math.max(1, Math.round(patch.targetMinor)) }
          : {}),
        ...(patch.targetDate !== undefined ? { targetDate: patch.targetDate || undefined } : {}),
        ...(patch.icon !== undefined ? { icon: patch.icon } : {}),
        ...(patch.swatch !== undefined ? { swatch: patch.swatch } : {}),
        ...(patch.imageDataUrl !== undefined
          ? { imageDataUrl: patch.imageDataUrl || undefined }
          : {}),
        ...(patch.productUrl !== undefined
          ? { productUrl: patch.productUrl.trim() || undefined }
          : {}),
        ...(patch.note !== undefined ? { note: patch.note.trim() || undefined } : {}),
        ...(patch.locked !== undefined ? { locked: patch.locked } : {}),
      };
    });

    const next: FlowSnapshot = {
      ...current,
      goals: updatedGoals,
    };
    set({
      snapshot: next,
      toast: nextToast(`Updated ${patch.name?.trim() || target.name}`, false),
    });
    persistSnapshot(next);
  },

  topUpGoal(goalId: string, amountMinor: number, fromWalletId?: string, note?: string) {
    const current = get().snapshot;
    const safeAmount = Math.max(0, Math.round(amountMinor));
    if (safeAmount <= 0) return;

    const goal = current.goals.find((g) => g.id === goalId);
    if (!goal) return;

    const nowIso = new Date().toISOString();
    const contribution: GoalContribution = {
      id: generateId('gcon'),
      amountMinor: safeAmount,
      timestamp: nowIso,
      ...(fromWalletId ? { walletId: fromWalletId } : {}),
      note: note?.trim() || 'Deposit',
    };

    const updatedGoals = current.goals.map((g) =>
      g.id === goalId
        ? {
            ...g,
            savedMinor: g.savedMinor + safeAmount,
            contributions: [contribution, ...(g.contributions ?? [])].slice(0, 60),
          }
        : g,
    );

    let nextTransactions = current.transactions;
    if (fromWalletId) {
      const sourceWallet = current.wallets.find(
        (w) =>
          w.id === fromWalletId &&
          w.workspace === goal.workspace &&
          (goal.workspace !== 'business' || businessOf(w, current) === businessOf(goal, current)),
      );
      if (sourceWallet) {
        const wsCategories = current.categories.filter(
          (c) =>
            c.workspace === goal.workspace &&
            (goal.workspace !== 'business' || businessOf(c, current) === businessOf(goal, current)),
        );
        const savingsCategory =
          wsCategories.find((c) => c.kind === 'transfer') ??
          wsCategories.find((c) => c.name.toLowerCase().includes('saving')) ??
          wsCategories[0];

        const topUpTx: Transaction = {
          id: generateId('tx'),
          workspace: goal.workspace,
          ...(goal.workspace === 'business' ? { businessId: businessOf(goal, current) } : {}),
          type: 'transfer',
          amountMinor: safeAmount,
          walletId: sourceWallet.id,
          categoryId: savingsCategory?.id ?? 'savings',
          merchant: goal.name,
          note: note?.trim() || 'Savings pot top-up',
          timestamp: nowIso,
          goalId: goal.id,
          serialCode: generateSerialCode(goal.workspace, current.transactions.length),
        };
        nextTransactions = [topUpTx, ...current.transactions];
      }
    }

    const next: FlowSnapshot = {
      ...current,
      goals: updatedGoals,
      transactions: nextTransactions,
    };

    const formatted = formatMoney(safeAmount, current.preferences.currency);
    set({
      snapshot: next,
      toast: nextToast(`Added ${formatted} to ${goal.name}`, false),
    });
    persistSnapshot(next);
  },

  withdrawFromGoal(goalId: string, amountMinor: number, toWalletId?: string, note?: string) {
    const current = get().snapshot;
    const goal = current.goals.find((g) => g.id === goalId);
    if (!goal || goal.savedMinor <= 0) return;

    const safeAmount = Math.min(goal.savedMinor, Math.max(0, Math.round(amountMinor)));
    if (safeAmount <= 0) return;

    const nowIso = new Date().toISOString();
    const contribution: GoalContribution = {
      id: generateId('gcon'),
      amountMinor: -safeAmount,
      timestamp: nowIso,
      ...(toWalletId ? { walletId: toWalletId } : {}),
      note: note?.trim() || 'Early withdrawal',
    };

    const updatedGoals = current.goals.map((g) =>
      g.id === goalId
        ? {
            ...g,
            savedMinor: Math.max(0, g.savedMinor - safeAmount),
            contributions: [contribution, ...(g.contributions ?? [])].slice(0, 60),
          }
        : g,
    );

    let nextTransactions = current.transactions;
    if (toWalletId) {
      const destWallet = current.wallets.find(
        (w) =>
          w.id === toWalletId &&
          w.workspace === goal.workspace &&
          (goal.workspace !== 'business' || businessOf(w, current) === businessOf(goal, current)),
      );
      if (destWallet) {
        const wsCategories = current.categories.filter(
          (c) =>
            c.workspace === goal.workspace &&
            (goal.workspace !== 'business' || businessOf(c, current) === businessOf(goal, current)),
        );
        const savingsCategory =
          wsCategories.find((c) => c.kind === 'transfer') ??
          wsCategories.find((c) => c.name.toLowerCase().includes('saving')) ??
          wsCategories[0];

        const refundTx: Transaction = {
          id: generateId('tx'),
          workspace: goal.workspace,
          ...(goal.workspace === 'business' ? { businessId: businessOf(goal, current) } : {}),
          type: 'transfer',
          amountMinor: safeAmount,
          walletId: 'goal-pot',
          toWalletId: destWallet.id,
          categoryId: savingsCategory?.id ?? 'savings',
          merchant: goal.name,
          note: note?.trim() || 'Withdrawn from savings pot',
          timestamp: nowIso,
          goalId: goal.id,
          serialCode: generateSerialCode(goal.workspace, current.transactions.length),
        };
        nextTransactions = [refundTx, ...current.transactions];
      }
    }

    const next: FlowSnapshot = {
      ...current,
      goals: updatedGoals,
      transactions: nextTransactions,
    };

    const formatted = formatMoney(safeAmount, current.preferences.currency);
    set({
      snapshot: next,
      toast: nextToast(`Withdrew ${formatted} from ${goal.name}`, false),
    });
    persistSnapshot(next);
  },

  markGoalBought(goalId: string, options?: MarkGoalBoughtOptions) {
    const current = get().snapshot;
    const goal = current.goals.find((g) => g.id === goalId);
    if (!goal) return;

    const nowIso = new Date().toISOString();
    let nextTransactions = current.transactions;
    let boughtTransactionId: string | undefined;

    if (options?.logExpense !== false) {
      const wsCategories = current.categories.filter(
        (c) =>
          c.workspace === goal.workspace &&
          (goal.workspace !== 'business' || businessOf(c, current) === businessOf(goal, current)),
      );
      const expenseCategory =
        wsCategories.find((c) => c.id === options?.categoryId) ??
        wsCategories.find((c) => c.kind === 'expense') ??
        wsCategories[0];

      const txId = generateId('tx');
      boughtTransactionId = txId;
      const purchaseTx: Transaction = {
        id: txId,
        workspace: goal.workspace,
        ...(goal.workspace === 'business' ? { businessId: businessOf(goal, current) } : {}),
        type: 'expense',
        amountMinor: Math.max(goal.savedMinor, goal.targetMinor),
        walletId: options?.walletId || 'goal-pot',
        categoryId: expenseCategory?.id ?? 'shopping',
        merchant: goal.name,
        note: options?.note?.trim() || 'Bought from Dream Vault (100% saved)',
        timestamp: nowIso,
        tags: ['dream-vault', 'bought'],
        goalId: goal.id,
        serialCode: generateSerialCode(goal.workspace, current.transactions.length),
      };
      nextTransactions = [purchaseTx, ...current.transactions];
    }

    const updatedGoals = current.goals.map((g) =>
      g.id === goalId
        ? {
            ...g,
            boughtAt: nowIso,
            ...(boughtTransactionId ? { boughtTransactionId } : {}),
          }
        : g,
    );

    const next: FlowSnapshot = {
      ...current,
      goals: updatedGoals,
      transactions: nextTransactions,
    };

    set({
      snapshot: next,
      toast: nextToast(`Unlocked ${goal.name}! Moved to Trophy Shelf`, false),
    });
    persistSnapshot(next);
  },

  deleteGoal(goalId: string) {
    const current = get().snapshot;
    const target = current.goals.find((g) => g.id === goalId);
    if (!target) return;

    const next: FlowSnapshot = {
      ...current,
      goals: current.goals.filter((g) => g.id !== goalId),
    };
    set({
      snapshot: next,
      toast: nextToast(`Deleted pot ${target.name}`, false),
    });
    persistSnapshot(next);
  },

  toggleSelectMode(force?: boolean) {
    const nextMode = force !== undefined ? force : !get().selectMode;
    set({
      selectMode: nextMode,
      selectedIds: nextMode ? get().selectedIds : [],
    });
  },

  toggleSelectedId(id: string) {
    const { snapshot, selectedIds } = get();
    const tx = snapshot.transactions.find(
      (item) =>
        item.id === id &&
        matchesScope(item, snapshot.activeWorkspace, snapshot.activeBusinessId, snapshot.businesses[0]?.id),
    );
    if (!tx) return;

    const exists = selectedIds.includes(id);
    const nextIds = exists
      ? selectedIds.filter((item) => item !== id)
      : [...selectedIds, id];

    set({
      selectedIds: nextIds,
      selectMode: nextIds.length > 0 ? true : get().selectMode,
    });
  },

  selectIds(ids: string[]) {
    const { snapshot } = get();
    const wsIds = new Set(
      snapshot.transactions
        .filter((tx) =>
          matchesScope(tx, snapshot.activeWorkspace, snapshot.activeBusinessId, snapshot.businesses[0]?.id),
        )
        .map((tx) => tx.id),
    );
    const filtered = Array.from(new Set(ids)).filter((id) => wsIds.has(id));
    set({
      selectedIds: filtered,
      selectMode: filtered.length > 0,
    });
  },

  clearSelection() {
    set({ selectedIds: [], selectMode: false });
  },

  bulkRecategorize(ids: string[], categoryId: string) {
    const current = get().snapshot;
    const workspace = current.activeWorkspace;
    const validCategory = current.categories.find(
      (c) =>
        c.id === categoryId &&
        matchesScope(c, workspace, current.activeBusinessId, current.businesses[0]?.id),
    );
    if (!validCategory) return;

    const idSet = new Set(ids);
    let updatedCount = 0;

    const nextTransactions = current.transactions.map((tx) => {
      if (
        idSet.has(tx.id) &&
        matchesScope(tx, workspace, current.activeBusinessId, current.businesses[0]?.id)
      ) {
        updatedCount += 1;
        return { ...tx, categoryId: validCategory.id };
      }
      return tx;
    });

    if (updatedCount === 0) return;

    const next: FlowSnapshot = {
      ...current,
      transactions: nextTransactions,
    };

    const label = updatedCount === 1 ? 'entry' : 'entries';
    set({
      snapshot: next,
      toast: nextToast(`Moved ${updatedCount} ${label} to ${validCategory.name}`, false),
    });
    persistSnapshot(next);
  },

  showToast(message: string, undoAvailable = false) {
    set({ toast: nextToast(message, undoAvailable) });
  },

  dismissToast() {
    set({ toast: null });
  },

  feedAquariumFish(fishId?: string, count = 1) {
    const current = get().snapshot;
    const prevAq = current.aquarium ?? createDefaultAquariumState();
    const minLen = Math.max(prevAq.fish.length, count);
    const list = [...prevAq.fish];
    while (list.length < minLen) {
      list.push(buildFishRecord(list.length));
    }

    const now = new Date().toISOString();
    const updatedFish = list.map((f) => {
      if (!fishId || f.id === fishId) {
        return {
          ...f,
          hunger: Math.min(100, f.hunger + 22),
          happiness: Math.min(100, f.happiness + 16),
          feedsCount: f.feedsCount + 1,
        };
      }
      return {
        ...f,
        hunger: Math.min(100, f.hunger + 8),
        happiness: Math.min(100, f.happiness + 6),
      };
    });

    const next: FlowSnapshot = {
      ...current,
      aquarium: {
        fish: updatedFish,
        totalFeeds: prevAq.totalFeeds + 1,
        lastFedAt: now,
      },
    };
    set({ snapshot: next });
    persistSnapshot(next);
  },

  renameAquariumFish(fishId: string, name: string) {
    const clean = name.trim().slice(0, 22);
    if (!clean) return;
    const current = get().snapshot;
    const prevAq = current.aquarium ?? createDefaultAquariumState();
    const list = [...prevAq.fish];
    const matchIdx = Number(fishId.replace('fish-', '')) - 1;
    while (matchIdx >= 0 && list.length <= matchIdx) {
      list.push(buildFishRecord(list.length));
    }

    const updatedFish = list.map((f) => (f.id === fishId ? { ...f, name: clean } : f));
    const next: FlowSnapshot = {
      ...current,
      aquarium: {
        ...prevAq,
        fish: updatedFish,
      },
    };
    set({
      snapshot: next,
      toast: nextToast(`Renamed fish to ${clean}`, false),
    });
    persistSnapshot(next);
  },

  importSnapshot(snapshot: FlowSnapshot) {
    lastDeletedRecord = null;
    const normalized = normalizeSnapshot(snapshot);
    set({
      snapshot: normalized,
      selectedIds: [],
      selectMode: false,
      toast: nextToast('Backup restored', false),
    });
    persistSnapshot(normalized);
  },

  resetDemo() {
    lastDeletedRecord = null;
    const seeded = createSeedSnapshot();
    set({
      snapshot: seeded,
      selectedIds: [],
      selectMode: false,
      toast: nextToast('Demo workspace restored', false),
    });
    persistSnapshot(seeded);
  },

  wipeToScratch() {
    lastDeletedRecord = null;
    const blank = createBlankInitialSnapshot();
    set({
      snapshot: blank,
      selectedIds: [],
      selectMode: false,
      toast: null,
    });
    void activeStorageAdapter.clear().catch(() => undefined);
    try {
      window.localStorage.removeItem('flow:intro-played:v1');
      window.localStorage.removeItem('flow:tour-done:v1');
      window.sessionStorage.removeItem('flow:intro-played');
      window.sessionStorage.removeItem('flow:tour-done');
    } catch {
      // Ignore storage restrictions.
    }
  },

  startFresh(
    currency: CurrencyCode,
    workspace: WorkspaceScope,
    walletName: string,
    initialMinor: number,
    options?: FreshSetupOptions,
  ) {
    lastDeletedRecord = null;
    const fresh = createFreshSnapshot(currency, workspace, walletName, initialMinor, options);
    set({
      snapshot: fresh,
      selectedIds: [],
      selectMode: false,
      toast: nextToast('Your FLOW ledger is ready', false),
    });
    persistSnapshot(fresh);
  },
}));
