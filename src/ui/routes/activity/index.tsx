import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  FolderEdit,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { webHaptics } from '../../../adapters/web/webHaptics';
import { SWATCH_VARS } from '../../../core/constants';
import { formatTimeShort } from '../../../core/dateUtils';
import {
  getActiveBusiness,
  getScopeLabel,
  getWorkspaceCategories,
  getWorkspaceTransactions,
  getWorkspaceWallets,
  groupTransactionsByDay,
} from '../../../core/ledger';
import { resolveActiveSuit } from '../../../core/mascotEngine';
import type { Category, Transaction, TransactionType, Wallet } from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { BottomSheet } from '../../components/BottomSheet';
import { CategoryBadge } from '../../components/CategoryBadge';
import { MoneyAmount } from '../../components/MoneyAmount';
import { TactileCard } from '../../components/TactileCard';
import { FlowPortrait } from '../../mascot/FlowPortrait';
import styles from './ActivityRoute.module.css';

type TypeFilter = 'all' | TransactionType;

const TYPE_OPTIONS: Array<{ value: TypeFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'expense', label: 'Spend' },
  { value: 'income', label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
];

const KIND_LABELS: Record<TransactionType, string> = {
  expense: 'Spend',
  income: 'Income',
  transfer: 'Transfer',
};

function computeSelectionHeadline(items: Transaction[]): {
  amountMinor: number;
  signed?: TransactionType;
  label: string;
} {
  let expense = 0;
  let income = 0;
  let transfer = 0;

  for (const tx of items) {
    if (tx.type === 'expense') expense += tx.amountMinor;
    else if (tx.type === 'income') income += tx.amountMinor;
    else if (tx.type === 'transfer') transfer += tx.amountMinor;
  }

  const hasExpense = expense > 0;
  const hasIncome = income > 0;
  const hasTransfer = transfer > 0;
  const isMixed =
    (hasExpense && hasIncome) ||
    (hasExpense && hasTransfer) ||
    (hasIncome && hasTransfer);

  if (isMixed) {
    const net = income - expense;
    return {
      amountMinor: Math.abs(net),
      signed: net > 0 ? 'income' : net < 0 ? 'expense' : undefined,
      label: 'net',
    };
  }

  if (hasExpense) {
    return {
      amountMinor: expense,
      signed: undefined,
      label: 'total',
    };
  }

  if (hasIncome) {
    return {
      amountMinor: income,
      signed: 'income',
      label: 'inflow',
    };
  }

  return {
    amountMinor: transfer,
    signed: 'transfer',
    label: 'moved',
  };
}

export function ActivityRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const snapshot = useFlowStore((s) => s.snapshot);
  const selectMode = useFlowStore((s) => s.selectMode);
  const selectedIds = useFlowStore((s) => s.selectedIds);
  const toggleSelectMode = useFlowStore((s) => s.toggleSelectMode);
  const toggleSelectedId = useFlowStore((s) => s.toggleSelectedId);
  const selectIds = useFlowStore((s) => s.selectIds);
  const clearSelection = useFlowStore((s) => s.clearSelection);
  const bulkRecategorize = useFlowStore((s) => s.bulkRecategorize);

  const activeWorkspace = snapshot.activeWorkspace;
  const activeBusinessId = snapshot.activeBusinessId;
  const activeBusiness = getActiveBusiness(snapshot);
  const scopeLabel = getScopeLabel(snapshot);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>(
    () => searchParams.get('category') ?? 'all',
  );
  const [walletFilter, setWalletFilter] = useState<string>('all');
  const [recatOpen, setRecatOpen] = useState(false);
  const [recatCategoryId, setRecatCategoryId] = useState<string>('');

  // Reset scope-dependent filters whenever workspace or active business changes.
  useEffect(() => {
    setCategoryFilter('all');
    setWalletFilter('all');
    setRecatOpen(false);
    setRecatCategoryId('');
  }, [activeWorkspace, activeBusinessId]);

  // Honor ?select=1 on mount / navigation to enter Select Mode cleanly.
  const selectParam = searchParams.get('select');
  useEffect(() => {
    if (selectParam === '1') {
      toggleSelectMode(true);
    }
  }, [selectParam, toggleSelectMode]);

  // Honor ?focus=search to focus the search input, then clear the transient query param.
  const focusParam = searchParams.get('focus');
  useEffect(() => {
    if (focusParam === 'search') {
      const frame = window.requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
      const next = new URLSearchParams(searchParams);
      next.delete('focus');
      setSearchParams(next, { replace: true });
      return () => window.cancelAnimationFrame(frame);
    }
    return undefined;
  }, [focusParam, location.key, searchParams, setSearchParams]);

  const wsTransactions = useMemo(
    () => getWorkspaceTransactions(snapshot.transactions, activeWorkspace, activeBusinessId),
    [snapshot.transactions, activeWorkspace, activeBusinessId],
  );

  const wsCategories = useMemo(
    () =>
      getWorkspaceCategories(
        snapshot.categories,
        activeWorkspace,
        undefined,
        activeBusinessId,
      ),
    [snapshot.categories, activeWorkspace, activeBusinessId],
  );

  const wsWallets = useMemo(
    () => getWorkspaceWallets(snapshot.wallets, activeWorkspace, true, activeBusinessId),
    [snapshot.wallets, activeWorkspace, activeBusinessId],
  );

  const categoryById = useMemo(
    () => new Map<string, Category>(wsCategories.map((c) => [c.id, c])),
    [wsCategories],
  );

  // Honor ?category=<id> deep-links from Statistics cards when valid for active scope.
  const categoryParam = searchParams.get('category');
  useEffect(() => {
    if (categoryParam && categoryById.has(categoryParam)) {
      setCategoryFilter(categoryParam);
    }
  }, [categoryParam, categoryById]);

  const walletById = useMemo(
    () => new Map<string, Wallet>(wsWallets.map((w) => [w.id, w])),
    [wsWallets],
  );

  const filteredTransactions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return wsTransactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
      if (
        walletFilter !== 'all' &&
        tx.walletId !== walletFilter &&
        tx.toWalletId !== walletFilter
      ) {
        return false;
      }

      if (!query) return true;

      const catName = categoryById.get(tx.categoryId)?.name.toLowerCase() ?? '';
      const fromWallet = walletById.get(tx.walletId)?.name.toLowerCase() ?? '';
      const toWallet = tx.toWalletId
        ? (walletById.get(tx.toWalletId)?.name.toLowerCase() ?? '')
        : '';
      const tagsText = tx.tags?.join(' ').toLowerCase() ?? '';

      return (
        tx.merchant.toLowerCase().includes(query) ||
        tx.note.toLowerCase().includes(query) ||
        catName.includes(query) ||
        fromWallet.includes(query) ||
        toWallet.includes(query) ||
        tx.serialCode.toLowerCase().includes(query) ||
        tagsText.includes(query)
      );
    });
  }, [
    wsTransactions,
    typeFilter,
    categoryFilter,
    walletFilter,
    searchQuery,
    categoryById,
    walletById,
  ]);

  const dayGroups = useMemo(
    () => groupTransactionsByDay(filteredTransactions),
    [filteredTransactions],
  );

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedTransactions = useMemo(
    () => wsTransactions.filter((tx) => selectedIdSet.has(tx.id)),
    [wsTransactions, selectedIdSet],
  );

  const selectionHeadline = useMemo(
    () => computeSelectionHeadline(selectedTransactions),
    [selectedTransactions],
  );

  const visibleIds = useMemo(
    () => filteredTransactions.map((tx) => tx.id),
    [filteredTransactions],
  );

  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIdSet.has(id));

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    walletFilter !== 'all';

  const activeSuit = resolveActiveSuit(snapshot.mascotPrefs, {
    route: '/activity',
    workspace: activeWorkspace,
  });

  const handleToggleSelectMode = () => {
    webHaptics.light();
    const nextMode = !selectMode;
    toggleSelectMode(nextMode);
    if (!nextMode && searchParams.has('select')) {
      const next = new URLSearchParams(searchParams);
      next.delete('select');
      setSearchParams(next, { replace: true });
    }
  };

  const handleSelectAllVisible = () => {
    webHaptics.light();
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleIds);
      const remaining = selectedIds.filter((id) => !visibleSet.has(id));
      if (remaining.length === 0) {
        clearSelection();
        toggleSelectMode(true);
      } else {
        selectIds(remaining);
      }
      return;
    }
    const merged = Array.from(new Set([...selectedIds, ...visibleIds]));
    selectIds(merged);
  };

  const handleClearPicks = () => {
    webHaptics.light();
    clearSelection();
    toggleSelectMode(true);
  };

  const handleOpenRecategorize = () => {
    webHaptics.light();
    const defaultCat =
      selectedTransactions[0]?.categoryId ?? wsCategories[0]?.id ?? '';
    setRecatCategoryId(defaultCat);
    setRecatOpen(true);
  };

  const handleApplyRecategorize = () => {
    if (!recatCategoryId || selectedTransactions.length === 0) return;
    webHaptics.medium();
    bulkRecategorize(
      selectedTransactions.map((tx) => tx.id),
      recatCategoryId,
    );
    setRecatOpen(false);
  };

  const handleCreateSummary = () => {
    if (selectedTransactions.length === 0) return;
    webHaptics.light();
    const ids = selectedTransactions
      .map((tx) => encodeURIComponent(tx.id))
      .join(',');
    navigate(`/summary?ids=${ids}`);
  };

  const handleSelectCategoryFilter = (nextCat: string) => {
    setCategoryFilter(nextCat);
    if (searchParams.has('category')) {
      const next = new URLSearchParams(searchParams);
      if (nextCat === 'all') next.delete('category');
      else next.set('category', nextCat);
      setSearchParams(next, { replace: true });
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setWalletFilter('all');
    if (searchParams.has('category')) {
      const next = new URLSearchParams(searchParams);
      next.delete('category');
      setSearchParams(next, { replace: true });
    }
  };

  const entryCountLabel =
    filteredTransactions.length === wsTransactions.length
      ? `${wsTransactions.length} ${wsTransactions.length === 1 ? 'entry' : 'entries'}`
      : `${filteredTransactions.length} of ${wsTransactions.length}`;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <h1 className={styles.title}>Activity</h1>
          <div className={styles.subtitleRow}>
            <span
              className={styles.scopeDot}
              style={
                activeWorkspace === 'business'
                  ? {
                      backgroundColor:
                        SWATCH_VARS[activeBusiness.swatch] ?? 'var(--business-rail)',
                    }
                  : undefined
              }
              aria-hidden="true"
            />
            <span className={styles.scopeName}>{scopeLabel}</span>
            <span className={styles.metaSep} aria-hidden="true">
              ·
            </span>
            <span className={styles.subtitleMeta}>{entryCountLabel}</span>
          </div>
        </div>

        <button
          type="button"
          className={[
            styles.selectToggleBtn,
            selectMode ? styles.selectToggleBtnActive : '',
            'pressable',
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={handleToggleSelectMode}
          aria-pressed={selectMode}
        >
          {selectMode ? (
            <X size={15} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <CheckSquare size={15} strokeWidth={1.5} aria-hidden="true" />
          )}
          <span>{selectMode ? 'Done' : 'Select'}</span>
        </button>
      </header>

      <section className={styles.controls} aria-label="Search and filters">
        <div className={styles.searchAndWalletRow}>
          <div className={styles.searchBox}>
            <span className={styles.searchIcon} aria-hidden="true">
              <Search size={15} strokeWidth={1.5} />
            </span>
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search logs..."
              aria-label="Search activity"
              className={styles.searchInput}
            />
            {searchQuery ? (
              <button
                type="button"
                className={styles.searchClearBtn}
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
              >
                <X size={15} strokeWidth={1.5} aria-hidden="true" />
              </button>
            ) : (
              <span className={styles.searchKeycap} aria-hidden="true">
                /
              </span>
            )}
          </div>

          <div className={styles.selectWrap}>
            <select
              value={walletFilter}
              onChange={(event) => setWalletFilter(event.target.value)}
              aria-label="Filter by wallet"
              className={styles.selectControl}
            >
              <option value="all">All wallets</option>
              {wsWallets.map((wallet) => (
                <option key={wallet.id} value={wallet.id}>
                  {wallet.name}
                </option>
              ))}
            </select>
            <span className={styles.selectChevron} aria-hidden="true">
              <ChevronDown size={15} strokeWidth={1.5} />
            </span>
          </div>
        </div>

        <div className={styles.filterRow}>
          <div className={styles.typeSegment} role="group" aria-label="Filter by type">
            {TYPE_OPTIONS.map((option) => {
              const active = typeFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  className={[
                    styles.typeBtn,
                    active ? styles.typeBtnActive : '',
                    'pressable',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-pressed={active}
                  onClick={() => setTypeFilter(option.value)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters ? (
            <button
              type="button"
              className={[styles.resetFiltersBtn, 'pressable'].join(' ')}
              onClick={handleResetFilters}
            >
              Reset
            </button>
          ) : null}
        </div>

        <div className={styles.categoryStrip} role="group" aria-label="Filter by category">
          <button
            type="button"
            className={[
              styles.categoryChip,
              categoryFilter === 'all' ? styles.categoryChipActive : '',
              'pressable',
            ]
              .filter(Boolean)
              .join(' ')}
            aria-pressed={categoryFilter === 'all'}
            onClick={() => handleSelectCategoryFilter('all')}
          >
            All
          </button>

          {wsCategories.map((category) => {
            const active = categoryFilter === category.id;
            return (
              <button
                key={category.id}
                type="button"
                className={[
                  styles.categoryChip,
                  active ? styles.categoryChipActive : '',
                  'pressable',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={active}
                onClick={() =>
                  handleSelectCategoryFilter(active ? 'all' : category.id)
                }
              >
                <span
                  className={styles.swatchDot}
                  style={{
                    backgroundColor: SWATCH_VARS[category.swatch] ?? SWATCH_VARS.stone,
                  }}
                  aria-hidden="true"
                />
                <span>{category.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {selectMode ? (
        <div className={styles.selectToolbar} role="region" aria-label="Selection controls">
          <span className={styles.selectToolbarStatus}>
            {selectedTransactions.length === 0
              ? 'Tap logs to build a summary'
              : `${selectedTransactions.length} picked`}
          </span>
          <div className={styles.selectToolbarActions}>
            <button
              type="button"
              className={[styles.quietTextBtn, 'pressable'].join(' ')}
              onClick={handleSelectAllVisible}
              disabled={visibleIds.length === 0}
            >
              {allVisibleSelected ? 'Deselect all' : 'Select all'}
            </button>
            <button
              type="button"
              className={[styles.quietTextBtn, 'pressable'].join(' ')}
              onClick={handleClearPicks}
              disabled={selectedTransactions.length === 0}
            >
              Clear
            </button>
          </div>
        </div>
      ) : null}

      {dayGroups.length === 0 ? (
        <TactileCard padding="none">
          <div className={styles.emptyState}>
            <FlowPortrait suitId={activeSuit} size="lg" shape="rounded" bordered={false} />
            {wsTransactions.length === 0 ? (
              <>
                <h2 className={styles.emptyTitle}>No entries logged yet</h2>
                <p className={styles.emptyDesc}>
                  {scopeLabel} is ready for its first entry
                </p>
                <button
                  type="button"
                  className={[styles.emptyActionBtn, 'pressable'].join(' ')}
                  onClick={() => navigate('/add')}
                >
                  <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>Log first entry</span>
                </button>
              </>
            ) : (
              <>
                <h2 className={styles.emptyTitle}>No matching entries</h2>
                <p className={styles.emptyDesc}>
                  Try adjusting your search or clearing active filters
                </p>
                <button
                  type="button"
                  className={[styles.emptyActionBtn, 'pressable'].join(' ')}
                  onClick={handleResetFilters}
                >
                  <span>Reset filters</span>
                </button>
              </>
            )}
          </div>
        </TactileCard>
      ) : (
        <div className={styles.groups}>
          {dayGroups.map((group) => {
            const hasExpense = group.totalExpenseMinor > 0;
            const hasIncome = group.totalIncomeMinor > 0;
            const dayNet = group.totalIncomeMinor - group.totalExpenseMinor;

            return (
              <section key={group.dateKey} className={styles.dayGroup}>
                <div className={styles.dayHeader}>
                  <h2 className={styles.dayLabel}>{group.label}</h2>
                  <span className={styles.daySummary}>
                    {hasExpense && !hasIncome ? (
                      <MoneyAmount
                        amountMinor={group.totalExpenseMinor}
                        signed="expense"
                        size="sm"
                        tone="muted"
                      />
                    ) : hasIncome && !hasExpense ? (
                      <MoneyAmount
                        amountMinor={group.totalIncomeMinor}
                        signed="income"
                        size="sm"
                        tone="muted"
                      />
                    ) : hasExpense && hasIncome ? (
                      <MoneyAmount
                        amountMinor={Math.abs(dayNet)}
                        signed={dayNet > 0 ? 'income' : dayNet < 0 ? 'expense' : undefined}
                        size="sm"
                        tone="muted"
                      />
                    ) : (
                      `${group.items.length} ${group.items.length === 1 ? 'transfer' : 'transfers'}`
                    )}
                  </span>
                </div>

                <TactileCard padding="none" className={styles.rowList}>
                  {group.items.map((tx) => {
                    const category = categoryById.get(tx.categoryId);
                    const fromWallet = walletById.get(tx.walletId);
                    const toWallet = tx.toWalletId
                      ? walletById.get(tx.toWalletId)
                      : undefined;

                    const categoryName = category?.name ?? 'Uncategorized';
                    const primaryTitle = tx.merchant || tx.note || categoryName;
                    const inlineNote =
                      tx.merchant && tx.note ? tx.note : undefined;
                    const walletDisplay =
                      tx.type === 'transfer' && toWallet
                        ? `${fromWallet?.name ?? 'Wallet'} \u2192 ${toWallet.name}`
                        : (fromWallet?.name ?? 'Wallet');
                    const timeLabel = formatTimeShort(tx.timestamp);
                    const isSelected = selectedIdSet.has(tx.id);

                    return (
                      <button
                        key={tx.id}
                        type="button"
                        role={selectMode ? 'checkbox' : undefined}
                        aria-checked={selectMode ? isSelected : undefined}
                        className={[
                          styles.row,
                          selectMode && isSelected ? styles.rowSelected : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => {
                          if (selectMode) {
                            webHaptics.light();
                            toggleSelectedId(tx.id);
                          } else {
                            navigate(`/activity/${tx.id}`);
                          }
                        }}
                      >
                        {selectMode ? (
                          <span
                            className={[
                              styles.checkMedallion,
                              isSelected ? styles.checkMedallionSelected : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                            aria-hidden="true"
                          >
                            {isSelected ? (
                              <Check size={14} strokeWidth={1.5} />
                            ) : null}
                          </span>
                        ) : null}

                        <CategoryBadge
                          icon={category?.icon ?? 'tag'}
                          swatch={category?.swatch ?? 'stone'}
                          size="sm"
                        />

                        <span className={styles.rowBody}>
                          <span className={styles.rowPrimary}>
                            <span className={styles.rowMerchant}>{primaryTitle}</span>
                            {inlineNote ? (
                              <span className={styles.rowNoteInline}>
                                {inlineNote}
                              </span>
                            ) : null}
                          </span>
                          <span className={styles.rowMeta}>
                            <span className={styles.metaSegment}>{categoryName}</span>
                            <span className={styles.metaSep} aria-hidden="true">
                              ·
                            </span>
                            <span className={styles.metaTime}>{timeLabel}</span>
                            <span className={styles.metaSep} aria-hidden="true">
                              ·
                            </span>
                            <span className={styles.metaSegment}>{walletDisplay}</span>
                          </span>
                        </span>

                        <span className={styles.rowAmountCol}>
                          <MoneyAmount
                            amountMinor={tx.amountMinor}
                            signed={tx.type}
                            size="sm"
                          />
                          {!selectMode ? (
                            <span className={styles.rowChevron} aria-hidden="true">
                              <ChevronRight size={15} strokeWidth={1.5} />
                            </span>
                          ) : null}
                        </span>
                      </button>
                    );
                  })}
                </TactileCard>
              </section>
            );
          })}
        </div>
      )}

      {/* Strictly contained inside scrolling phone container via position: sticky */}
      {selectedTransactions.length > 0 ? (
        <div className={styles.stickyStripWrap} role="region" aria-label="Selected summary bar">
          <div className={styles.stickyStrip}>
            <div className={styles.stripMetrics}>
              <span className={styles.stripCount}>
                {selectedTransactions.length} selected
              </span>
              <span className={styles.stripSep} aria-hidden="true">
                ·
              </span>
              <span className={styles.stripTotalGroup}>
                <MoneyAmount
                  amountMinor={selectionHeadline.amountMinor}
                  signed={selectionHeadline.signed}
                  tone="default"
                  size="sm"
                  className={styles.stripAmount}
                />
                <span className={styles.stripTotalLabel}>
                  {selectionHeadline.label}
                </span>
              </span>
            </div>

            <div className={styles.stripActions}>
              <button
                type="button"
                className={[styles.stripSecondaryBtn, 'pressable'].join(' ')}
                onClick={handleOpenRecategorize}
              >
                <FolderEdit size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Recategorize</span>
              </button>
              <button
                type="button"
                className={[styles.stripPrimaryBtn, 'pressable'].join(' ')}
                onClick={handleCreateSummary}
              >
                <span>Create summary</span>
                <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <BottomSheet
        open={recatOpen}
        onClose={() => setRecatOpen(false)}
        title="Recategorize entries"
        subtitle={`${selectedTransactions.length} ${selectedTransactions.length === 1 ? 'entry' : 'entries'} in ${scopeLabel}`}
        footer={
          <div className={styles.sheetFooterRow}>
            <button
              type="button"
              className={[styles.sheetCancelBtn, 'pressable'].join(' ')}
              onClick={() => setRecatOpen(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className={[styles.sheetApplyBtn, 'pressable'].join(' ')}
              onClick={handleApplyRecategorize}
              disabled={!recatCategoryId}
            >
              Apply category
            </button>
          </div>
        }
      >
        <div className={styles.recatList} role="radiogroup" aria-label="Choose category">
          {wsCategories.map((category) => {
            const chosen = recatCategoryId === category.id;
            return (
              <button
                key={category.id}
                type="button"
                role="radio"
                aria-checked={chosen}
                className={[
                  styles.recatItem,
                  chosen ? styles.recatItemSelected : '',
                  'pressable',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => setRecatCategoryId(category.id)}
              >
                <CategoryBadge
                  icon={category.icon}
                  swatch={category.swatch}
                  size="sm"
                />
                <span className={styles.recatItemText}>
                  <span className={styles.recatItemName}>{category.name}</span>
                  <span className={styles.recatItemKind}>
                    {KIND_LABELS[category.kind]}
                  </span>
                </span>
                {chosen ? (
                  <span className={styles.recatCheck} aria-hidden="true">
                    <Check size={15} strokeWidth={1.5} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </BottomSheet>
    </div>
  );
}
