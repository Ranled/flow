import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Fish,
  ListChecks,
  MessageCircle,
  Plus,
  Sparkles,
} from 'lucide-react';
import { webHaptics } from '../../../adapters/web/webHaptics';
import { resolveAquariumView } from '../../../core/aquarium';
import { SWATCH_VARS } from '../../../core/constants';
import { formatDayGroupLabel, formatTimeShort } from '../../../core/dateUtils';
import { computeGoalProgress } from '../../../core/goals';
import { computeGuardProgress, getTideStatusLabel } from '../../../core/guards';
import {
  computeMonthlyTotals,
  computeSafeToSpendToday,
  computeTotalBalance,
  getActiveBusiness,
  getWorkspaceCategories,
  getWorkspaceGoals,
  getWorkspaceGuards,
  getWorkspaceTransactions,
  getWorkspaceWallets,
} from '../../../core/ledger';
import { BOOP_LINES } from '../../../core/mascotCopy';
import { computeMascotMood, resolveActiveSuit } from '../../../core/mascotEngine';
import type { Category, MascotMood, TideStatus, Wallet } from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { CategoryBadge } from '../../components/CategoryBadge';
import { MoneyAmount } from '../../components/MoneyAmount';
import { WaterCapsule } from '../../components/WaterCapsule';
import { FlowPeekingMascot, type PeekingMood } from '../../mascot/FlowPeekingMascot';
import { FlowPortrait } from '../../mascot/FlowPortrait';
import styles from './HomeRoute.module.css';

function getGuardStatusClass(status: TideStatus): string {
  switch (status) {
    case 'over-brim':
      return styles.statusOver;
    case 'near-brim':
      return styles.statusWarn;
    case 'cozy':
      return styles.statusCozy;
    default:
      return styles.statusCalm;
  }
}

function mapMascotMoodToPeeking(mood: MascotMood): PeekingMood {
  switch (mood) {
    case 'celebrating':
      return 'happy';
    case 'attentive':
      return 'coach';
    case 'analytical':
      return 'focused';
    default:
      return 'peeking';
  }
}

export function HomeRoute() {
  const navigate = useNavigate();
  const snapshot = useFlowStore((s) => s.snapshot);
  const boopMascot = useFlowStore((s) => s.boopMascot);

  const activeWorkspace = snapshot.activeWorkspace;
  const privacyEnabled = snapshot.preferences.privacyEnabled;
  const activeBusiness = useMemo(() => getActiveBusiness(snapshot), [snapshot]);
  const activeBusinessId = activeWorkspace === 'business' ? activeBusiness.id : undefined;

  const now = useMemo(() => new Date(), []);

  const wsWallets = useMemo(
    () => getWorkspaceWallets(snapshot.wallets, activeWorkspace, false, activeBusinessId),
    [snapshot.wallets, activeWorkspace, activeBusinessId],
  );

  const wsCategories = useMemo(
    () => getWorkspaceCategories(snapshot.categories, activeWorkspace, undefined, activeBusinessId),
    [snapshot.categories, activeWorkspace, activeBusinessId],
  );

  const wsTransactions = useMemo(
    () => getWorkspaceTransactions(snapshot.transactions, activeWorkspace, activeBusinessId),
    [snapshot.transactions, activeWorkspace, activeBusinessId],
  );

  const wsGuards = useMemo(
    () => getWorkspaceGuards(snapshot.guards, activeWorkspace, activeBusinessId),
    [snapshot.guards, activeWorkspace, activeBusinessId],
  );

  const wsGoals = useMemo(
    () => getWorkspaceGoals(snapshot.goals, activeWorkspace, activeBusinessId),
    [snapshot.goals, activeWorkspace, activeBusinessId],
  );

  const walletById = useMemo(() => {
    const map = new Map<string, Wallet>();
    for (const wallet of wsWallets) {
      map.set(wallet.id, wallet);
    }
    return map;
  }, [wsWallets]);

  const categoryById = useMemo(() => {
    const map = new Map<string, Category>();
    for (const category of wsCategories) {
      map.set(category.id, category);
    }
    return map;
  }, [wsCategories]);

  const totalBalanceMinor = useMemo(
    () =>
      computeTotalBalance(
        snapshot.wallets,
        snapshot.transactions,
        activeWorkspace,
        activeBusinessId,
      ),
    [snapshot.wallets, snapshot.transactions, activeWorkspace, activeBusinessId],
  );

  const aquariumGlance = useMemo(
    () => resolveAquariumView(totalBalanceMinor, snapshot.aquarium),
    [totalBalanceMinor, snapshot.aquarium],
  );

  const safeToSpendMinor = useMemo(
    () => computeSafeToSpendToday(snapshot, activeWorkspace, now, activeBusinessId),
    [snapshot, activeWorkspace, now, activeBusinessId],
  );

  const monthlyTotals = useMemo(
    () => computeMonthlyTotals(snapshot.transactions, activeWorkspace, now, activeBusinessId),
    [snapshot.transactions, activeWorkspace, now, activeBusinessId],
  );

  const topGuard = useMemo(() => {
    if (wsGuards.length === 0) return null;

    let best: {
      guard: (typeof wsGuards)[number];
      progress: ReturnType<typeof computeGuardProgress>;
      category: Category | undefined;
    } | null = null;

    for (const guard of wsGuards) {
      const progress = computeGuardProgress(guard, wsTransactions, now);
      if (!best || progress.percentage > best.progress.percentage) {
        best = {
          guard,
          progress,
          category: categoryById.get(guard.categoryId),
        };
      }
    }

    return best;
  }, [wsGuards, wsTransactions, now, categoryById]);

  const topGoal = useMemo(() => {
    if (wsGoals.length === 0) return null;

    const scored = wsGoals.map((goal) => ({
      goal,
      progress: computeGoalProgress(goal),
    }));

    const activePots = scored.filter((item) => item.progress.percentage < 100);
    const pool = activePots.length > 0 ? activePots : scored;
    pool.sort((a, b) => b.progress.percentage - a.progress.percentage);
    return pool[0];
  }, [wsGoals]);

  const nearBrim =
    topGuard?.progress.status === 'near-brim' || topGuard?.progress.status === 'over-brim';

  const activeSuitId = useMemo(
    () =>
      resolveActiveSuit(snapshot.mascotPrefs, {
        route: '/',
        workspace: activeWorkspace,
        nearBrim,
      }),
    [snapshot.mascotPrefs, activeWorkspace, nearBrim],
  );

  const moodResult = useMemo(
    () => computeMascotMood(snapshot, activeWorkspace, now, activeBusinessId),
    [snapshot, activeWorkspace, now, activeBusinessId],
  );

  const peekingMood = useMemo(() => mapMascotMoodToPeeking(moodResult.mood), [moodResult.mood]);

  const peekingTips = useMemo(() => {
    if (privacyEnabled) {
      return [moodResult.summaryLine, ...BOOP_LINES.privacy];
    }
    const workspaceLines = BOOP_LINES[activeWorkspace];
    const scopeHint =
      activeWorkspace === 'business'
        ? `${activeBusiness.name} ledger stays completely isolated.`
        : 'Tap Summary above to bundle any logs cleanly.';
    return [moodResult.summaryLine, scopeHint, ...workspaceLines.slice(0, 3)];
  }, [moodResult.summaryLine, privacyEnabled, activeWorkspace, activeBusiness.name]);

  const recentItems = useMemo(() => wsTransactions.slice(0, 7), [wsTransactions]);

  const handleBoop = () => {
    webHaptics.light();
    boopMascot();
  };

  return (
    <div className={styles.page}>
      <div className={styles.layoutGrid}>
        <div className={styles.leftColumn}>
          {/* Luminous Balance Hero over --bg-aura */}
          <section className={styles.heroSection} aria-label="Current balance and quick actions">
            <div className={styles.heroLabelRow}>
              <span className={styles.balanceLabel}>Current balance</span>
              {activeWorkspace === 'business' ? (
                <span className={styles.businessBadge}>
                  <span
                    className={styles.businessDot}
                    style={{
                      backgroundColor: SWATCH_VARS[activeBusiness.swatch] ?? 'var(--business-rail)',
                    }}
                    aria-hidden="true"
                  />
                  <span className={styles.businessName}>{activeBusiness.name}</span>
                </span>
              ) : null}
            </div>

            <div className={styles.heroBalanceWrap}>
              <MoneyAmount
                amountMinor={totalBalanceMinor}
                size="hero"
                className={styles.heroAmount}
              />
            </div>

            {activeWorkspace === 'personal' ? (
              <p className={styles.inlineStatPill}>
                <MoneyAmount
                  amountMinor={safeToSpendMinor}
                  size="sm"
                  mutedCents={false}
                  className={styles.inlineStatValue}
                />
                <span className={styles.inlineStatText}>safe to spend today</span>
              </p>
            ) : (
              <p className={styles.inlineStatPill}>
                <MoneyAmount
                  amountMinor={Math.abs(monthlyTotals.netMinor)}
                  size="sm"
                  signed={
                    monthlyTotals.netMinor > 0
                      ? 'income'
                      : monthlyTotals.netMinor < 0
                        ? 'expense'
                        : undefined
                  }
                  tone={
                    monthlyTotals.netMinor > 0
                      ? 'positive'
                      : monthlyTotals.netMinor < 0
                        ? 'negative'
                        : 'default'
                  }
                  className={styles.inlineStatValue}
                />
                <span className={styles.inlineStatText}>net this month</span>
              </p>
            )}

            {/* 4 Crisp Circular Quick Actions Row (Image 1 Screen 2) */}
            <nav
              className={styles.quickActionsRow}
              aria-label="Quick actions"
              data-tour="quick-actions"
            >
              <Link to="/add" className={styles.quickAction}>
                <span className={`${styles.quickCircle} ${styles.quickCirclePrimary}`}>
                  <Plus size={20} strokeWidth={1.5} aria-hidden="true" />
                </span>
                <span className={styles.quickLabel}>Add</span>
              </Link>

              <Link to="/add?type=transfer" className={styles.quickAction}>
                <span className={styles.quickCircle}>
                  <ArrowUpRight size={20} strokeWidth={1.5} aria-hidden="true" />
                </span>
                <span className={styles.quickLabel}>Transfer</span>
              </Link>

              <Link to="/add?type=income" className={styles.quickAction}>
                <span className={styles.quickCircle}>
                  <ArrowDownLeft size={20} strokeWidth={1.5} aria-hidden="true" />
                </span>
                <span className={styles.quickLabel}>Income</span>
              </Link>

              <Link to="/activity?select=1" className={styles.quickAction}>
                <span className={styles.quickCircle}>
                  <ListChecks size={20} strokeWidth={1.5} aria-hidden="true" />
                </span>
                <span className={styles.quickLabel}>Summary</span>
              </Link>
            </nav>
          </section>

          {/* Desktop-only placement mirror handled smoothly via CSS grid order */}
          <section className={styles.glanceRowDesktop} aria-label="Guards and savings overview">
            <GlanceTiles
              topGuard={topGuard}
              topGoal={topGoal}
              wsGoalsCount={wsGoals.length}
            />
          </section>
        </div>

        {/* Alive Peeking Mascot Perched on Top of Main Card Rim + Payments / Recent Flows Card */}
        <div className={styles.rightColumn}>
          <section className={styles.peekingCardStack} aria-label="Recent flows">
            <div className={styles.peekingTourAnchor} data-tour="peeking-flow">
              <FlowPeekingMascot
                key={`${activeWorkspace}-${activeBusinessId ?? 'personal'}`}
                mood={peekingMood}
                tips={peekingTips}
                size="md"
                align="left"
                overlapPx={0}
                showBubble
                onBoop={handleBoop}
                onBubbleClick={() => navigate('/chat')}
                bubbleActionLabel="Ask Flow"
                className={styles.peekingStage}
              />
            </div>

            <div className={styles.recentCard}>
              <div className={styles.recentHeader}>
                <h2 className={styles.recentTitle}>Recent flows</h2>

                <div className={styles.recentHeaderLinks}>
                  <Link to="/chat" className={styles.askFlowLink}>
                    <MessageCircle size={11} strokeWidth={1.5} aria-hidden="true" />
                    <span>Ask Flow</span>
                  </Link>
                  <Link to="/mascot" className={styles.studioLink}>
                    <Sparkles size={11} strokeWidth={1.5} aria-hidden="true" />
                    <span>3D Studio</span>
                  </Link>
                  <Link to="/activity" className={styles.seeAllLink}>
                    <span>See all</span>
                    <ChevronRight size={13} strokeWidth={1.5} aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {recentItems.length > 0 ? (
                <ul className={styles.flowList}>
                  {recentItems.map((tx, index) => {
                    const category = categoryById.get(tx.categoryId);
                    const fromWallet = walletById.get(tx.walletId);
                    const toWallet = tx.toWalletId ? walletById.get(tx.toWalletId) : undefined;

                    const merchantLabel =
                      tx.merchant.trim() ||
                      category?.name ||
                      (tx.type === 'transfer' ? 'Transfer' : 'Ledger entry');

                    const dayLabel = formatDayGroupLabel(tx.timestamp, now);
                    const timeLabel = formatTimeShort(tx.timestamp);
                    const subtitleLabel =
                      tx.type === 'transfer' && fromWallet && toWallet
                        ? `${fromWallet.name} to ${toWallet.name}`
                        : `${category?.name ?? 'General'} · ${dayLabel}`;

                    return (
                      <li
                        key={tx.id}
                        className={[
                          styles.flowListItem,
                          index >= 5 ? styles.fullOnlyRow : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <Link to={`/activity/${tx.id}`} className={styles.flowRow}>
                          <CategoryBadge
                            icon={category?.icon ?? 'tag'}
                            swatch={category?.swatch ?? 'stone'}
                            size="md"
                            className={styles.roundBadge}
                          />

                          <div className={styles.flowMain}>
                            <span className={styles.flowMerchant}>{merchantLabel}</span>
                            <span className={styles.flowSubtitle}>{subtitleLabel}</span>
                          </div>

                          <div className={styles.flowRight}>
                            <MoneyAmount
                              amountMinor={tx.amountMinor}
                              signed={tx.type}
                              size="sm"
                              className={styles.flowAmount}
                            />
                            <span className={styles.flowTime}>{timeLabel}</span>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className={styles.emptyFlows}>
                  <FlowPortrait suitId={activeSuitId} size="sm" shape="circle" bordered={false} />
                  <div className={styles.emptyFlowsText}>
                    <p className={styles.emptyFlowsTitle}>No flows logged yet</p>
                    <p className={styles.emptyFlowsSub}>
                      Log your first entry to bring this ledger to life.
                    </p>
                  </div>
                  <Link to="/add" className={styles.emptyCta}>
                    <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
                    <span>Log first flow</span>
                  </Link>
                </div>
              )}
            </div>
          </section>

          {/* 2-Up Compact Glance Tiles (Phone-first bottom placement) */}
          <section className={styles.glanceRowPhone} aria-label="Guards and savings">
            <GlanceTiles
              topGuard={topGuard}
              topGoal={topGoal}
              wsGoalsCount={wsGoals.length}
            />
          </section>

          {/* Compact Live Aquarium Pet Banner */}
          <Link to="/aquarium" className={styles.aquariumBanner} aria-label="Open Flow Aquarium">
            <span className={styles.aquariumBannerLeft}>
              <span className={styles.aquariumBannerIcon} aria-hidden="true">
                <Fish size={16} strokeWidth={1.6} />
              </span>
              <span className={styles.aquariumBannerCopy}>
                <span className={styles.aquariumBannerTitle}>Flow Aquarium</span>
                <span className={styles.aquariumBannerSub}>
                  {aquariumGlance.alive
                    ? `${aquariumGlance.tier.label} · ${aquariumGlance.fish.length} swimming · tap to feed`
                    : 'Tank at zero balance · revive your fish'}
                </span>
              </span>
            </span>
            <ChevronRight size={15} strokeWidth={1.5} className={styles.glanceArrow} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

interface GlanceTilesProps {
  topGuard: {
    guard: { limitMinor: number };
    progress: ReturnType<typeof computeGuardProgress>;
    category: Category | undefined;
  } | null;
  topGoal: {
    goal: { name: string; savedMinor: number; targetMinor: number };
    progress: ReturnType<typeof computeGoalProgress>;
  } | null;
  wsGoalsCount: number;
}

function GlanceTiles({ topGuard, topGoal, wsGoalsCount }: GlanceTilesProps) {
  return (
    <div className={styles.glanceGrid}>
      <Link to="/budgets" className={styles.glanceTile}>
        <div className={styles.glanceTop}>
          <span className={styles.glanceLabel}>Flow guards</span>
          <ChevronRight size={14} strokeWidth={1.5} className={styles.glanceArrow} aria-hidden="true" />
        </div>

        {topGuard ? (
          <div className={styles.glanceContent}>
            <div className={styles.glanceMetricRow}>
              <span className={styles.glancePct}>{topGuard.progress.percentage}%</span>
              <span className={`${styles.glanceStatus} ${getGuardStatusClass(topGuard.progress.status)}`}>
                {getTideStatusLabel(topGuard.progress.status)}
              </span>
            </div>

            <WaterCapsule
              percentage={topGuard.progress.percentage}
              status={topGuard.progress.status}
              height={6}
              label={`${topGuard.category?.name ?? 'Spending'} guard`}
            />

            <span className={styles.glanceItemName}>
              {topGuard.category?.name ?? 'Monthly cap'}
            </span>
          </div>
        ) : (
          <div className={styles.glanceEmpty}>
            <span className={styles.glanceEmptyTitle}>No guards</span>
            <span className={styles.glanceEmptySub}>Set a calm cap</span>
          </div>
        )}
      </Link>

      <Link to="/goals" className={`${styles.glanceTile} ${styles.glanceTileGoal}`}>
        <div className={styles.glanceTop}>
          <span className={styles.glanceLabel}>Savings pots</span>
          <ChevronRight size={14} strokeWidth={1.5} className={styles.glanceArrow} aria-hidden="true" />
        </div>

        {topGoal ? (
          <div className={styles.glanceContent}>
            <div className={styles.glanceMetricRow}>
              <span className={styles.glancePct}>{topGoal.progress.percentage}%</span>
              <span className={styles.glanceSubCount}>
                {topGoal.progress.percentage >= 100
                  ? 'Funded'
                  : wsGoalsCount === 1
                    ? '1 pot'
                    : `${wsGoalsCount} pots`}
              </span>
            </div>

            <div
              className={styles.potBarTrack}
              role="progressbar"
              aria-valuenow={topGoal.progress.percentage}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${topGoal.goal.name} savings progress`}
            >
              <div
                className={styles.potBarFill}
                style={{ transform: `scaleX(${Math.min(1, topGoal.progress.percentage / 100)})` }}
              />
            </div>

            <span className={styles.glanceItemName}>{topGoal.goal.name}</span>
          </div>
        ) : (
          <div className={styles.glanceEmpty}>
            <span className={styles.glanceEmptyTitle}>No pots yet</span>
            <span className={styles.glanceEmptySub}>Start a target</span>
          </div>
        )}
      </Link>
    </div>
  );
}
