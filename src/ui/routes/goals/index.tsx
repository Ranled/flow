import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, Plus, Share2 } from 'lucide-react';
import { webHaptics } from '../../../adapters/web/webHaptics';
import { CURRENCIES, SWATCH_LIST, SWATCH_VARS } from '../../../core/constants';
import { formatShortDate } from '../../../core/dateUtils';
import { computeGoalProgress } from '../../../core/goals';
import {
  computeWalletBalance,
  getActiveBusiness,
  getWorkspaceGoals,
  getWorkspaceTransactions,
  getWorkspaceWallets,
} from '../../../core/ledger';
import { getGoalNote } from '../../../core/mascotCopy';
import { formatMoney, getCurrencySymbol, parseMajorToMinor } from '../../../core/moneyFormat';
import type { CategorySwatch, CurrencyCode, SavingsGoal } from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { BottomSheet } from '../../components/BottomSheet';
import { CategoryBadge } from '../../components/CategoryBadge';
import { CategoryIcon } from '../../components/iconRegistry';
import { MoneyAmount } from '../../components/MoneyAmount';
import styles from './GoalsRoute.module.css';

const POT_ICON_OPTIONS = [
  'piggy-bank',
  'home',
  'briefcase',
  'building-2',
  'plane',
  'shield',
  'laptop',
  'gift',
  'wallet',
  'heart',
  'layers',
  'car',
] as const;

const HAPPY_FLOW_URL = '/mascots/flow-3d-happy.png';
const HAPPY_FLOW_FALLBACK = '/mascots/flow-celebration-tux.jpg';

function getQuickTopUpPresets(currency: CurrencyCode): number[] {
  if (currency === 'PHP') return [50_000, 100_000, 250_000];
  if (currency === 'JPY') return [1_000, 5_000, 10_000];
  return [2_500, 5_000, 10_000];
}

function minorToInputValue(minor: number, currency: CurrencyCode): string {
  const decimals = CURRENCIES[currency]?.decimals ?? 2;
  if (decimals === 0) return String(Math.round(minor));
  const value = minor / 10 ** decimals;
  return Number.isInteger(value) ? String(value) : value.toFixed(decimals);
}

export function GoalsRoute() {
  const snapshot = useFlowStore((s) => s.snapshot);
  const addGoal = useFlowStore((s) => s.addGoal);
  const topUpGoal = useFlowStore((s) => s.topUpGoal);

  const activeWorkspace = snapshot.activeWorkspace;
  const currency = snapshot.preferences.currency;
  const currencySymbol = getCurrencySymbol(currency);
  const activeBusiness = useMemo(() => getActiveBusiness(snapshot), [snapshot]);
  const activeBusinessId = activeWorkspace === 'business' ? activeBusiness.id : undefined;

  const [newSheetOpen, setNewSheetOpen] = useState(false);
  const [potName, setPotName] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [startingInput, setStartingInput] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [swatch, setSwatch] = useState<CategorySwatch>('sage');
  const [icon, setIcon] = useState<string>('piggy-bank');

  const [topUpGoalId, setTopUpGoalId] = useState<string | null>(null);
  const [topUpInput, setTopUpInput] = useState('');
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [happyImgFailed, setHappyImgFailed] = useState(false);

  const wsGoals = useMemo(
    () => getWorkspaceGoals(snapshot.goals, activeWorkspace, activeBusinessId),
    [snapshot.goals, activeWorkspace, activeBusinessId],
  );

  const wsWallets = useMemo(
    () => getWorkspaceWallets(snapshot.wallets, activeWorkspace, false, activeBusinessId),
    [snapshot.wallets, activeWorkspace, activeBusinessId],
  );

  const wsTransactions = useMemo(
    () => getWorkspaceTransactions(snapshot.transactions, activeWorkspace, activeBusinessId),
    [snapshot.transactions, activeWorkspace, activeBusinessId],
  );

  const walletBalances = useMemo(
    () =>
      wsWallets.map((wallet) => ({
        wallet,
        balanceMinor: computeWalletBalance(wallet, wsTransactions),
      })),
    [wsWallets, wsTransactions],
  );

  const totals = useMemo(() => {
    let savedMinor = 0;
    let targetMinor = 0;
    let completed = 0;

    for (const goal of wsGoals) {
      savedMinor += goal.savedMinor;
      targetMinor += goal.targetMinor;
      if (computeGoalProgress(goal).percentage >= 100) {
        completed += 1;
      }
    }

    const overallPct =
      targetMinor > 0 ? Math.min(100, Math.round((savedMinor / targetMinor) * 100)) : 0;

    return { savedMinor, targetMinor, completed, overallPct };
  }, [wsGoals]);

  const activeTopUpGoal: SavingsGoal | null = useMemo(
    () => wsGoals.find((goal) => goal.id === topUpGoalId) ?? null,
    [wsGoals, topUpGoalId],
  );

  const activeTopUpProgress = useMemo(
    () => (activeTopUpGoal ? computeGoalProgress(activeTopUpGoal) : null),
    [activeTopUpGoal],
  );

  const openNewPotSheet = () => {
    setPotName('');
    setTargetInput('');
    setStartingInput('');
    setTargetDate('');
    setSwatch(activeWorkspace === 'business' ? 'slate' : 'sage');
    setIcon(activeWorkspace === 'business' ? 'building-2' : 'piggy-bank');
    setNewSheetOpen(true);
  };

  const openTopUpSheet = (goal: SavingsGoal) => {
    const defaultWallet = wsWallets.find((w) => w.isDefault) ?? wsWallets[0];
    setTopUpGoalId(goal.id);
    setTopUpInput('');
    setSelectedWalletId(defaultWallet?.id ?? '');
  };

  const handleCreatePot = (event: FormEvent) => {
    event.preventDefault();
    const cleanName = potName.trim();
    const targetMinor = Math.max(0, parseMajorToMinor(targetInput, currency));
    if (!cleanName || targetMinor <= 0) return;

    const savedMinor = Math.max(0, parseMajorToMinor(startingInput, currency));

    addGoal({
      name: cleanName,
      targetMinor,
      savedMinor,
      icon,
      swatch,
      targetDate: targetDate || undefined,
    });

    webHaptics.light();
    setNewSheetOpen(false);
  };

  const handleTopUpSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!activeTopUpGoal) return;

    const amountMinor = Math.max(0, parseMajorToMinor(topUpInput, currency));
    if (amountMinor <= 0) return;

    topUpGoal(activeTopUpGoal.id, amountMinor, selectedWalletId || undefined);
    webHaptics.medium();
    setTopUpGoalId(null);
  };

  const presets = getQuickTopUpPresets(currency);
  const scopeLabel = activeWorkspace === 'business' ? activeBusiness.name : 'Personal ledger';
  const parsedTopUpMinor = Math.max(0, parseMajorToMinor(topUpInput, currency));
  const parsedTargetMinor = Math.max(0, parseMajorToMinor(targetInput, currency));

  return (
    <div className={styles.page}>
      {/* Top Bar: Paired [ Wallets | Goals ] Pill */}
      <header className={styles.topBar}>
        <nav className={styles.pairedSwitcher} aria-label="Wallets and goals">
          <Link to="/wallets" className={styles.switchLink}>
            Wallets
          </Link>
          <Link
            to="/goals"
            className={`${styles.switchLink} ${styles.switchLinkActive}`}
            aria-current="page"
          >
            Goals
          </Link>
        </nav>

        <span className={styles.scopeCount}>
          {wsGoals.length} {wsGoals.length === 1 ? 'pot' : 'pots'}
        </span>
      </header>

      {/* Luminous Yellow-White-to-Gray-Blue + New Pot CTA Banner (Image 3 Screen 2) */}
      <button type="button" className={styles.ctaBanner} onClick={openNewPotSheet}>
        <div className={styles.ctaCopy}>
          <span className={styles.ctaEyebrow}>{scopeLabel}</span>
          <span className={styles.ctaTitle}>
            {activeWorkspace === 'business' ? 'New reserve pot' : 'New pot'}
          </span>
          <span className={styles.ctaSub}>
            {wsGoals.length > 0
              ? `${totals.overallPct}% funded across ${wsGoals.length} ${wsGoals.length === 1 ? 'goal' : 'goals'}`
              : 'Set a clear target and build it calmly'}
          </span>
        </div>

        <span className={styles.ctaCircle} aria-hidden="true">
          <Plus size={20} strokeWidth={1.5} />
        </span>
      </button>

      {/* Compact Overall Summary Strip */}
      {wsGoals.length > 0 ? (
        <section className={styles.summaryStrip} aria-label="Total savings progress">
          <div className={styles.summaryCell}>
            <span className={styles.summaryMicro}>Saved</span>
            <MoneyAmount
              amountMinor={totals.savedMinor}
              size="md"
              className={styles.summaryAmount}
            />
          </div>
          <div className={styles.summaryDivider} aria-hidden="true" />
          <div className={styles.summaryCell}>
            <span className={styles.summaryMicro}>Target</span>
            <MoneyAmount
              amountMinor={totals.targetMinor}
              size="md"
              tone="muted"
              className={styles.summaryAmount}
            />
          </div>
          <div className={styles.summaryPctPill}>{totals.overallPct}%</div>
        </section>
      ) : null}

      {/* Goal Cards */}
      {wsGoals.length === 0 ? (
        <section className={styles.emptyCard}>
          <h2 className={styles.emptyTitle}>
            {activeWorkspace === 'business'
              ? `No reserve pots in ${activeBusiness.name} yet`
              : 'No savings pots yet'}
          </h2>
          <p className={styles.emptyText}>
            Create a quiet pot for a buffer, trip, or project reserve and top it up anytime.
          </p>
          <button type="button" className={styles.primaryBtn} onClick={openNewPotSheet}>
            <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>New pot</span>
          </button>
        </section>
      ) : (
        <section className={styles.goalGrid} aria-label="Savings goals">
          {wsGoals.map((goal) => {
            const progress = computeGoalProgress(goal);
            const isAchieved = progress.percentage >= 100;

            return (
              <article key={goal.id} className={styles.goalCard}>
                <div className={styles.goalHeader}>
                  <div className={styles.goalIdentity}>
                    <CategoryBadge
                      icon={goal.icon}
                      swatch={goal.swatch}
                      size="md"
                      className={styles.roundBadge}
                    />
                    <div className={styles.goalTitleGroup}>
                      <h2 className={styles.goalName}>{goal.name}</h2>
                      <span className={styles.goalMeta}>
                        {isAchieved ? (
                          'Target reached'
                        ) : goal.targetDate ? (
                          `By ${formatShortDate(goal.targetDate)}`
                        ) : (
                          <>
                            <MoneyAmount
                              amountMinor={progress.remainingMinor}
                              size="sm"
                              tone="muted"
                            />
                            <span> left</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`${styles.pctBadge} ${isAchieved ? styles.pctBadgeDone : ''}`}
                  >
                    {isAchieved ? <Check size={12} strokeWidth={1.8} aria-hidden="true" /> : null}
                    <span>{progress.percentage}%</span>
                  </span>
                </div>

                {/* Wide Rounded Luminous Progress Bar */}
                <div
                  className={styles.barTrack}
                  role="progressbar"
                  aria-valuenow={progress.percentage}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${goal.name} savings progress`}
                >
                  <div
                    className={`${styles.barFill} ${isAchieved ? styles.barFillComplete : ''}`}
                    style={{
                      transform: `scaleX(${
                        progress.percentage > 0
                          ? Math.max(0.03, Math.min(1, progress.percentage / 100))
                          : 0
                      })`,
                    }}
                  />
                </div>

                {/* Saved vs Target Figures */}
                <div className={styles.figuresRow}>
                  <div className={styles.figureBlock}>
                    <span className={styles.figureLabel}>Saved</span>
                    <MoneyAmount
                      amountMinor={goal.savedMinor}
                      size="md"
                      className={styles.figureValue}
                    />
                  </div>

                  <div className={`${styles.figureBlock} ${styles.figureBlockRight}`}>
                    <span className={styles.figureLabel}>Target</span>
                    <MoneyAmount
                      amountMinor={goal.targetMinor}
                      size="md"
                      tone="muted"
                      className={styles.figureTarget}
                    />
                  </div>
                </div>

                {/* 3D Happy Flow Celebration Badge on 100% Completed Goals */}
                {isAchieved ? (
                  <div className={styles.celebrationBadge}>
                    <img
                      src={happyImgFailed ? HAPPY_FLOW_FALLBACK : HAPPY_FLOW_URL}
                      alt="Happy Flow celebrating completed goal"
                      className={
                        happyImgFailed ? styles.celebrationImgFallback : styles.celebrationImg
                      }
                      draggable={false}
                      onError={() => setHappyImgFailed(true)}
                    />
                    <div className={styles.celebrationCopy}>
                      <span className={styles.celebrationTitle}>100% funded</span>
                      <p className={styles.celebrationNote}>
                        {getGoalNote(100, goal.name)}
                      </p>
                    </div>
                  </div>
                ) : null}

                {/* Footer Actions */}
                <div className={styles.cardFooter}>
                  {isAchieved ? (
                    <>
                      <Link
                        to={`/share?template=goal&goal=${goal.id}`}
                        className={styles.cardPrimaryBtn}
                      >
                        <Share2 size={14} strokeWidth={1.5} aria-hidden="true" />
                        <span>Share milestone</span>
                      </Link>
                      <button
                        type="button"
                        className={styles.cardSecondaryBtn}
                        onClick={() => openTopUpSheet(goal)}
                      >
                        <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
                        <span>Top up</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className={styles.cardPrimaryBtn}
                        onClick={() => openTopUpSheet(goal)}
                      >
                        <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
                        <span>Top up</span>
                      </button>

                      {progress.percentage >= 25 ? (
                        <Link
                          to={`/share?template=goal&goal=${goal.id}`}
                          className={styles.quietLink}
                        >
                          <Share2 size={14} strokeWidth={1.5} aria-hidden="true" />
                          <span>Share</span>
                        </Link>
                      ) : null}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Top Up Sheet */}
      <BottomSheet
        open={Boolean(activeTopUpGoal)}
        onClose={() => setTopUpGoalId(null)}
        title={activeTopUpGoal ? `Top up ${activeTopUpGoal.name}` : 'Top up pot'}
        subtitle="Move funds calmly toward your target"
        footer={
          <div className={styles.sheetFooter}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => setTopUpGoalId(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="topup-goal-form"
              className={styles.primaryBtn}
              disabled={parsedTopUpMinor <= 0}
            >
              Add to pot
            </button>
          </div>
        }
      >
        {activeTopUpGoal && activeTopUpProgress ? (
          <form id="topup-goal-form" className={styles.form} onSubmit={handleTopUpSubmit}>
            <div className={styles.topUpSummary}>
              <div className={styles.topUpPotInfo}>
                <CategoryBadge
                  icon={activeTopUpGoal.icon}
                  swatch={activeTopUpGoal.swatch}
                  size="sm"
                  className={styles.roundBadge}
                />
                <div className={styles.topUpPotMeta}>
                  <span className={styles.topUpPotName}>{activeTopUpGoal.name}</span>
                  <div className={styles.topUpPotRem}>
                    {activeTopUpProgress.remainingMinor > 0 ? (
                      <>
                        <MoneyAmount
                          amountMinor={activeTopUpProgress.remainingMinor}
                          size="sm"
                          tone="muted"
                        />
                        <span>left to target</span>
                      </>
                    ) : (
                      <span>Target already reached</span>
                    )}
                  </div>
                </div>
              </div>
              <span className={styles.topUpPct}>{activeTopUpProgress.percentage}%</span>
            </div>

            <div className={styles.field}>
              <label htmlFor="topup-amount" className={styles.label}>
                Amount to add
              </label>
              <div className={styles.amountWrap}>
                <span className={styles.currencyPrefix} aria-hidden="true">
                  {currencySymbol}
                </span>
                <input
                  id="topup-amount"
                  type="text"
                  inputMode="decimal"
                  className={`${styles.input} ${styles.monoInput} ${styles.amountInput}`}
                  placeholder="0.00"
                  value={topUpInput}
                  onChange={(e) => setTopUpInput(e.target.value)}
                  autoFocus
                />
              </div>

              <div className={styles.presetRow}>
                {presets.map((minor) => (
                  <button
                    key={minor}
                    type="button"
                    className={styles.presetBtn}
                    onClick={() => setTopUpInput(minorToInputValue(minor, currency))}
                  >
                    +{formatMoney(minor, currency, { compact: true })}
                  </button>
                ))}
                {activeTopUpProgress.remainingMinor > 0 ? (
                  <button
                    type="button"
                    className={styles.presetBtn}
                    onClick={() =>
                      setTopUpInput(
                        minorToInputValue(activeTopUpProgress.remainingMinor, currency),
                      )
                    }
                  >
                    Fill remaining
                  </button>
                ) : null}
              </div>
            </div>

            <div className={styles.field}>
              <span className={styles.label}>Source wallet</span>
              <div className={styles.walletPicker} role="radiogroup" aria-label="Source wallet">
                {walletBalances.map(({ wallet, balanceMinor }) => {
                  const active = selectedWalletId === wallet.id;
                  return (
                    <button
                      key={wallet.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`${styles.walletOption} ${
                        active ? styles.walletOptionActive : ''
                      }`}
                      onClick={() => setSelectedWalletId(wallet.id)}
                    >
                      <span className={styles.walletOptionName}>{wallet.name}</span>
                      <MoneyAmount amountMinor={balanceMinor} size="sm" tone="muted" />
                    </button>
                  );
                })}
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedWalletId === ''}
                  className={`${styles.walletOption} ${
                    selectedWalletId === '' ? styles.walletOptionActive : ''
                  }`}
                  onClick={() => setSelectedWalletId('')}
                >
                  <span className={styles.walletOptionName}>Pot balance only</span>
                  <span className={styles.walletOptionHint}>No wallet debit</span>
                </button>
              </div>
            </div>
          </form>
        ) : null}
      </BottomSheet>

      {/* New Pot Sheet */}
      <BottomSheet
        open={newSheetOpen}
        onClose={() => setNewSheetOpen(false)}
        title={activeWorkspace === 'business' ? 'New reserve pot' : 'New savings pot'}
        subtitle={`Saved in ${scopeLabel}`}
        footer={
          <div className={styles.sheetFooter}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => setNewSheetOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-goal-form"
              className={styles.primaryBtn}
              disabled={!potName.trim() || parsedTargetMinor <= 0}
            >
              Create pot
            </button>
          </div>
        }
      >
        <form id="new-goal-form" className={styles.form} onSubmit={handleCreatePot}>
          <div className={styles.field}>
            <label htmlFor="pot-name" className={styles.label}>
              Pot name
            </label>
            <input
              id="pot-name"
              type="text"
              className={styles.input}
              placeholder={
                activeWorkspace === 'business' ? 'Equipment Reserve' : 'Rainy Day Buffer'
              }
              value={potName}
              onChange={(e) => setPotName(e.target.value)}
              maxLength={40}
              required
              autoFocus
            />
          </div>

          <div className={styles.fieldRow}>
            <div className={styles.field}>
              <label htmlFor="pot-target" className={styles.label}>
                Target
              </label>
              <div className={styles.amountWrap}>
                <span className={styles.currencyPrefix} aria-hidden="true">
                  {currencySymbol}
                </span>
                <input
                  id="pot-target"
                  type="text"
                  inputMode="decimal"
                  className={`${styles.input} ${styles.monoInput} ${styles.amountInput}`}
                  placeholder="25,000.00"
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="pot-saved" className={styles.label}>
                Saved
              </label>
              <div className={styles.amountWrap}>
                <span className={styles.currencyPrefix} aria-hidden="true">
                  {currencySymbol}
                </span>
                <input
                  id="pot-saved"
                  type="text"
                  inputMode="decimal"
                  className={`${styles.input} ${styles.monoInput} ${styles.amountInput}`}
                  placeholder="0.00"
                  value={startingInput}
                  onChange={(e) => setStartingInput(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor="pot-date" className={styles.label}>
              Target date (optional)
            </label>
            <input
              id="pot-date"
              type="date"
              className={styles.input}
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Ink swatch</span>
            <div className={styles.swatchRow} role="radiogroup" aria-label="Ink swatch">
              {SWATCH_LIST.map((item) => {
                const active = swatch === item;
                return (
                  <button
                    key={item}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={item}
                    className={`${styles.swatchBtn} ${active ? styles.swatchBtnActive : ''}`}
                    onClick={() => setSwatch(item)}
                  >
                    <span
                      className={styles.swatchDot}
                      style={{ backgroundColor: SWATCH_VARS[item] }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Icon</span>
            <div className={styles.iconGrid} role="radiogroup" aria-label="Pot icon">
              {POT_ICON_OPTIONS.map((key) => {
                const active = icon === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={key}
                    className={`${styles.iconBtn} ${active ? styles.iconBtnActive : ''}`}
                    onClick={() => setIcon(key)}
                  >
                    <CategoryIcon name={key} size={16} />
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}
