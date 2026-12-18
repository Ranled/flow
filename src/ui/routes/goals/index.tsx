import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownLeft,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Flame,
  ImagePlus,
  Lock,
  Pencil,
  Plus,
  Share2,
  ShoppingBag,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { webHaptics } from '../../../adapters/web/webHaptics';
import { CURRENCIES } from '../../../core/constants';
import { formatShortDate } from '../../../core/dateUtils';
import {
  computeGoalPace,
  computeGoalProgress,
  computeWithdrawImpactDays,
} from '../../../core/goals';
import { readGoalImageFile } from '../../../core/imageUtils';
import { GoalPhotoCropper } from './GoalPhotoCropper';
import {
  computeWalletBalance,
  getActiveBusiness,
  getWorkspaceCategories,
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
import { MoneyAmount } from '../../components/MoneyAmount';
import { FlowLiveCharacter } from '../../mascot/FlowLiveCharacter';
import styles from './GoalsRoute.module.css';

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

function sanitizeSafeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function GoalsRoute() {
  const snapshot = useFlowStore((s) => s.snapshot);
  const addGoal = useFlowStore((s) => s.addGoal);
  const updateGoal = useFlowStore((s) => s.updateGoal);
  const topUpGoal = useFlowStore((s) => s.topUpGoal);
  const withdrawFromGoal = useFlowStore((s) => s.withdrawFromGoal);
  const markGoalBought = useFlowStore((s) => s.markGoalBought);
  const deleteGoal = useFlowStore((s) => s.deleteGoal);
  const showToast = useFlowStore((s) => s.showToast);

  const activeWorkspace = snapshot.activeWorkspace;
  const currency = snapshot.preferences.currency;
  const currencySymbol = getCurrencySymbol(currency);
  const activeBusiness = useMemo(() => getActiveBusiness(snapshot), [snapshot]);
  const activeBusinessId = activeWorkspace === 'business' ? activeBusiness.id : undefined;

  // Active vs Trophy Shelf tab
  const [vaultTab, setVaultTab] = useState<'active' | 'trophy'>('active');
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});

  // Create / Edit Pot Sheet state
  const [potSheetOpen, setPotSheetOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [potName, setPotName] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [startingInput, setStartingInput] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [swatch, setSwatch] = useState<CategorySwatch>('sage');
  const [icon, setIcon] = useState<string>('piggy-bank');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [cropDraft, setCropDraft] = useState<{
    dataUrl: string;
    width: number;
    height: number;
  } | null>(null);
  const [productUrl, setProductUrl] = useState('');
  const [potNote, setPotNote] = useState('');
  const [potLocked, setPotLocked] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Top Up Sheet state
  const [topUpGoalId, setTopUpGoalId] = useState<string | null>(null);
  const [topUpInput, setTopUpInput] = useState('');
  const [topUpNote, setTopUpNote] = useState('');
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');

  // Withdraw Sheet state (with Locked Pot 2-step warning!)
  const [withdrawGoalId, setWithdrawGoalId] = useState<string | null>(null);
  const [withdrawInput, setWithdrawInput] = useState('');
  const [withdrawWalletId, setWithdrawWalletId] = useState<string>('');
  const [withdrawNote, setWithdrawNote] = useState('');
  const [lockConfirmStep, setLockConfirmStep] = useState(false);

  // Mark as Bought Sheet state
  const [boughtGoalId, setBoughtGoalId] = useState<string | null>(null);
  const [boughtLogExpense, setBoughtLogExpense] = useState(true);
  const [boughtCategoryId, setBoughtCategoryId] = useState('');
  const [boughtWalletId, setBoughtWalletId] = useState('');

  const wsGoals = useMemo(
    () => getWorkspaceGoals(snapshot.goals, activeWorkspace, activeBusinessId),
    [snapshot.goals, activeWorkspace, activeBusinessId],
  );

  const activeGoals = useMemo(() => wsGoals.filter((g) => !g.boughtAt), [wsGoals]);
  const trophyGoals = useMemo(
    () =>
      wsGoals
        .filter((g) => Boolean(g.boughtAt))
        .sort((a, b) => (b.boughtAt ?? '').localeCompare(a.boughtAt ?? '')),
    [wsGoals],
  );

  const wsWallets = useMemo(
    () => getWorkspaceWallets(snapshot.wallets, activeWorkspace, false, activeBusinessId),
    [snapshot.wallets, activeWorkspace, activeBusinessId],
  );

  const expenseCategories = useMemo(
    () => getWorkspaceCategories(snapshot.categories, activeWorkspace, 'expense', activeBusinessId),
    [snapshot.categories, activeWorkspace, activeBusinessId],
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

    for (const goal of activeGoals) {
      savedMinor += goal.savedMinor;
      targetMinor += goal.targetMinor;
      if (computeGoalProgress(goal).percentage >= 100) {
        completed += 1;
      }
    }

    const overallPct =
      targetMinor > 0 ? Math.min(100, Math.round((savedMinor / targetMinor) * 100)) : 0;

    return { savedMinor, targetMinor, completed, overallPct };
  }, [activeGoals]);

  const activeTopUpGoal: SavingsGoal | null = useMemo(
    () => wsGoals.find((goal) => goal.id === topUpGoalId) ?? null,
    [wsGoals, topUpGoalId],
  );

  const activeTopUpProgress = useMemo(
    () => (activeTopUpGoal ? computeGoalProgress(activeTopUpGoal) : null),
    [activeTopUpGoal],
  );

  const activeWithdrawGoal: SavingsGoal | null = useMemo(
    () => wsGoals.find((goal) => goal.id === withdrawGoalId) ?? null,
    [wsGoals, withdrawGoalId],
  );

  const activeBoughtGoal: SavingsGoal | null = useMemo(
    () => wsGoals.find((goal) => goal.id === boughtGoalId) ?? null,
    [wsGoals, boughtGoalId],
  );

  const openNewPotSheet = () => {
    setEditingGoalId(null);
    setPotName('');
    setTargetInput('');
    setStartingInput('');
    setTargetDate('');
    setSwatch(activeWorkspace === 'business' ? 'slate' : 'sage');
    setIcon(activeWorkspace === 'business' ? 'building-2' : 'piggy-bank');
    setPhotoDataUrl('');
    setCropDraft(null);
    setProductUrl('');
    setPotNote('');
    setPotLocked(false);
    setConfirmDelete(false);
    setPotSheetOpen(true);
  };

  const openEditPotSheet = (goal: SavingsGoal) => {
    setEditingGoalId(goal.id);
    setPotName(goal.name);
    setTargetInput(minorToInputValue(goal.targetMinor, currency));
    setStartingInput(minorToInputValue(goal.savedMinor, currency));
    setTargetDate(goal.targetDate ?? '');
    setSwatch(goal.swatch);
    setIcon(goal.icon);
    setPhotoDataUrl(goal.imageDataUrl ?? '');
    setCropDraft(null);
    setProductUrl(goal.productUrl ?? '');
    setPotNote(goal.note ?? '');
    setPotLocked(Boolean(goal.locked));
    setConfirmDelete(false);
    setPotSheetOpen(true);
  };

  const openTopUpSheet = (goal: SavingsGoal) => {
    const defaultWallet = wsWallets.find((w) => w.isDefault) ?? wsWallets[0];
    setTopUpGoalId(goal.id);
    setTopUpInput('');
    setTopUpNote('');
    setSelectedWalletId(defaultWallet?.id ?? '');
  };

  const openWithdrawSheet = (goal: SavingsGoal) => {
    const defaultWallet = wsWallets.find((w) => w.isDefault) ?? wsWallets[0];
    setWithdrawGoalId(goal.id);
    setWithdrawInput('');
    setWithdrawNote('');
    setWithdrawWalletId(defaultWallet?.id ?? '');
    setLockConfirmStep(false);
  };

  const openBoughtSheet = (goal: SavingsGoal) => {
    const shoppingCat =
      expenseCategories.find((c) => c.name.toLowerCase().includes('shop')) ??
      expenseCategories[0];
    setBoughtGoalId(goal.id);
    setBoughtLogExpense(true);
    setBoughtCategoryId(shoppingCat?.id ?? '');
    setBoughtWalletId(''); // default: paid from pot (no double wallet deduction)
  };

  const handlePhotoSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const loaded = await readGoalImageFile(file);
      setCropDraft(loaded);
      webHaptics.light();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load image');
    }
  };

  const handleSavePot = (event: FormEvent) => {
    event.preventDefault();
    const cleanName = potName.trim();
    const targetMinor = Math.max(0, parseMajorToMinor(targetInput, currency));
    if (!cleanName || targetMinor <= 0) return;

    if (editingGoalId) {
      updateGoal(editingGoalId, {
        name: cleanName,
        targetMinor,
        targetDate: targetDate || undefined,
        icon,
        swatch,
        imageDataUrl: photoDataUrl || undefined,
        productUrl: productUrl.trim() || undefined,
        note: potNote.trim() || undefined,
        locked: potLocked,
      });
    } else {
      const savedMinor = Math.max(0, parseMajorToMinor(startingInput, currency));
      addGoal({
        name: cleanName,
        targetMinor,
        savedMinor,
        icon,
        swatch,
        targetDate: targetDate || undefined,
        imageDataUrl: photoDataUrl || undefined,
        productUrl: productUrl.trim() || undefined,
        note: potNote.trim() || undefined,
        locked: potLocked,
      });
    }

    webHaptics.light();
    setPotSheetOpen(false);
  };

  const handleDeleteEditingGoal = () => {
    if (!editingGoalId) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      webHaptics.light();
      return;
    }
    deleteGoal(editingGoalId);
    webHaptics.medium();
    setPotSheetOpen(false);
    setEditingGoalId(null);
  };

  const handleTopUpSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!activeTopUpGoal) return;

    const amountMinor = Math.max(0, parseMajorToMinor(topUpInput, currency));
    if (amountMinor <= 0) return;

    topUpGoal(activeTopUpGoal.id, amountMinor, selectedWalletId || undefined, topUpNote || undefined);
    webHaptics.medium();
    setTopUpGoalId(null);
  };

  const handleWithdrawSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!activeWithdrawGoal) return;

    const amountMinor = Math.min(
      activeWithdrawGoal.savedMinor,
      Math.max(0, parseMajorToMinor(withdrawInput, currency)),
    );
    if (amountMinor <= 0) return;

    // Locked Pot guard: pause and show exact timeline delay before confirming!
    if (activeWithdrawGoal.locked && !lockConfirmStep) {
      setLockConfirmStep(true);
      webHaptics.medium();
      return;
    }

    withdrawFromGoal(
      activeWithdrawGoal.id,
      amountMinor,
      withdrawWalletId || undefined,
      withdrawNote || undefined,
    );
    webHaptics.medium();
    setWithdrawGoalId(null);
    setLockConfirmStep(false);
  };

  const handleConfirmBought = (event: FormEvent) => {
    event.preventDefault();
    if (!activeBoughtGoal) return;

    markGoalBought(activeBoughtGoal.id, {
      logExpense: boughtLogExpense,
      categoryId: boughtCategoryId || undefined,
      walletId: boughtWalletId || undefined,
    });
    webHaptics.medium();
    setBoughtGoalId(null);
    setVaultTab('trophy');
  };

  const toggleHistory = (goalId: string) => {
    setExpandedHistoryIds((prev) => ({ ...prev, [goalId]: !prev[goalId] }));
  };

  const presets = getQuickTopUpPresets(currency);
  const scopeLabel = activeWorkspace === 'business' ? activeBusiness.name : 'Personal ledger';
  const parsedTopUpMinor = Math.max(0, parseMajorToMinor(topUpInput, currency));
  const parsedTargetMinor = Math.max(0, parseMajorToMinor(targetInput, currency));
  const parsedWithdrawMinor = activeWithdrawGoal
    ? Math.min(activeWithdrawGoal.savedMinor, Math.max(0, parseMajorToMinor(withdrawInput, currency)))
    : 0;
  const withdrawImpactDays =
    activeWithdrawGoal && parsedWithdrawMinor > 0
      ? computeWithdrawImpactDays(activeWithdrawGoal, parsedWithdrawMinor)
      : 0;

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
          {activeGoals.length} active · {trophyGoals.length} bought
        </span>
      </header>

      {/* Luminous Yellow-White-to-Gray-Blue + New Dream Pot CTA Banner */}
      <button type="button" className={styles.ctaBanner} onClick={openNewPotSheet}>
        <div className={styles.ctaCopy}>
          <span className={styles.ctaEyebrow}>{scopeLabel} · Dream Vault</span>
          <span className={styles.ctaTitle}>
            {activeWorkspace === 'business' ? 'New reserve pot' : 'New dream pot'}
          </span>
          <span className={styles.ctaSub}>
            {activeGoals.length > 0
              ? `${totals.overallPct}% funded across ${activeGoals.length} active ${activeGoals.length === 1 ? 'goal' : 'goals'}`
              : 'Add a photo of what you want and watch it come into focus'}
          </span>
        </div>

        <span className={styles.ctaCircle} aria-hidden="true">
          <Plus size={20} strokeWidth={1.5} />
        </span>
      </button>

      {/* Compact Overall Summary Strip */}
      {activeGoals.length > 0 ? (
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

      {/* Active Pots vs Trophy Shelf Switcher */}
      <div className={styles.vaultTabs} role="tablist" aria-label="Dream Vault views">
        <button
          type="button"
          role="tab"
          aria-selected={vaultTab === 'active'}
          className={`${styles.vaultTabBtn} ${vaultTab === 'active' ? styles.vaultTabBtnActive : ''}`}
          onClick={() => setVaultTab('active')}
        >
          <Sparkles size={13} strokeWidth={1.7} aria-hidden="true" />
          <span>Active Pots</span>
          <span className={styles.vaultTabCount}>{activeGoals.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={vaultTab === 'trophy'}
          className={`${styles.vaultTabBtn} ${vaultTab === 'trophy' ? styles.vaultTabBtnActive : ''}`}
          onClick={() => setVaultTab('trophy')}
        >
          <Trophy size={13} strokeWidth={1.7} aria-hidden="true" />
          <span>Trophy Shelf</span>
          <span className={styles.vaultTabCount}>{trophyGoals.length}</span>
        </button>
      </div>

      {/* ACTIVE GOALS TAB */}
      {vaultTab === 'active' ? (
        activeGoals.length === 0 ? (
          <section className={styles.emptyCard}>
            <h2 className={styles.emptyTitle}>
              {activeWorkspace === 'business'
                ? `No reserve pots in ${activeBusiness.name} yet`
                : 'No active dream pots yet'}
            </h2>
            <p className={styles.emptyText}>
              Add a photo of what you want to buy, set a target date, and watch it reveal to 100% as you save.
            </p>
            <button type="button" className={styles.primaryBtn} onClick={openNewPotSheet}>
              <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>New dream pot</span>
            </button>
          </section>
        ) : (
          <section className={styles.goalGrid} aria-label="Active savings goals">
            {activeGoals.map((goal) => {
              const progress = computeGoalProgress(goal);
              const pace = computeGoalPace(goal);
              const isAchieved = progress.percentage >= 100;
              const safeUrl = sanitizeSafeExternalUrl(goal.productUrl);
              const contributions = goal.contributions ?? [];
              const historyOpen = Boolean(expandedHistoryIds[goal.id]);

              const paceBadgeLabel =
                pace.status === 'achieved'
                  ? '100% Ready to buy'
                  : pace.status === 'ahead'
                    ? `Ahead by ${Math.abs(pace.deltaDays)}d`
                    : pace.status === 'behind'
                      ? `Behind by ${Math.abs(pace.deltaDays)}d`
                      : pace.status === 'overdue'
                        ? 'Past target date'
                        : pace.status === 'on-track'
                          ? 'On track'
                          : 'Building pace';

              const paceBadgeClass =
                pace.status === 'ahead' || pace.status === 'achieved'
                  ? styles.paceAhead
                  : pace.status === 'on-track'
                    ? styles.paceOnTrack
                    : pace.status === 'behind'
                      ? styles.paceBehind
                      : pace.status === 'overdue'
                        ? styles.paceOverdue
                        : '';

              return (
                <article
                  key={goal.id}
                  className={`${styles.goalCard} ${goal.imageDataUrl ? styles.goalCardWithPhoto : ''}`}
                >
                  {/* #1 Boxed Soft-Edged Photo Reveal with Circling Theme-Gradient Outline */}
                  {goal.imageDataUrl ? (
                    <div className={styles.photoBoxStage}>
                      <div className={styles.photoRingFrame}>
                        <div className={styles.photoHero}>
                          <img
                            src={goal.imageDataUrl}
                            alt=""
                            className={styles.photoBase}
                            draggable={false}
                          />
                          <img
                            src={goal.imageDataUrl}
                            alt={`${goal.name} dream item`}
                            className={styles.photoReveal}
                            style={{
                              clipPath: `inset(0 ${Math.max(0, 100 - progress.percentage)}% 0 0)`,
                            }}
                            draggable={false}
                          />
                          {progress.percentage > 0 && progress.percentage < 100 ? (
                            <div
                              className={styles.photoRevealSeam}
                              style={{ left: `${progress.percentage}%` }}
                              aria-hidden="true"
                            />
                          ) : null}
                          <div className={styles.photoScrim} aria-hidden="true" />
                          <div className={styles.photoTopBadges}>
                            {goal.locked ? (
                              <span className={styles.photoGlassPill}>
                                <Lock size={11} strokeWidth={2} aria-hidden="true" />
                                <span>Locked pot</span>
                              </span>
                            ) : (
                              <span />
                            )}
                            <span
                              className={`${styles.photoGlassPill} ${isAchieved ? styles.photoGlassPillDark : ''}`}
                            >
                              {isAchieved ? (
                                <Check size={11} strokeWidth={2.2} aria-hidden="true" />
                              ) : null}
                              <span>{progress.percentage}% revealed</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {/* Header */}
                  <div className={styles.goalHeader}>
                    <div className={styles.goalIdentity}>
                      {!goal.imageDataUrl ? (
                        <CategoryBadge
                          icon={goal.icon}
                          swatch={goal.swatch}
                          size="md"
                          className={styles.roundBadge}
                        />
                      ) : null}
                      <div className={styles.goalTitleGroup}>
                        <h2 className={styles.goalName}>{goal.name}</h2>
                        <span className={styles.goalMeta}>
                          {isAchieved ? (
                            'Target reached — ready to buy!'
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
                          {!goal.imageDataUrl && goal.locked ? (
                            <span className={styles.lockBadgeInline}>
                              <Lock size={10} strokeWidth={2} aria-hidden="true" />
                              Locked
                            </span>
                          ) : null}
                        </span>
                      </div>
                    </div>

                    <div className={styles.headerRight}>
                      {!goal.imageDataUrl ? (
                        <span
                          className={`${styles.pctBadge} ${isAchieved ? styles.pctBadgeDone : ''}`}
                        >
                          {isAchieved ? <Check size={12} strokeWidth={1.8} aria-hidden="true" /> : null}
                          <span>{progress.percentage}%</span>
                        </span>
                      ) : null}
                      <button
                        type="button"
                        className={styles.iconActionBtn}
                        onClick={() => openEditPotSheet(goal)}
                        aria-label={`Edit ${goal.name}`}
                        title="Edit pot"
                      >
                        <Pencil size={13} strokeWidth={1.7} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Optional Note & Store Link */}
                  {goal.note || safeUrl ? (
                    <div className={styles.goalNoteRow}>
                      {goal.note ? <span className={styles.goalNoteText}>{goal.note}</span> : <span />}
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.storeLink}
                        >
                          <span>Store link</span>
                          <ExternalLink size={11} strokeWidth={1.7} aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  ) : null}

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

                  {/* #2 Smart Pace & ETA Monitor */}
                  {!isAchieved ? (
                    <div className={styles.paceBox}>
                      <div className={styles.paceTopRow}>
                        <span className={`${styles.paceStatusPill} ${paceBadgeClass}`}>
                          <CalendarClock size={11} strokeWidth={1.8} aria-hidden="true" />
                          <span>{paceBadgeLabel}</span>
                        </span>
                        {pace.streakWeeks >= 1 ? (
                          <span className={styles.streakPill}>
                            <Flame size={12} strokeWidth={1.9} aria-hidden="true" />
                            <span>
                              {pace.streakWeeks}-wk streak
                            </span>
                          </span>
                        ) : null}
                      </div>

                      <div className={styles.paceDetailsRow}>
                        {pace.dailyNeededMinor !== null && pace.weeklyNeededMinor !== null ? (
                          <span>
                            Pace needed:{' '}
                            <strong className={styles.paceStrong}>
                              {formatMoney(pace.dailyNeededMinor, currency)}/day
                            </strong>{' '}
                            ·{' '}
                            <strong className={styles.paceStrong}>
                              {formatMoney(pace.weeklyNeededMinor, currency)}/wk
                            </strong>
                          </span>
                        ) : (
                          <span>
                            <strong className={styles.paceStrong}>
                              {formatMoney(progress.remainingMinor, currency)}
                            </strong>{' '}
                            left to unlock
                          </span>
                        )}

                        {pace.estimatedBuyDateIso ? (
                          <span>
                            Est. buy:{' '}
                            <strong className={styles.paceStrong}>
                              {formatShortDate(pace.estimatedBuyDateIso)}
                            </strong>
                          </span>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {/* #4 Live 3D Flow Celebration Badge on 100% Completed Goals */}
                  {isAchieved ? (
                    <div className={styles.celebrationLive3d}>
                      <div className={styles.celebration3dStage}>
                        <FlowLiveCharacter expression="smile" size={76} interactive />
                      </div>
                      <div className={styles.celebrationCopy}>
                        <span className={styles.celebrationTitle}>100% funded — ready to buy!</span>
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
                        <button
                          type="button"
                          className={styles.cardPrimaryBtn}
                          onClick={() => openBoughtSheet(goal)}
                        >
                          <ShoppingBag size={14} strokeWidth={1.6} aria-hidden="true" />
                          <span>Mark as bought</span>
                        </button>
                        <Link
                          to={`/share?template=goal&goal=${goal.id}`}
                          className={styles.cardSecondaryBtn}
                        >
                          <Share2 size={14} strokeWidth={1.5} aria-hidden="true" />
                          <span>Share</span>
                        </Link>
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

                        {goal.savedMinor > 0 ? (
                          <button
                            type="button"
                            className={styles.cardSecondaryBtn}
                            onClick={() => openWithdrawSheet(goal)}
                          >
                            <ArrowDownLeft size={14} strokeWidth={1.5} aria-hidden="true" />
                            <span>Withdraw</span>
                          </button>
                        ) : null}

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

                  {/* Per-Goal Deposit History Timeline */}
                  {contributions.length > 0 ? (
                    <div>
                      <button
                        type="button"
                        className={styles.historyToggle}
                        onClick={() => toggleHistory(goal.id)}
                        aria-expanded={historyOpen}
                      >
                        <span>
                          Savings timeline ({contributions.length}{' '}
                          {contributions.length === 1 ? 'entry' : 'entries'})
                        </span>
                        {historyOpen ? (
                          <ChevronUp size={14} strokeWidth={1.7} aria-hidden="true" />
                        ) : (
                          <ChevronDown size={14} strokeWidth={1.7} aria-hidden="true" />
                        )}
                      </button>

                      {historyOpen ? (
                        <div className={styles.historyList}>
                          {contributions.slice(0, 6).map((item) => {
                            const isPositive = item.amountMinor >= 0;
                            return (
                              <div key={item.id} className={styles.historyRow}>
                                <div className={styles.historyRowLeft}>
                                  <span className={styles.historyNote}>
                                    {item.note || (isPositive ? 'Deposit' : 'Withdrawal')}
                                  </span>
                                  <span className={styles.historyDate}>
                                    {formatShortDate(item.timestamp)}
                                  </span>
                                </div>
                                <span
                                  className={
                                    isPositive ? styles.historyAmountPos : styles.historyAmountNeg
                                  }
                                >
                                  {isPositive ? '+' : '-'}
                                  {formatMoney(Math.abs(item.amountMinor), currency)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </section>
        )
      ) : (
        /* TROPHY SHELF TAB (#4) */
        trophyGoals.length === 0 ? (
          <section className={styles.emptyCard}>
            <h2 className={styles.emptyTitle}>Your Trophy Shelf is ready</h2>
            <p className={styles.emptyText}>
              When any dream pot hits 100% and you tap &ldquo;Mark as bought,&rdquo; it unlocks here as a debt-free win you can look back on anytime.
            </p>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => setVaultTab('active')}
            >
              Back to Active Pots
            </button>
          </section>
        ) : (
          <section className={styles.goalGrid} aria-label="Bought Trophy Shelf">
            {trophyGoals.map((goal) => (
              <article key={goal.id} className={styles.trophyCard}>
                {goal.imageDataUrl ? (
                  <div className={styles.photoBoxStage}>
                    <div className={styles.photoRingFrame}>
                      <div className={styles.trophyPhotoWrap}>
                        <img
                          src={goal.imageDataUrl}
                          alt={goal.name}
                          className={styles.trophyPhotoImg}
                          draggable={false}
                        />
                      </div>
                    </div>
                  </div>
                ) : null}

                <div className={styles.goalHeader}>
                  <div className={styles.goalIdentity}>
                    {!goal.imageDataUrl ? (
                      <CategoryBadge
                        icon={goal.icon}
                        swatch={goal.swatch}
                        size="md"
                        className={styles.roundBadge}
                      />
                    ) : null}
                    <div className={styles.goalTitleGroup}>
                      <h2 className={styles.goalName}>{goal.name}</h2>
                      <span className={styles.goalMeta}>
                        Bought {goal.boughtAt ? formatShortDate(goal.boughtAt) : 'cash'}
                      </span>
                    </div>
                  </div>

                  <span className={styles.trophyBadge}>
                    <Trophy size={11} strokeWidth={1.8} aria-hidden="true" />
                    <span>Bought</span>
                  </span>
                </div>

                <div className={styles.figuresRow}>
                  <div className={styles.figureBlock}>
                    <span className={styles.figureLabel}>Paid cash from pot</span>
                    <MoneyAmount
                      amountMinor={Math.max(goal.savedMinor, goal.targetMinor)}
                      size="md"
                      className={styles.figureValue}
                    />
                  </div>
                  <div className={styles.cardFooter}>
                    <Link
                      to={`/share?template=goal&goal=${goal.id}`}
                      className={styles.cardSecondaryBtn}
                    >
                      <Share2 size={13} strokeWidth={1.6} aria-hidden="true" />
                      <span>Share win</span>
                    </Link>
                    <button
                      type="button"
                      className={styles.iconActionBtn}
                      onClick={() => deleteGoal(goal.id)}
                      aria-label={`Remove ${goal.name} from Trophy Shelf`}
                      title="Remove"
                    >
                      <Trash2 size={13} strokeWidth={1.7} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )
      )}

      {/* TOP UP SHEET */}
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
          <form id="topup-goal-form" className={styles.sheetForm} onSubmit={handleTopUpSubmit}>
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
                  <span className={styles.topUpPotRem}>
                    {activeTopUpProgress.remainingMinor > 0 ? (
                      <>
                        <MoneyAmount amountMinor={activeTopUpProgress.remainingMinor} size="sm" />
                        <span>remaining</span>
                      </>
                    ) : (
                      'Already at 100%'
                    )}
                  </span>
                </div>
              </div>
              <span className={styles.topUpPct}>{activeTopUpProgress.percentage}%</span>
            </div>

            <div className={styles.field}>
              <label htmlFor="topup-amount" className={styles.label}>
                Amount ({currencySymbol})
              </label>
              <input
                id="topup-amount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                className={styles.input}
                value={topUpInput}
                onChange={(e) => setTopUpInput(e.target.value)}
                placeholder="0.00"
                autoFocus
                required
              />
              <div className={styles.presetRow}>
                {presets.map((presetMinor) => (
                  <button
                    key={presetMinor}
                    type="button"
                    className={styles.presetBtn}
                    onClick={() => setTopUpInput(minorToInputValue(presetMinor, currency))}
                  >
                    +{formatMoney(presetMinor, currency)}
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
                    Fill 100%
                  </button>
                ) : null}
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="topup-note" className={styles.label}>
                Note (optional)
              </label>
              <input
                id="topup-note"
                type="text"
                className={styles.input}
                value={topUpNote}
                onChange={(e) => setTopUpNote(e.target.value)}
                placeholder="e.g. Payday deposit, bonus, side gig"
                maxLength={48}
              />
            </div>

            <div className={styles.field}>
              <span className={styles.label}>Transfer from wallet (optional)</span>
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
                  <span className={styles.walletOptionHint}>No wallet transfer</span>
                </button>
              </div>
            </div>
          </form>
        ) : null}
      </BottomSheet>

      {/* WITHDRAW SHEET WITH LOCKED POT WARNING */}
      <BottomSheet
        open={Boolean(activeWithdrawGoal)}
        onClose={() => {
          setWithdrawGoalId(null);
          setLockConfirmStep(false);
        }}
        title={activeWithdrawGoal ? `Withdraw from ${activeWithdrawGoal.name}` : 'Withdraw'}
        subtitle={
          activeWithdrawGoal?.locked
            ? 'This pot is locked to protect your goal timeline'
            : 'Take funds back out of this pot'
        }
        footer={
          lockConfirmStep ? undefined : (
            <div className={styles.sheetFooter}>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setWithdrawGoalId(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="withdraw-goal-form"
                className={styles.primaryBtn}
                disabled={parsedWithdrawMinor <= 0}
              >
                Withdraw
              </button>
            </div>
          )
        }
      >
        {activeWithdrawGoal ? (
          <form
            id="withdraw-goal-form"
            className={styles.sheetForm}
            onSubmit={handleWithdrawSubmit}
          >
            <div className={styles.topUpSummary}>
              <div className={styles.topUpPotInfo}>
                <CategoryBadge
                  icon={activeWithdrawGoal.icon}
                  swatch={activeWithdrawGoal.swatch}
                  size="sm"
                  className={styles.roundBadge}
                />
                <div className={styles.topUpPotMeta}>
                  <span className={styles.topUpPotName}>{activeWithdrawGoal.name}</span>
                  <span className={styles.topUpPotRem}>
                    Available:{' '}
                    <MoneyAmount amountMinor={activeWithdrawGoal.savedMinor} size="sm" />
                  </span>
                </div>
              </div>
              {activeWithdrawGoal.locked ? (
                <span className={styles.lockBadgeInline}>
                  <Lock size={10} strokeWidth={2} aria-hidden="true" />
                  Locked
                </span>
              ) : null}
            </div>

            <div className={styles.field}>
              <label htmlFor="withdraw-amount" className={styles.label}>
                Withdraw amount ({currencySymbol})
              </label>
              <input
                id="withdraw-amount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                className={styles.input}
                value={withdrawInput}
                onChange={(e) => {
                  setWithdrawInput(e.target.value);
                  setLockConfirmStep(false);
                }}
                placeholder="0.00"
                autoFocus
                required
              />
              <div className={styles.presetRow}>
                {[0.25, 0.5, 1].map((ratio) => {
                  const amt = Math.round(activeWithdrawGoal.savedMinor * ratio);
                  if (amt <= 0) return null;
                  return (
                    <button
                      key={ratio}
                      type="button"
                      className={styles.presetBtn}
                      onClick={() => {
                        setWithdrawInput(minorToInputValue(amt, currency));
                        setLockConfirmStep(false);
                      }}
                    >
                      {ratio === 1 ? 'All' : `${Math.round(ratio * 100)}%`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Locked Pot Impact Warning */}
            {parsedWithdrawMinor > 0 && activeWithdrawGoal.locked ? (
              <div className={styles.lockWarningCard} role="alert">
                <div className={styles.lockWarningHeader}>
                  <AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />
                  <span>Locked Pot Warning</span>
                </div>
                <p className={styles.lockWarningText}>
                  Withdrawing{' '}
                  <strong>{formatMoney(parsedWithdrawMinor, currency)}</strong> pushes your{' '}
                  <strong>{activeWithdrawGoal.name}</strong> back by{' '}
                  <strong>
                    {withdrawImpactDays} {withdrawImpactDays === 1 ? 'day' : 'days'}
                  </strong>
                  .{lockConfirmStep ? ' Continue?' : ''}
                </p>

                {lockConfirmStep ? (
                  <div className={styles.lockWarningActions}>
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      onClick={() => {
                        setLockConfirmStep(false);
                        setWithdrawGoalId(null);
                      }}
                    >
                      Keep saving
                    </button>
                    <button type="submit" className={styles.dangerBtn}>
                      Yes, withdraw anyway
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className={styles.field}>
              <label htmlFor="withdraw-note" className={styles.label}>
                Reason (optional)
              </label>
              <input
                id="withdraw-note"
                type="text"
                className={styles.input}
                value={withdrawNote}
                onChange={(e) => setWithdrawNote(e.target.value)}
                placeholder="e.g. Emergency bill"
                maxLength={48}
              />
            </div>

            <div className={styles.field}>
              <span className={styles.label}>Return funds to wallet (optional)</span>
              <div className={styles.walletPicker} role="radiogroup" aria-label="Destination wallet">
                {walletBalances.map(({ wallet, balanceMinor }) => {
                  const active = withdrawWalletId === wallet.id;
                  return (
                    <button
                      key={wallet.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`${styles.walletOption} ${
                        active ? styles.walletOptionActive : ''
                      }`}
                      onClick={() => setWithdrawWalletId(wallet.id)}
                    >
                      <span className={styles.walletOptionName}>{wallet.name}</span>
                      <MoneyAmount amountMinor={balanceMinor} size="sm" tone="muted" />
                    </button>
                  );
                })}
                <button
                  type="button"
                  role="radio"
                  aria-checked={withdrawWalletId === ''}
                  className={`${styles.walletOption} ${
                    withdrawWalletId === '' ? styles.walletOptionActive : ''
                  }`}
                  onClick={() => setWithdrawWalletId('')}
                >
                  <span className={styles.walletOptionName}>Pot balance only</span>
                  <span className={styles.walletOptionHint}>No wallet adjustment</span>
                </button>
              </div>
            </div>
          </form>
        ) : null}
      </BottomSheet>

      {/* MARK AS BOUGHT CELEBRATION SHEET (#4) */}
      <BottomSheet
        open={Boolean(activeBoughtGoal)}
        onClose={() => setBoughtGoalId(null)}
        title="Celebrate your purchase!"
        subtitle="Move this achieved goal to your Trophy Shelf"
        footer={
          <div className={styles.sheetFooter}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => setBoughtGoalId(null)}
            >
              Not yet
            </button>
            <button type="submit" form="mark-bought-form" className={styles.primaryBtn}>
              <Trophy size={14} strokeWidth={1.7} aria-hidden="true" />
              <span>Move to Trophy Shelf</span>
            </button>
          </div>
        }
      >
        {activeBoughtGoal ? (
          <form id="mark-bought-form" className={styles.sheetForm} onSubmit={handleConfirmBought}>
            <div className={styles.boughtHero}>
              {activeBoughtGoal.imageDataUrl ? (
                <img
                  src={activeBoughtGoal.imageDataUrl}
                  alt={activeBoughtGoal.name}
                  className={styles.boughtThumb}
                />
              ) : (
                <div className={styles.celebration3dStage}>
                  <FlowLiveCharacter expression="smile" size={68} interactive />
                </div>
              )}
              <div className={styles.topUpPotMeta}>
                <span className={styles.topUpPotName}>{activeBoughtGoal.name}</span>
                <span className={styles.topUpPotRem}>
                  Saved cash:{' '}
                  <MoneyAmount
                    amountMinor={Math.max(activeBoughtGoal.savedMinor, activeBoughtGoal.targetMinor)}
                    size="sm"
                  />
                </span>
              </div>
            </div>

            <div
              className={styles.toggleRow}
              role="switch"
              tabIndex={0}
              aria-checked={boughtLogExpense}
              onClick={() => setBoughtLogExpense((v) => !v)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setBoughtLogExpense((v) => !v);
                }
              }}
            >
              <div className={styles.toggleCopy}>
                <span className={styles.toggleTitle}>Log purchase in Activity</span>
                <span className={styles.toggleSub}>
                  Records this purchase cleanly in your expense history
                </span>
              </div>
              <span
                className={`${styles.togglePill} ${boughtLogExpense ? styles.togglePillOn : ''}`}
              >
                <span className={styles.toggleThumb} />
              </span>
            </div>

            {boughtLogExpense ? (
              <>
                <div className={styles.field}>
                  <label htmlFor="bought-category" className={styles.label}>
                    Expense category
                  </label>
                  <select
                    id="bought-category"
                    className={styles.input}
                    value={boughtCategoryId}
                    onChange={(e) => setBoughtCategoryId(e.target.value)}
                  >
                    {expenseCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.field}>
                  <span className={styles.label}>Payment source</span>
                  <div className={styles.walletPicker} role="radiogroup">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={boughtWalletId === ''}
                      className={`${styles.walletOption} ${
                        boughtWalletId === '' ? styles.walletOptionActive : ''
                      }`}
                      onClick={() => setBoughtWalletId('')}
                    >
                      <span className={styles.walletOptionName}>Paid from this pot</span>
                      <span className={styles.walletOptionHint}>Avoids double-deducting wallet</span>
                    </button>
                    {walletBalances.map(({ wallet, balanceMinor }) => {
                      const active = boughtWalletId === wallet.id;
                      return (
                        <button
                          key={wallet.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={`${styles.walletOption} ${
                            active ? styles.walletOptionActive : ''
                          }`}
                          onClick={() => setBoughtWalletId(wallet.id)}
                        >
                          <span className={styles.walletOptionName}>{wallet.name}</span>
                          <MoneyAmount amountMinor={balanceMinor} size="sm" tone="muted" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : null}
          </form>
        ) : null}
      </BottomSheet>

      {/* NEW / EDIT DREAM POT SHEET (#1 + LOCKED POT TOGGLE) */}
      <BottomSheet
        open={potSheetOpen}
        onClose={() => setPotSheetOpen(false)}
        title={
          editingGoalId
            ? 'Edit dream pot'
            : activeWorkspace === 'business'
              ? 'New reserve pot'
              : 'New dream pot'
        }
        subtitle="Upload a photo of what you want and set a calm savings target"
        footer={
          <div className={styles.sheetFooter}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => setPotSheetOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="pot-editor-form"
              className={styles.primaryBtn}
              disabled={!potName.trim() || parsedTargetMinor <= 0 || Boolean(cropDraft)}
            >
              {editingGoalId ? 'Save changes' : 'Create pot'}
            </button>
          </div>
        }
      >
        <form id="pot-editor-form" className={styles.sheetForm} onSubmit={handleSavePot}>
          {/* Product Photo Uploader */}
          <div className={styles.field}>
            <span className={styles.label}>Photo of what you want (optional)</span>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handlePhotoSelect}
            />
            <div className={styles.photoUploadBox}>
              {cropDraft ? (
                <GoalPhotoCropper
                  sourceDataUrl={cropDraft.dataUrl}
                  naturalWidth={cropDraft.width}
                  naturalHeight={cropDraft.height}
                  onCancel={() => setCropDraft(null)}
                  onConfirm={(cropped) => {
                    setPhotoDataUrl(cropped);
                    setCropDraft(null);
                    webHaptics.light();
                  }}
                />
              ) : photoDataUrl ? (
                <div className={styles.photoPreviewWrap}>
                  <div className={styles.photoPreviewInner}>
                    <img
                      src={photoDataUrl}
                      alt="Dream item preview"
                      className={styles.photoPreviewImg}
                    />
                    <div className={styles.photoPreviewActions}>
                      <button
                        type="button"
                        className={styles.photoGlassPill}
                        onClick={() => photoInputRef.current?.click()}
                      >
                        <ImagePlus size={12} strokeWidth={1.8} aria-hidden="true" />
                        <span>Change</span>
                      </button>
                      <button
                        type="button"
                        className={styles.photoGlassPill}
                        onClick={() => setPhotoDataUrl('')}
                        aria-label="Remove photo"
                      >
                        <X size={12} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className={styles.photoDropBtn}
                  onClick={() => photoInputRef.current?.click()}
                >
                  <ImagePlus size={18} strokeWidth={1.6} aria-hidden="true" />
                  <span>Add item photo (adjust, fit &amp; crop)</span>
                </button>
              )}
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor="goal-name" className={styles.label}>
              What are you saving for?
            </label>
            <input
              id="goal-name"
              type="text"
              className={styles.input}
              value={potName}
              onChange={(e) => setPotName(e.target.value)}
              placeholder={
                activeWorkspace === 'business'
                  ? 'e.g. Tax Reserve, Equipment Fund'
                  : 'e.g. MacBook Air, Japan Trip, New Bike'
              }
              autoFocus
              required
            />
          </div>

          <div className={styles.fieldRow}>
            <div className={styles.field}>
              <label htmlFor="goal-target" className={styles.label}>
                Target ({currencySymbol})
              </label>
              <input
                id="goal-target"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                className={styles.input}
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                placeholder="0.00"
                required
              />
            </div>

            {!editingGoalId ? (
              <div className={styles.field}>
                <label htmlFor="goal-starting" className={styles.label}>
                  Starting saved ({currencySymbol})
                </label>
                <input
                  id="goal-starting"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  className={styles.input}
                  value={startingInput}
                  onChange={(e) => setStartingInput(e.target.value)}
                  placeholder="0.00"
                />
              </div>
            ) : (
              <div className={styles.field}>
                <label htmlFor="goal-date" className={styles.label}>
                  Target date
                </label>
                <input
                  id="goal-date"
                  type="date"
                  className={styles.input}
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </div>
            )}
          </div>

          {!editingGoalId ? (
            <div className={styles.field}>
              <label htmlFor="goal-date" className={styles.label}>
                Target date (enables daily/weekly pace plan)
              </label>
              <input
                id="goal-date"
                type="date"
                className={styles.input}
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
          ) : null}

          <div className={styles.field}>
            <label htmlFor="goal-url" className={styles.label}>
              Store or product link (optional)
            </label>
            <input
              id="goal-url"
              type="url"
              className={styles.input}
              value={productUrl}
              onChange={(e) => setProductUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="goal-note" className={styles.label}>
              Motivation note (optional)
            </label>
            <input
              id="goal-note"
              type="text"
              className={styles.input}
              value={potNote}
              onChange={(e) => setPotNote(e.target.value)}
              placeholder="e.g. Paying in full, zero installment!"
              maxLength={80}
            />
          </div>

          {/* Locked Pot Toggle */}
          <div
            className={styles.toggleRow}
            role="switch"
            tabIndex={0}
            aria-checked={potLocked}
            onClick={() => setPotLocked((v) => !v)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setPotLocked((v) => !v);
              }
            }}
          >
            <div className={styles.toggleCopy}>
              <span className={styles.toggleTitle}>
                <Lock size={13} strokeWidth={1.8} aria-hidden="true" />
                <span>Lock this pot</span>
              </span>
              <span className={styles.toggleSub}>
                Pauses early withdrawals and shows how many days it pushes your goal back
              </span>
            </div>
            <span className={`${styles.togglePill} ${potLocked ? styles.togglePillOn : ''}`}>
              <span className={styles.toggleThumb} />
            </span>
          </div>

          {editingGoalId ? (
            <div className={styles.deleteSection}>
              <span className={styles.toggleSub}>Remove this pot permanently</span>
              <button
                type="button"
                className={styles.dangerBtn}
                onClick={handleDeleteEditingGoal}
              >
                <Trash2 size={13} strokeWidth={1.8} aria-hidden="true" />
                <span>{confirmDelete ? 'Tap again to delete' : 'Delete pot'}</span>
              </button>
            </div>
          ) : null}
        </form>
      </BottomSheet>
    </div>
  );
}
