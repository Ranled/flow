import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { webHaptics } from '../../../adapters/web/webHaptics';
import { CURRENCIES } from '../../../core/constants';
import { formatMonthLabel } from '../../../core/dateUtils';
import { computeGuardProgress } from '../../../core/guards';
import {
  getActiveBusiness,
  getWorkspaceCategories,
  getWorkspaceGuards,
  getWorkspaceTransactions,
} from '../../../core/ledger';
import { getGuardNote } from '../../../core/mascotCopy';
import { formatMoney, getCurrencySymbol, parseMajorToMinor } from '../../../core/moneyFormat';
import type { BudgetGuard, Category, CurrencyCode, TideStatus } from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { BottomSheet } from '../../components/BottomSheet';
import { CategoryBadge } from '../../components/CategoryBadge';
import { MoneyAmount } from '../../components/MoneyAmount';
import { WaterCapsule } from '../../components/WaterCapsule';
import { FlowPortrait } from '../../mascot/FlowPortrait';
import styles from './BudgetsRoute.module.css';

type SheetState =
  | { mode: 'add' }
  | { mode: 'edit'; guardId: string }
  | { mode: 'remove'; guardId: string }
  | null;

function getCalmStatusText(status: TideStatus): string {
  switch (status) {
    case 'calm':
      return 'Calm';
    case 'cozy':
      return 'Cozy pace';
    case 'near-brim':
      return 'Near brim';
    case 'over-brim':
      return 'Over brim';
  }
}

function getStatusClass(status: TideStatus): string {
  switch (status) {
    case 'calm':
      return styles.statusCalm;
    case 'cozy':
      return styles.statusCozy;
    case 'near-brim':
      return styles.statusNear;
    case 'over-brim':
      return styles.statusOver;
  }
}

function minorToInputValue(minor: number, currency: CurrencyCode): string {
  const decimals = CURRENCIES[currency]?.decimals ?? 2;
  if (decimals === 0) return String(Math.round(minor));
  const value = minor / 10 ** decimals;
  return Number.isInteger(value) ? String(value) : value.toFixed(decimals);
}

function getGuardPresets(currency: CurrencyCode): number[] {
  if (currency === 'PHP') return [300_000, 500_000, 800_000, 1_500_000];
  if (currency === 'JPY') return [10_000, 30_000, 50_000, 100_000];
  return [15_000, 30_000, 50_000, 100_000];
}

export function BudgetsRoute() {
  const snapshot = useFlowStore((s) => s.snapshot);
  const upsertGuard = useFlowStore((s) => s.upsertGuard);
  const deleteGuard = useFlowStore((s) => s.deleteGuard);

  const activeWorkspace = snapshot.activeWorkspace;
  const currency = snapshot.preferences.currency;
  const currencySymbol = getCurrencySymbol(currency);
  const activeBusiness = useMemo(() => getActiveBusiness(snapshot), [snapshot]);
  const activeBusinessId = activeWorkspace === 'business' ? activeBusiness.id : undefined;

  const [sheet, setSheet] = useState<SheetState>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [limitInput, setLimitInput] = useState<string>('');

  const expenseCategories = useMemo(
    () => getWorkspaceCategories(snapshot.categories, activeWorkspace, 'expense', activeBusinessId),
    [snapshot.categories, activeWorkspace, activeBusinessId],
  );

  const categoryById = useMemo(
    () => new Map<string, Category>(expenseCategories.map((c) => [c.id, c])),
    [expenseCategories],
  );

  const wsGuards = useMemo(
    () => getWorkspaceGuards(snapshot.guards, activeWorkspace, activeBusinessId),
    [snapshot.guards, activeWorkspace, activeBusinessId],
  );

  const wsTransactions = useMemo(
    () => getWorkspaceTransactions(snapshot.transactions, activeWorkspace, activeBusinessId),
    [snapshot.transactions, activeWorkspace, activeBusinessId],
  );

  const guardedCategoryIds = useMemo(
    () => new Set(wsGuards.map((guard) => guard.categoryId)),
    [wsGuards],
  );

  const guardRows = useMemo(() => {
    const rows = wsGuards.map((guard) => {
      const category = categoryById.get(guard.categoryId);
      const progress = computeGuardProgress(guard, wsTransactions);
      return {
        guard,
        categoryName: category?.name ?? 'Category',
        categoryIcon: category?.icon ?? 'tag',
        categorySwatch: category?.swatch ?? ('stone' as const),
        progress,
      };
    });

    return rows.sort((a, b) => {
      if (b.progress.percentage !== a.progress.percentage) {
        return b.progress.percentage - a.progress.percentage;
      }
      return a.categoryName.localeCompare(b.categoryName);
    });
  }, [wsGuards, categoryById, wsTransactions]);

  const sortedPickerCategories = useMemo(() => {
    return [...expenseCategories].sort((a, b) => {
      const aGuarded = guardedCategoryIds.has(a.id) ? 1 : 0;
      const bGuarded = guardedCategoryIds.has(b.id) ? 1 : 0;
      if (aGuarded !== bGuarded) return aGuarded - bGuarded;
      return a.name.localeCompare(b.name);
    });
  }, [expenseCategories, guardedCategoryIds]);

  const overview = useMemo(() => {
    let totalSpentMinor = 0;
    let totalLimitMinor = 0;
    let overCount = 0;
    let nearCount = 0;
    let cozyCount = 0;

    for (const row of guardRows) {
      totalSpentMinor += row.progress.spentMinor;
      totalLimitMinor += row.guard.limitMinor;
      if (row.progress.status === 'over-brim') overCount += 1;
      else if (row.progress.status === 'near-brim') nearCount += 1;
      else if (row.progress.status === 'cozy') cozyCount += 1;
    }

    let message: string;
    if (guardRows.length === 0) {
      message =
        activeWorkspace === 'business'
          ? `Add gentle monthly caps to keep ${activeBusiness.name} operating costs clear.`
          : 'Set calm monthly markers on categories you want to keep in view.';
    } else if (overCount > 0) {
      const word = overCount === 1 ? 'category' : 'categories';
      message = `${overCount} ${word} passed its monthly mark. Adjust any limit anytime as the month shifts.`;
    } else if (nearCount > 0) {
      const word = nearCount === 1 ? 'category is' : 'categories are';
      message = `${nearCount} ${word} near the brim. Easy pacing keeps the rest of the month smooth.`;
    } else if (cozyCount > 0) {
      const word = cozyCount === 1 ? 'category is' : 'categories are';
      message = `Monthly tide looks steady, with ${cozyCount} ${word} moving at a cozy pace.`;
    } else {
      message =
        activeWorkspace === 'business'
          ? `All guarded categories in ${activeBusiness.name} sit in calm water this month.`
          : 'Every guarded category sits comfortably in calm water with breathing room left.';
    }

    return { totalSpentMinor, totalLimitMinor, message };
  }, [guardRows, activeWorkspace, activeBusiness.name]);

  const activeEditRow = useMemo(() => {
    if (!sheet || sheet.mode === 'add') return null;
    return guardRows.find((row) => row.guard.id === sheet.guardId) ?? null;
  }, [sheet, guardRows]);

  const openAddSheet = () => {
    const firstUnguarded =
      sortedPickerCategories.find((cat) => !guardedCategoryIds.has(cat.id)) ??
      sortedPickerCategories[0];
    setSelectedCategoryId(firstUnguarded?.id ?? '');
    const existing = wsGuards.find((g) => g.categoryId === firstUnguarded?.id);
    setLimitInput(existing ? minorToInputValue(existing.limitMinor, currency) : '');
    setSheet({ mode: 'add' });
  };

  const openEditSheet = (guard: BudgetGuard) => {
    setSelectedCategoryId(guard.categoryId);
    setLimitInput(minorToInputValue(guard.limitMinor, currency));
    setSheet({ mode: 'edit', guardId: guard.id });
  };

  const openRemoveSheet = (guard: BudgetGuard) => {
    setSheet({ mode: 'remove', guardId: guard.id });
  };

  const handleSelectAddCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    const existing = wsGuards.find((g) => g.categoryId === categoryId);
    if (existing) {
      setLimitInput(minorToInputValue(existing.limitMinor, currency));
    }
  };

  const handleSaveGuard = (event: FormEvent) => {
    event.preventDefault();
    const limitMinor = Math.max(0, parseMajorToMinor(limitInput, currency));
    if (limitMinor <= 0) return;

    const categoryId =
      sheet?.mode === 'edit' && activeEditRow
        ? activeEditRow.guard.categoryId
        : selectedCategoryId;
    if (!categoryId) return;

    upsertGuard(categoryId, limitMinor);
    webHaptics.light();
    setSheet(null);
  };

  const handleConfirmRemove = () => {
    if (!activeEditRow) return;
    deleteGuard(activeEditRow.guard.id);
    webHaptics.light();
    setSheet(null);
  };

  const bumpLimitByFactor = (factor: number) => {
    const currentMinor = Math.max(0, parseMajorToMinor(limitInput, currency));
    if (currentMinor <= 0) return;
    const nextMinor = Math.max(100, Math.round(currentMinor * factor));
    setLimitInput(minorToInputValue(nextMinor, currency));
  };

  const parsedLimitMinor = Math.max(0, parseMajorToMinor(limitInput, currency));
  const monthLabel = formatMonthLabel();
  const scopeLabel = activeWorkspace === 'business' ? activeBusiness.name : 'Personal';
  const presets = getGuardPresets(currency);

  return (
    <div className={styles.page}>
      {/* Top Bar: Paired [ Stats | Guards ] + Add Guard */}
      <header className={styles.topBar}>
        <nav className={styles.pairedSwitcher} aria-label="Statistics and flow guards">
          <Link to="/insights" className={styles.switchLink}>
            Stats
          </Link>
          <Link
            to="/budgets"
            className={`${styles.switchLink} ${styles.switchLinkActive}`}
            aria-current="page"
          >
            Guards
          </Link>
        </nav>

        <button type="button" className={styles.addBtn} onClick={openAddSheet}>
          <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>Add guard</span>
        </button>
      </header>

      {/* 3D Flow Coach Tide Overview */}
      <section className={styles.coachCard} aria-label="Monthly tide overview">
        <div className={styles.coachLead}>
          <FlowPortrait suitId="3d-coach" size="md" bordered={false} />
          <div className={styles.coachCopy}>
            <span className={styles.coachMeta}>
              {scopeLabel} · {monthLabel}
            </span>
            <p className={styles.coachOverview}>{overview.message}</p>
          </div>
        </div>

        {guardRows.length > 0 ? (
          <div className={styles.tideTotals}>
            <div className={styles.tideTotalsLeft}>
              <span className={styles.tideTotalsLabel}>Guarded spend</span>
              <div className={styles.tideTotalsRow}>
                <MoneyAmount
                  amountMinor={overview.totalSpentMinor}
                  size="md"
                  className={styles.tideTotalSpent}
                />
                <span className={styles.ofText}>of</span>
                <MoneyAmount amountMinor={overview.totalLimitMinor} size="sm" tone="muted" />
              </div>
            </div>
            <span className={styles.tideCountPill}>
              {guardRows.length} {guardRows.length === 1 ? 'guard' : 'guards'}
            </span>
          </div>
        ) : null}
      </section>

      {/* Single-Column Phone Guard List (2-col on Full width desktop) */}
      {guardRows.length === 0 ? (
        <section className={styles.emptyCard}>
          <h2 className={styles.emptyTitle}>No flow guards set yet</h2>
          <p className={styles.emptyText}>
            Pick any expense category to set a calm monthly cap. Guards stay informational and
            never lock your wallets.
          </p>
          <button type="button" className={styles.addBtn} onClick={openAddSheet}>
            <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Add guard</span>
          </button>
        </section>
      ) : (
        <section className={styles.guardGrid} aria-label="Category flow guards">
          {guardRows.map(({ guard, categoryName, categoryIcon, categorySwatch, progress }) => {
            const isOver = progress.remainingMinor < 0;

            return (
              <article key={guard.id} className={styles.guardCard}>
                <div className={styles.guardHeader}>
                  <div className={styles.guardIdentity}>
                    <CategoryBadge
                      icon={categoryIcon}
                      swatch={categorySwatch}
                      size="md"
                      className={styles.roundBadge}
                    />
                    <div className={styles.guardTitleGroup}>
                      <h2 className={styles.guardName}>{categoryName}</h2>
                      <span className={styles.guardSub}>Monthly cap</span>
                    </div>
                  </div>

                  <span className={`${styles.statusBadge} ${getStatusClass(progress.status)}`}>
                    <span className={styles.statusDot} aria-hidden="true" />
                    <span>{getCalmStatusText(progress.status)}</span>
                  </span>
                </div>

                <div className={styles.figuresRow}>
                  <div className={styles.spentPair}>
                    <MoneyAmount
                      amountMinor={progress.spentMinor}
                      size="md"
                      className={styles.spentValue}
                    />
                    <span className={styles.ofText}>of</span>
                    <MoneyAmount amountMinor={guard.limitMinor} size="sm" tone="muted" />
                  </div>

                  <div className={styles.rightMeta}>
                    <span className={styles.pctReadout}>{progress.percentage}%</span>
                    <span className={styles.remainingRow}>
                      <MoneyAmount
                        amountMinor={Math.abs(progress.remainingMinor)}
                        size="sm"
                        tone={isOver ? 'negative' : 'muted'}
                      />
                      <span>{isOver ? 'over' : 'left'}</span>
                    </span>
                  </div>
                </div>

                <WaterCapsule
                  percentage={progress.percentage}
                  status={progress.status}
                  height={10}
                  label={`${categoryName} monthly flow guard`}
                />

                <p className={styles.guardNote}>
                  {getGuardNote(progress.status, categoryName, activeWorkspace)}
                </p>

                <div className={styles.cardFooter}>
                  <button
                    type="button"
                    className={styles.cardAction}
                    onClick={() => openEditSheet(guard)}
                  >
                    <SlidersHorizontal
                      size={14}
                      strokeWidth={1.5}
                      className={styles.cardActionIcon}
                      aria-hidden="true"
                    />
                    <span>Adjust limit</span>
                  </button>

                  <button
                    type="button"
                    className={styles.removeBtn}
                    onClick={() => openRemoveSheet(guard)}
                  >
                    <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Add Guard Sheet */}
      <BottomSheet
        open={sheet?.mode === 'add'}
        onClose={() => setSheet(null)}
        title="Add flow guard"
        subtitle={`${scopeLabel} · ${monthLabel}`}
        footer={
          <div className={styles.sheetFooter}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => setSheet(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-guard-form"
              className={styles.primaryBtn}
              disabled={!selectedCategoryId || parsedLimitMinor <= 0}
            >
              Save guard
            </button>
          </div>
        }
      >
        <form id="add-guard-form" className={styles.form} onSubmit={handleSaveGuard}>
          <div className={styles.field}>
            <span className={styles.label}>Category</span>
            <div className={styles.categoryPicker} role="radiogroup" aria-label="Category">
              {sortedPickerCategories.map((cat) => {
                const active = selectedCategoryId === cat.id;
                const alreadyGuarded = guardedCategoryIds.has(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`${styles.categoryOption} ${
                      active ? styles.categoryOptionActive : ''
                    }`}
                    onClick={() => handleSelectAddCategory(cat.id)}
                  >
                    <span className={styles.categoryOptionLeft}>
                      <CategoryBadge
                        icon={cat.icon}
                        swatch={cat.swatch}
                        size="sm"
                        className={styles.roundBadge}
                      />
                      <span className={styles.categoryOptionName}>{cat.name}</span>
                    </span>
                    {alreadyGuarded ? <span className={styles.activeHint}>Active</span> : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor="add-guard-limit" className={styles.label}>
              Monthly limit
            </label>
            <div className={styles.amountWrap}>
              <span className={styles.currencyPrefix} aria-hidden="true">
                {currencySymbol}
              </span>
              <input
                id="add-guard-limit"
                type="text"
                inputMode="decimal"
                className={`${styles.input} ${styles.monoInput} ${styles.amountInput}`}
                placeholder="5,000.00"
                value={limitInput}
                onChange={(e) => setLimitInput(e.target.value)}
                autoFocus
              />
            </div>

            <div className={styles.presetRow}>
              {presets.map((minor) => (
                <button
                  key={minor}
                  type="button"
                  className={styles.presetBtn}
                  onClick={() => setLimitInput(minorToInputValue(minor, currency))}
                >
                  {formatMoney(minor, currency, { compact: true })}
                </button>
              ))}
            </div>
          </div>
        </form>
      </BottomSheet>

      {/* Limit Editor Sheet */}
      <BottomSheet
        open={sheet?.mode === 'edit' && Boolean(activeEditRow)}
        onClose={() => setSheet(null)}
        title={activeEditRow ? `Adjust ${activeEditRow.categoryName}` : 'Adjust limit'}
        subtitle="Update or remove this monthly guard anytime"
        footer={
          <div className={styles.sheetFooterSplit}>
            <button
              type="button"
              className={styles.dangerBtn}
              onClick={handleConfirmRemove}
            >
              <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Remove</span>
            </button>
            <div className={styles.sheetFooterRight}>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setSheet(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="edit-guard-form"
                className={styles.primaryBtn}
                disabled={parsedLimitMinor <= 0}
              >
                Save
              </button>
            </div>
          </div>
        }
      >
        {activeEditRow ? (
          <form id="edit-guard-form" className={styles.form} onSubmit={handleSaveGuard}>
            <div className={styles.editContextCard}>
              <div className={styles.editContextLeft}>
                <CategoryBadge
                  icon={activeEditRow.categoryIcon}
                  swatch={activeEditRow.categorySwatch}
                  size="sm"
                  className={styles.roundBadge}
                />
                <div className={styles.editContextMeta}>
                  <span className={styles.editContextName}>{activeEditRow.categoryName}</span>
                  <span className={styles.editContextSpent}>
                    <span>Spent:</span>
                    <MoneyAmount amountMinor={activeEditRow.progress.spentMinor} size="sm" />
                  </span>
                </div>
              </div>

              <span
                className={`${styles.statusBadge} ${getStatusClass(
                  activeEditRow.progress.status,
                )}`}
              >
                <span className={styles.statusDot} aria-hidden="true" />
                <span>{getCalmStatusText(activeEditRow.progress.status)}</span>
              </span>
            </div>

            <div className={styles.field}>
              <label htmlFor="edit-guard-limit" className={styles.label}>
                Monthly limit
              </label>
              <div className={styles.amountWrap}>
                <span className={styles.currencyPrefix} aria-hidden="true">
                  {currencySymbol}
                </span>
                <input
                  id="edit-guard-limit"
                  type="text"
                  inputMode="decimal"
                  className={`${styles.input} ${styles.monoInput} ${styles.amountInput}`}
                  value={limitInput}
                  onChange={(e) => setLimitInput(e.target.value)}
                  autoFocus
                />
              </div>

              <div className={styles.presetRow}>
                <button
                  type="button"
                  className={styles.presetBtn}
                  onClick={() => bumpLimitByFactor(0.9)}
                >
                  −10%
                </button>
                <button
                  type="button"
                  className={styles.presetBtn}
                  onClick={() => bumpLimitByFactor(1.1)}
                >
                  +10%
                </button>
                {activeEditRow.progress.spentMinor > activeEditRow.guard.limitMinor ? (
                  <button
                    type="button"
                    className={styles.presetBtn}
                    onClick={() =>
                      setLimitInput(
                        minorToInputValue(activeEditRow.progress.spentMinor, currency),
                      )
                    }
                  >
                    Match spend
                  </button>
                ) : null}
              </div>
            </div>
          </form>
        ) : null}
      </BottomSheet>

      {/* Remove Confirmation Sheet */}
      <BottomSheet
        open={sheet?.mode === 'remove' && Boolean(activeEditRow)}
        onClose={() => setSheet(null)}
        title={activeEditRow ? `Remove ${activeEditRow.categoryName} guard` : 'Remove guard'}
        footer={
          <div className={styles.sheetFooter}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => setSheet(null)}
            >
              Cancel
            </button>
            <button type="button" className={styles.dangerBtn} onClick={handleConfirmRemove}>
              Remove guard
            </button>
          </div>
        }
      >
        {activeEditRow ? (
          <p className={styles.removePrompt}>
            Remove the monthly flow guard for {activeEditRow.categoryName}. Your logged entries
            and balances stay untouched in the ledger.
          </p>
        ) : null}
      </BottomSheet>
    </div>
  );
}
