import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Check, Clock, Copy, Download, Eye, EyeOff } from 'lucide-react';
import { webShare } from '../../../adapters/web/webShare';
import { DEFAULT_SUIT_ID, SUIT_CATALOG, SUIT_LIST, SWATCH_VARS } from '../../../core/constants';
import { formatShortDate, formatTimeShort, toLocalDateKey } from '../../../core/dateUtils';
import { computeGoalProgress, computeGoalSavingDuration } from '../../../core/goals';
import { computeInsights } from '../../../core/insights';
import {
  getActiveBusiness,
  getScopeLabel,
  getWorkspaceCategories,
  getWorkspaceGoals,
  getWorkspaceTransactions,
  getWorkspaceWallets,
} from '../../../core/ledger';
import { getGoalNote } from '../../../core/mascotCopy';
import { formatMoney } from '../../../core/moneyFormat';
import { buildCustomSummary } from '../../../core/summaryBuilder';
import type { SuitId } from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { CategoryBadge } from '../../components/CategoryBadge';
import { MoneyAmount } from '../../components/MoneyAmount';
import { WaterCapsule } from '../../components/WaterCapsule';
import { FlowPortrait } from '../../mascot/FlowPortrait';
import styles from './ShareStudioRoute.module.css';

type ShareTemplate = 'weekly' | 'selection' | 'goal' | 'receipt';
type AspectRatio = '4:5' | '1:1' | '9:16';

const TEMPLATE_OPTIONS: Array<{ id: ShareTemplate; label: string; desc: string }> = [
  { id: 'weekly', label: 'Weekly rhythm', desc: '7-day pace & calm days' },
  { id: 'selection', label: 'Custom summary', desc: 'Selected ledger recap' },
  { id: 'goal', label: 'Savings goal', desc: 'Pot milestone progress' },
  { id: 'receipt', label: 'Single receipt', desc: 'Clean entry slip' },
];

const RATIO_OPTIONS: Array<{ id: AspectRatio; label: string; sub: string; slug: string }> = [
  { id: '4:5', label: '4:5', sub: 'Post', slug: '4x5' },
  { id: '1:1', label: '1:1', sub: 'Square', slug: '1x1' },
  { id: '9:16', label: '9:16', sub: 'Story', slug: '9x16' },
];

function parseTemplate(raw: string | null): ShareTemplate {
  if (raw === 'weekly' || raw === 'selection' || raw === 'goal' || raw === 'receipt') {
    return raw;
  }
  return 'weekly';
}

function defaultSuitForTemplate(template: ShareTemplate, fallbackSuit: SuitId): SuitId {
  switch (template) {
    case 'weekly':
      return '3d-focused';
    case 'selection':
      return '3d-coach';
    case 'goal':
      return '3d-happy';
    case 'receipt':
      return fallbackSuit || DEFAULT_SUIT_ID;
  }
}

export function ShareStudioRoute() {
  const [searchParams, setSearchParams] = useSearchParams();

  const snapshot = useFlowStore((s) => s.snapshot);
  const storeSelectedIds = useFlowStore((s) => s.selectedIds);
  const showToast = useFlowStore((s) => s.showToast);

  const activeWorkspace = snapshot.activeWorkspace;
  const activeBusinessId = snapshot.activeBusinessId;
  const activeBusiness = getActiveBusiness(snapshot);
  const scopeLabel = getScopeLabel(snapshot);
  const cardScopeLabel =
    activeWorkspace === 'business' ? activeBusiness.name : 'Personal';

  const currency = snapshot.preferences.currency;
  const privacyStyle = snapshot.preferences.privacyStyle;
  const defaultSuitId = snapshot.mascotPrefs.defaultSuitId ?? DEFAULT_SUIT_ID;

  const initialTemplate = parseTemplate(searchParams.get('template'));

  const [template, setTemplate] = useState<ShareTemplate>(initialTemplate);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('4:5');
  const [privacyBlur, setPrivacyBlur] = useState(true);
  const [showSavingDuration, setShowSavingDuration] = useState(true);
  const [selectedSuit, setSelectedSuit] = useState<SuitId>(() =>
    defaultSuitForTemplate(initialTemplate, defaultSuitId),
  );
  const [manualSuit, setManualSuit] = useState(false);
  const [selectedGoalId, setSelectedGoalId] = useState<string>(
    () => searchParams.get('goal') ?? '',
  );
  const [selectedFlowId, setSelectedFlowId] = useState<string>(
    () => searchParams.get('flow') ?? '',
  );
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const paramTemplate = searchParams.get('template');
    if (paramTemplate) {
      const parsed = parseTemplate(paramTemplate);
      setTemplate(parsed);
      if (!manualSuit) {
        setSelectedSuit(defaultSuitForTemplate(parsed, defaultSuitId));
      }
    }
    const paramGoal = searchParams.get('goal');
    if (paramGoal) setSelectedGoalId(paramGoal);
    const paramFlow = searchParams.get('flow');
    if (paramFlow) setSelectedFlowId(paramFlow);
  }, [searchParams, manualSuit, defaultSuitId]);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const workspaceTransactions = useMemo(
    () => getWorkspaceTransactions(snapshot.transactions, activeWorkspace, activeBusinessId),
    [snapshot.transactions, activeWorkspace, activeBusinessId],
  );

  const workspaceGoals = useMemo(
    () => getWorkspaceGoals(snapshot.goals, activeWorkspace, activeBusinessId),
    [snapshot.goals, activeWorkspace, activeBusinessId],
  );

  const categoryMap = useMemo(() => {
    const cats = getWorkspaceCategories(
      snapshot.categories,
      activeWorkspace,
      undefined,
      activeBusinessId,
    );
    return new Map(cats.map((c) => [c.id, c]));
  }, [snapshot.categories, activeWorkspace, activeBusinessId]);

  const walletMap = useMemo(() => {
    const wallets = getWorkspaceWallets(
      snapshot.wallets,
      activeWorkspace,
      true,
      activeBusinessId,
    );
    return new Map(wallets.map((w) => [w.id, w]));
  }, [snapshot.wallets, activeWorkspace, activeBusinessId]);

  const insights = useMemo(
    () => computeInsights(snapshot, activeWorkspace, 7, undefined, activeBusinessId),
    [snapshot, activeWorkspace, activeBusinessId],
  );

  const selectionIds = useMemo(() => {
    const wsIdSet = new Set(workspaceTransactions.map((tx) => tx.id));
    const urlIdsRaw = searchParams.get('ids');
    if (urlIdsRaw) {
      const parsed = urlIdsRaw
        .split(',')
        .map((id) => id.trim())
        .filter((id) => wsIdSet.has(id));
      if (parsed.length > 0) return parsed;
    }
    const storeValid = storeSelectedIds.filter((id) => wsIdSet.has(id));
    if (storeValid.length > 0) return storeValid;
    return workspaceTransactions.slice(0, 4).map((tx) => tx.id);
  }, [searchParams, storeSelectedIds, workspaceTransactions]);

  const selectionSummary = useMemo(
    () => buildCustomSummary(snapshot, selectionIds, undefined, activeBusinessId),
    [snapshot, selectionIds, activeBusinessId],
  );

  const activeGoal = useMemo(() => {
    if (workspaceGoals.length === 0) return null;
    return workspaceGoals.find((g) => g.id === selectedGoalId) ?? workspaceGoals[0];
  }, [workspaceGoals, selectedGoalId]);

  const activeGoalProgress = useMemo(
    () => (activeGoal ? computeGoalProgress(activeGoal) : null),
    [activeGoal],
  );

  const activeReceipt = useMemo(() => {
    if (workspaceTransactions.length === 0) return null;
    return workspaceTransactions.find((tx) => tx.id === selectedFlowId) ?? workspaceTransactions[0];
  }, [workspaceTransactions, selectedFlowId]);

  const maxDailyExpense = useMemo(() => {
    return insights.dailySeries.reduce((max, pt) => Math.max(max, pt.expenseMinor), 0);
  }, [insights.dailySeries]);

  const handleSelectTemplate = (next: ShareTemplate) => {
    setTemplate(next);
    if (!manualSuit) {
      setSelectedSuit(defaultSuitForTemplate(next, defaultSuitId));
    }
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('template', next);
    setSearchParams(nextParams, { replace: true });
  };

  const handleSelectSuit = (suitId: SuitId) => {
    setManualSuit(true);
    setSelectedSuit(suitId);
  };

  const activeSuitMeta = SUIT_CATALOG[selectedSuit] ?? SUIT_CATALOG[DEFAULT_SUIT_ID];

  const captionText = useMemo(() => {
    const scopePrefix = activeWorkspace === 'business' ? `${activeBusiness.name} · ` : '';

    if (template === 'weekly') {
      if (privacyBlur) {
        return `${scopePrefix}Weekly rhythm · ${insights.calmDays} calm days over the last 7 days. ${insights.headline} Tracked with FLOW.`;
      }
      return `${scopePrefix}Weekly rhythm · ${formatMoney(insights.totalExpenseMinor, currency)} across 7 days with ${insights.calmDays} calm days. ${insights.headline} Tracked with FLOW.`;
    }

    if (template === 'selection') {
      if (selectionSummary.count === 0) {
        return 'Custom ledger summary built with FLOW.';
      }
      const story = privacyBlur ? selectionSummary.privacyNarrative : selectionSummary.narrative;
      return `${scopePrefix}${selectionSummary.title} (${selectionSummary.dateSpanLabel}) · ${story} Tracked with FLOW.`;
    }

    if (template === 'goal') {
      if (!activeGoal || !activeGoalProgress) {
        return 'Savings pot milestone tracked with FLOW.';
      }
      const note = getGoalNote(activeGoalProgress.milestone, activeGoal.name);
      if (privacyBlur) {
        return `${scopePrefix}${activeGoal.name} · ${activeGoalProgress.percentage}% funded. ${note} Tracked with FLOW.`;
      }
      return `${scopePrefix}${activeGoal.name} · ${activeGoalProgress.percentage}% funded (${formatMoney(
        activeGoal.savedMinor,
        currency,
      )} of ${formatMoney(activeGoal.targetMinor, currency)}). ${note} Tracked with FLOW.`;
    }

    if (!activeReceipt) {
      return 'Ledger receipt recorded with FLOW.';
    }
    const catName = categoryMap.get(activeReceipt.categoryId)?.name ?? 'Uncategorized';
    const walletName = walletMap.get(activeReceipt.walletId)?.name ?? 'Wallet';
    const label = activeReceipt.merchant || activeReceipt.note || catName;
    if (privacyBlur) {
      return `${scopePrefix}${label} · ${catName} via ${walletName} on ${formatShortDate(
        activeReceipt.timestamp,
      )} (${activeReceipt.serialCode}). Tracked with FLOW.`;
    }
    return `${scopePrefix}${label} · ${formatMoney(activeReceipt.amountMinor, currency, {
      signed: activeReceipt.type,
    })} under ${catName} on ${formatShortDate(activeReceipt.timestamp)}. Tracked with FLOW.`;
  }, [
    activeWorkspace,
    activeBusiness.name,
    template,
    privacyBlur,
    insights,
    currency,
    selectionSummary,
    activeGoal,
    activeGoalProgress,
    activeReceipt,
    categoryMap,
    walletMap,
  ]);

  const handleDownloadPng = async () => {
    if (!cardRef.current || exporting) return;
    setExporting(true);
    try {
      const ratioSlug = RATIO_OPTIONS.find((r) => r.id === aspectRatio)?.slug ?? '4x5';
      const dateStamp = toLocalDateKey(new Date());
      const filename = `flow-${template}-${ratioSlug}-${dateStamp}.png`;
      const saved = await webShare.exportNodeToPng(cardRef.current, filename);
      if (saved) {
        showToast('Share card PNG saved');
      }
    } catch {
      showToast('Could not export share card');
    } finally {
      setExporting(false);
    }
  };

  const handleCopyCaption = async () => {
    const ok = await webShare.copyText(captionText);
    if (ok) {
      setCopied(true);
      showToast('Caption copied');
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } else {
      showToast('Could not copy caption');
    }
  };

  const ratioClass =
    aspectRatio === '1:1'
      ? styles.ratio11
      : aspectRatio === '9:16'
        ? styles.ratio916
        : styles.ratio45;

  const templateMetaLabel =
    template === 'weekly'
      ? 'Last 7 days'
      : template === 'selection'
        ? selectionSummary.dateSpanLabel
        : template === 'goal'
          ? 'Savings pot'
          : activeReceipt?.serialCode ?? 'Receipt';

  const selectionHeadlineMinor =
    selectionSummary.totalExpenseMinor > 0
      ? selectionSummary.totalExpenseMinor
      : selectionSummary.totalIncomeMinor > 0
        ? selectionSummary.totalIncomeMinor
        : selectionSummary.totalTransferMinor;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerCopy}>
          <h1 className={styles.title}>Share studio</h1>
          <p className={styles.subtitle}>
            Privacy-first ledger cards ready to download as PNG
          </p>
        </div>
        <span className={styles.scopeMeta}>{scopeLabel}</span>
      </header>

      <div className={styles.studioGrid}>
        <section className={styles.stagePanel} aria-label="Live share card preview">
          <div className={styles.cardFrame}>
            <article
              ref={cardRef}
              className={[styles.exportCard, ratioClass].join(' ')}
              aria-label="Exportable share card"
            >
              {activeWorkspace === 'business' ? (
                <div className={styles.businessRail} aria-hidden="true" />
              ) : null}

              <div className={styles.cardTop}>
                <div className={styles.cardBrand}>
                  <span className={styles.cardWordmark}>FLOW</span>
                  <span className={styles.cardDot} aria-hidden="true">
                    ·
                  </span>
                  <span className={styles.cardScope}>{cardScopeLabel}</span>
                </div>
                <span className={styles.cardTemplateTag}>{templateMetaLabel}</span>
              </div>

              <div className={styles.cardBody}>
                {template === 'weekly' ? (
                  <>
                    <div className={styles.cardHero}>
                      <span className={styles.cardHeroLabel}>
                        {privacyBlur ? 'Calm days this week' : 'Last 7 days outflow'}
                      </span>
                      {privacyBlur ? (
                        <div className={styles.cardHeroValue}>
                          {insights.calmDays} of 7 days
                        </div>
                      ) : (
                        <MoneyAmount
                          amountMinor={insights.totalExpenseMinor}
                          size="lg"
                          privacyEnabled={false}
                        />
                      )}
                      <p className={styles.cardHeroSub}>{insights.headline}</p>
                    </div>

                    <div className={styles.weekChart} aria-hidden="true">
                      {insights.dailySeries.map((day, idx) => {
                        const pct =
                          maxDailyExpense > 0
                            ? Math.round((day.expenseMinor / maxDailyExpense) * 100)
                            : 0;
                        const isPeak = maxDailyExpense > 0 && day.expenseMinor === maxDailyExpense;
                        const isCalm = day.expenseMinor === 0;
                        return (
                          <div key={`${day.label}-${idx}`} className={styles.weekCol}>
                            <div className={styles.weekBarTrack}>
                              <div
                                className={[
                                  styles.weekBar,
                                  isPeak ? styles.weekBarPeak : '',
                                  isCalm ? styles.weekBarCalm : '',
                                ]
                                  .filter(Boolean)
                                  .join(' ')}
                                style={isCalm ? undefined : { height: `${Math.max(12, pct)}%` }}
                              />
                            </div>
                            <span className={styles.weekDayLabel}>{day.label}</span>
                          </div>
                        );
                      })}
                    </div>

                    {insights.byCategory.length > 0 ? (
                      <div className={styles.shareBars}>
                        {insights.byCategory.slice(0, 3).map((row) => {
                          const swatchColor = SWATCH_VARS[row.swatch] ?? SWATCH_VARS.stone;
                          return (
                            <div key={row.categoryId} className={styles.shareBarItem}>
                              <div className={styles.shareBarHead}>
                                <span className={styles.shareBarNameWrap}>
                                  <span
                                    className={styles.swatchDot}
                                    style={{ backgroundColor: swatchColor }}
                                    aria-hidden="true"
                                  />
                                  <span className={styles.shareBarName}>{row.name}</span>
                                </span>
                                <MoneyAmount
                                  amountMinor={row.totalMinor}
                                  size="sm"
                                  privacyEnabled={privacyBlur}
                                  privacyStyle={privacyStyle}
                                />
                                <span className={styles.shareBarPct}>{row.percentage}%</span>
                              </div>
                              <div className={styles.shareTrack} aria-hidden="true">
                                <div
                                  className={styles.shareFill}
                                  style={{
                                    width: `${Math.max(0, Math.min(100, row.percentage))}%`,
                                    backgroundColor: swatchColor,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </>
                ) : null}

                {template === 'selection' ? (
                  selectionSummary.count === 0 ? (
                    <div className={styles.cardEmpty}>
                      <span className={styles.cardEmptyTitle}>No entries in {scopeLabel}</span>
                      <p className={styles.cardEmptyHint}>
                        Log entries or switch ledger to preview a selection summary card.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className={styles.cardHero}>
                        <span className={styles.cardHeroLabel}>{selectionSummary.title}</span>
                        <MoneyAmount
                          amountMinor={selectionHeadlineMinor}
                          size="lg"
                          privacyEnabled={privacyBlur}
                          privacyStyle={privacyStyle}
                        />
                        <p className={styles.cardHeroSub}>
                          {privacyBlur
                            ? selectionSummary.privacyNarrative
                            : selectionSummary.narrative}
                        </p>
                      </div>

                      <div className={styles.shareBars}>
                        {selectionSummary.byCategory.slice(0, 4).map((row) => {
                          const swatchColor = SWATCH_VARS[row.swatch] ?? SWATCH_VARS.stone;
                          return (
                            <div key={row.categoryId} className={styles.shareBarItem}>
                              <div className={styles.shareBarHead}>
                                <span className={styles.shareBarNameWrap}>
                                  <span
                                    className={styles.swatchDot}
                                    style={{ backgroundColor: swatchColor }}
                                    aria-hidden="true"
                                  />
                                  <span className={styles.shareBarName}>{row.name}</span>
                                </span>
                                <MoneyAmount
                                  amountMinor={row.totalMinor}
                                  size="sm"
                                  privacyEnabled={privacyBlur}
                                  privacyStyle={privacyStyle}
                                />
                                <span className={styles.shareBarPct}>{row.percentage}%</span>
                              </div>
                              <div className={styles.shareTrack} aria-hidden="true">
                                <div
                                  className={styles.shareFill}
                                  style={{
                                    width: `${Math.max(0, Math.min(100, row.percentage))}%`,
                                    backgroundColor: swatchColor,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )
                ) : null}

                {template === 'goal' ? (
                  !activeGoal || !activeGoalProgress ? (
                    <div className={styles.cardEmpty}>
                      <span className={styles.cardEmptyTitle}>No savings pots yet</span>
                      <p className={styles.cardEmptyHint}>
                        Create a savings pot in {scopeLabel} to generate milestone cards.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className={styles.goalHeaderRow}>
                        {activeGoal.imageDataUrl ? (
                          <div className={styles.goalSharePhotoRing}>
                            <img
                              src={activeGoal.imageDataUrl}
                              alt={activeGoal.name}
                              className={styles.goalSharePhotoImg}
                            />
                          </div>
                        ) : (
                          <CategoryBadge
                            icon={activeGoal.icon}
                            swatch={activeGoal.swatch}
                            size="md"
                          />
                        )}
                        <div className={styles.goalTitleGroup}>
                          <span className={styles.goalName}>{activeGoal.name}</span>
                          <span className={styles.goalMilestone}>
                            {activeGoal.boughtAt
                              ? '100% Saved · Bought Cash'
                              : activeGoalProgress.milestone === 100
                                ? 'Target reached'
                                : `${activeGoalProgress.percentage}% funded`}
                          </span>
                          {showSavingDuration ? (
                            <span className={styles.goalDurationPill}>
                              <Clock size={11} strokeWidth={1.8} aria-hidden="true" />
                              <span>{computeGoalSavingDuration(activeGoal).phrase}</span>
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className={styles.cardHero}>
                        <div className={styles.cardHeroValue}>
                          {activeGoalProgress.percentage}%
                        </div>
                        <p className={styles.cardHeroSub}>
                          {getGoalNote(activeGoalProgress.milestone, activeGoal.name)}
                        </p>
                      </div>

                      <WaterCapsule
                        percentage={activeGoalProgress.percentage}
                        accentColor={SWATCH_VARS[activeGoal.swatch] ?? SWATCH_VARS.sage}
                        height={10}
                        label={`${activeGoal.name} progress`}
                      />

                      <div className={styles.goalFigures}>
                        <div className={styles.goalFigureCol}>
                          <span className={styles.goalFigureLabel}>Saved</span>
                          <MoneyAmount
                            amountMinor={activeGoal.savedMinor}
                            size="sm"
                            privacyEnabled={privacyBlur}
                            privacyStyle={privacyStyle}
                          />
                        </div>
                        <div className={[styles.goalFigureCol, styles.goalFigureColRight].join(' ')}>
                          <span className={styles.goalFigureLabel}>Target</span>
                          <MoneyAmount
                            amountMinor={activeGoal.targetMinor}
                            size="sm"
                            tone="muted"
                            privacyEnabled={privacyBlur}
                            privacyStyle={privacyStyle}
                          />
                        </div>
                      </div>
                    </>
                  )
                ) : null}

                {template === 'receipt' ? (
                  !activeReceipt ? (
                    <div className={styles.cardEmpty}>
                      <span className={styles.cardEmptyTitle}>No receipts logged yet</span>
                      <p className={styles.cardEmptyHint}>
                        Log an entry first to compose a receipt slip.
                      </p>
                    </div>
                  ) : (
                    (() => {
                      const cat = categoryMap.get(activeReceipt.categoryId);
                      const wallet = walletMap.get(activeReceipt.walletId);
                      const titleLabel =
                        activeReceipt.merchant || activeReceipt.note || cat?.name || 'Ledger entry';
                      return (
                        <div className={styles.receiptSlip}>
                          <div className={styles.receiptHead}>
                            <CategoryBadge
                              icon={cat?.icon ?? 'tag'}
                              swatch={cat?.swatch ?? 'stone'}
                              size="md"
                            />
                            <div className={styles.goalTitleGroup}>
                              <span className={styles.receiptMerchant}>{titleLabel}</span>
                              <span className={styles.receiptCategory}>
                                {cat?.name ?? 'Uncategorized'}
                              </span>
                            </div>
                          </div>

                          <div className={styles.cardHero}>
                            <span className={styles.cardHeroLabel}>Recorded amount</span>
                            <MoneyAmount
                              amountMinor={activeReceipt.amountMinor}
                              signed={activeReceipt.type}
                              size="lg"
                              privacyEnabled={privacyBlur}
                              privacyStyle={privacyStyle}
                            />
                          </div>

                          <div className={styles.receiptDivider} aria-hidden="true" />

                          <div className={styles.receiptMetaGrid}>
                            <div className={styles.receiptMetaRow}>
                              <span className={styles.receiptMetaKey}>Date</span>
                              <span className={styles.receiptMetaMono}>
                                {formatShortDate(activeReceipt.timestamp)} ·{' '}
                                {formatTimeShort(activeReceipt.timestamp)}
                              </span>
                            </div>
                            <div className={styles.receiptMetaRow}>
                              <span className={styles.receiptMetaKey}>Wallet</span>
                              <span className={styles.receiptMetaVal}>
                                {wallet?.name ?? 'Wallet'}
                              </span>
                            </div>
                            {activeReceipt.note && activeReceipt.merchant ? (
                              <div className={styles.receiptMetaRow}>
                                <span className={styles.receiptMetaKey}>Note</span>
                                <span className={styles.receiptMetaVal}>{activeReceipt.note}</span>
                              </div>
                            ) : null}
                            <div className={styles.receiptMetaRow}>
                              <span className={styles.receiptMetaKey}>Serial</span>
                              <span className={styles.receiptMetaMono}>
                                {activeReceipt.serialCode}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })()
                  )
                ) : null}
              </div>

              <footer className={styles.cardFooter}>
                <div className={styles.cardFooterLeft}>
                  <FlowPortrait
                    suitId={selectedSuit}
                    size="sm"
                    shape="rounded"
                    bordered={false}
                  />
                  <div className={styles.cardFooterCopy}>
                    <span className={styles.cardFooterSuit}>Flow · {activeSuitMeta.shortName}</span>
                    <span className={styles.cardFooterStamp}>
                      {privacyBlur ? 'Amounts masked' : scopeLabel}
                    </span>
                  </div>
                </div>
              </footer>
            </article>
          </div>

          <span className={styles.stageCaption}>
            {aspectRatio} PNG preview · 2x retina export
          </span>
        </section>

        <aside className={styles.controlsPanel} aria-label="Share card controls">
          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>Template</span>
            <div className={styles.templateGrid} role="radiogroup" aria-label="Card template">
              {TEMPLATE_OPTIONS.map((opt) => {
                const active = template === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={[styles.optionCard, active ? styles.optionCardActive : '']
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => handleSelectTemplate(opt.id)}
                  >
                    <span className={styles.optionTitle}>{opt.label}</span>
                    <span className={styles.optionDesc}>{opt.desc}</span>
                  </button>
                );
              })}
            </div>

            {template === 'selection' ? (
              <Link to="/summary" className={styles.inlineLink}>
                <span>Edit picked logs in Custom summary</span>
                <ArrowUpRight size={14} strokeWidth={1.5} aria-hidden="true" />
              </Link>
            ) : null}

            {template === 'goal' && workspaceGoals.length > 0 ? (
              <select
                className={styles.selectInput}
                value={activeGoal?.id ?? ''}
                onChange={(event) => setSelectedGoalId(event.target.value)}
                aria-label="Choose savings pot"
              >
                {workspaceGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            ) : null}

            {template === 'receipt' && workspaceTransactions.length > 0 ? (
              <select
                className={styles.selectInput}
                value={activeReceipt?.id ?? ''}
                onChange={(event) => setSelectedFlowId(event.target.value)}
                aria-label="Choose receipt entry"
              >
                {workspaceTransactions.slice(0, 15).map((tx) => {
                  const catName = categoryMap.get(tx.categoryId)?.name ?? 'Entry';
                  const name = tx.merchant || tx.note || catName;
                  return (
                    <option key={tx.id} value={tx.id}>
                      {name} · {formatShortDate(tx.timestamp)}
                    </option>
                  );
                })}
              </select>
            ) : null}
          </div>

          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>Aspect ratio</span>
            <div className={styles.ratioGrid} role="radiogroup" aria-label="Aspect ratio">
              {RATIO_OPTIONS.map((opt) => {
                const active = aspectRatio === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={[styles.ratioBtn, active ? styles.ratioBtnActive : '']
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => setAspectRatio(opt.id)}
                  >
                    <span className={styles.ratioValue}>{opt.label}</span>
                    <span className={styles.ratioSub}>{opt.sub}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>Privacy</span>
            <button
              type="button"
              className={styles.switchRow}
              role="switch"
              aria-checked={privacyBlur}
              onClick={() => setPrivacyBlur((prev) => !prev)}
            >
              <span className={styles.switchCopy}>
                <span className={styles.switchIcon} aria-hidden="true">
                  {privacyBlur ? (
                    <EyeOff size={15} strokeWidth={1.5} />
                  ) : (
                    <Eye size={15} strokeWidth={1.5} />
                  )}
                </span>
                <span className={styles.switchText}>
                  <span className={styles.optionTitle}>Privacy blur</span>
                  <span className={styles.optionDesc}>
                    {privacyBlur ? 'Masked for safe sharing' : 'Exact amounts visible'}
                  </span>
                </span>
              </span>
              <span
                className={[styles.switchTrack, privacyBlur ? styles.switchTrackOn : '']
                  .filter(Boolean)
                  .join(' ')}
                aria-hidden="true"
              >
                <span className={styles.switchThumb} />
              </span>
            </button>

            {template === 'goal' ? (
              <button
                type="button"
                className={styles.switchRow}
                role="switch"
                aria-checked={showSavingDuration}
                onClick={() => setShowSavingDuration((prev) => !prev)}
              >
                <span className={styles.switchCopy}>
                  <span className={styles.switchIcon} aria-hidden="true">
                    <Clock size={15} strokeWidth={1.5} />
                  </span>
                  <span className={styles.switchText}>
                    <span className={styles.optionTitle}>Show saving duration</span>
                    <span className={styles.optionDesc}>
                      {showSavingDuration
                        ? 'Shows how long you saved for this goal'
                        : 'Saving duration hidden on card'}
                    </span>
                  </span>
                </span>
                <span
                  className={[
                    styles.switchTrack,
                    showSavingDuration ? styles.switchTrackOn : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-hidden="true"
                >
                  <span className={styles.switchThumb} />
                </span>
              </button>
            ) : null}
          </div>

          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>Companion mascot</span>
            <div className={styles.suitGrid} role="radiogroup" aria-label="Companion mascot">
              {SUIT_LIST.map((suit) => {
                const active = selectedSuit === suit.id;
                return (
                  <button
                    key={suit.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={[styles.suitBtn, active ? styles.suitBtnActive : '']
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => handleSelectSuit(suit.id)}
                  >
                    <FlowPortrait
                      suitId={suit.id}
                      size="xs"
                      shape="circle"
                      bordered={false}
                    />
                    <span className={styles.suitBtnLabel}>{suit.shortName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.actionsStack}>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={handleDownloadPng}
              disabled={exporting}
            >
              <Download size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>{exporting ? 'Exporting...' : 'Download PNG'}</span>
            </button>

            <button type="button" className={styles.btnSecondary} onClick={handleCopyCaption}>
              {copied ? (
                <Check size={15} strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Copy size={15} strokeWidth={1.5} aria-hidden="true" />
              )}
              <span>{copied ? 'Caption copied' : 'Copy caption'}</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
