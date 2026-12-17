import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Share2 } from 'lucide-react';
import { computeInsights, type DailySeriesPoint } from '../../../core/insights';
import { computeTotalBalance, getActiveBusiness } from '../../../core/ledger';
import { formatMoney } from '../../../core/moneyFormat';
import { SWATCH_VARS } from '../../../core/constants';
import { useFlowStore } from '../../../state/useFlowStore';
import { CategoryBadge } from '../../components/CategoryBadge';
import { MoneyAmount } from '../../components/MoneyAmount';
import { FlowPortrait } from '../../mascot/FlowPortrait';
import styles from './InsightsRoute.module.css';

type PeriodKey = 'D' | 'W' | 'M' | 'Y';
type PeriodDays = 7 | 30 | 90;

interface PeriodOption {
  key: PeriodKey;
  days: PeriodDays;
  ariaLabel: string;
  windowLabel: string;
}

const PERIOD_OPTIONS: readonly PeriodOption[] = [
  { key: 'D', days: 7, ariaLabel: 'Daily view', windowLabel: 'Daily · 7d' },
  { key: 'W', days: 7, ariaLabel: 'Weekly view', windowLabel: 'Weekly · 7d' },
  { key: 'M', days: 30, ariaLabel: 'Monthly view', windowLabel: 'Monthly · 30d' },
  { key: 'Y', days: 90, ariaLabel: 'Quarterly and yearly pace', windowLabel: '90-day pace' },
];

interface ChartDataPoint {
  key: string;
  axisLabel: string;
  rangeLabel: string;
  expenseMinor: number;
  incomeMinor: number;
  showAxisLabel: boolean;
}

interface PlotCoord {
  x: number;
  y: number;
  point: ChartDataPoint;
}

function buildChartPoints(series: DailySeriesPoint[], periodKey: PeriodKey): ChartDataPoint[] {
  if (periodKey === 'D' || periodKey === 'W') {
    return series.map((point, index) => ({
      key: `${index}-${point.label}`,
      axisLabel: point.label,
      rangeLabel: point.label,
      expenseMinor: point.expenseMinor,
      incomeMinor: point.incomeMinor,
      showAxisLabel: true,
    }));
  }

  // Group 30d into 3-day intervals (10 crisp points) and 90d into 7-day intervals (~13 points)
  const chunkSize = periodKey === 'M' ? 3 : 7;
  const buckets: ChartDataPoint[] = [];

  for (let i = 0; i < series.length; i += chunkSize) {
    const slice = series.slice(i, i + chunkSize);
    const first = slice[0];
    const last = slice[slice.length - 1];
    let expenseMinor = 0;
    let incomeMinor = 0;
    for (const item of slice) {
      expenseMinor += item.expenseMinor;
      incomeMinor += item.incomeMinor;
    }
    buckets.push({
      key: `b-${buckets.length}-${first.label}`,
      axisLabel: first.label,
      rangeLabel: first.label === last.label ? first.label : `${first.label} – ${last.label}`,
      expenseMinor,
      incomeMinor,
      showAxisLabel: false,
    });
  }

  const lastIdx = buckets.length - 1;
  const step = periodKey === 'M' ? 3 : 4;
  return buckets.map((bucket, index) => ({
    ...bucket,
    showAxisLabel: index === 0 || index === lastIdx || index % step === 0,
  }));
}

/**
 * Fritsch-Carlson monotone cubic Hermite spline path builder.
 * Guarantees smooth curves with zero dipping below the baseline.
 */
function buildMonotonePaths(
  coords: PlotCoord[],
  baselineY: number,
): { linePath: string; areaPath: string } {
  const n = coords.length;
  if (n === 0) return { linePath: '', areaPath: '' };
  if (n === 1) {
    const p = coords[0];
    return {
      linePath: `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
      areaPath: '',
    };
  }

  const dx: number[] = [];
  const dy: number[] = [];
  const slopes: number[] = [];

  for (let i = 0; i < n - 1; i += 1) {
    const dxi = coords[i + 1].x - coords[i].x;
    const dyi = coords[i + 1].y - coords[i].y;
    dx.push(dxi);
    dy.push(dyi);
    slopes.push(dxi !== 0 ? dyi / dxi : 0);
  }

  const tangents: number[] = new Array(n).fill(0);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];

  for (let i = 1; i < n - 1; i += 1) {
    const s0 = slopes[i - 1];
    const s1 = slopes[i];
    if (s0 * s1 <= 0) {
      tangents[i] = 0;
    } else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      tangents[i] = (w1 + w2) / (w1 / s0 + w2 / s1);
    }
  }

  let linePath = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const segDx = dx[i] / 3;
    const c1x = p0.x + segDx;
    const c1y = Math.min(baselineY, p0.y + tangents[i] * segDx);
    const c2x = p1.x - segDx;
    const c2y = Math.min(baselineY, p1.y - tangents[i + 1] * segDx);
    linePath += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  const first = coords[0];
  const last = coords[n - 1];
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;

  return { linePath, areaPath };
}

const SVG_W = 312;
const SVG_H = 156;
const PAD_X = 14;
const PAD_TOP = 16;
const BASELINE_Y = 132;

export function InsightsRoute() {
  const navigate = useNavigate();
  const snapshot = useFlowStore((s) => s.snapshot);
  const activeWorkspace = snapshot.activeWorkspace;
  const currency = snapshot.preferences.currency;
  const privacyEnabled = snapshot.preferences.privacyEnabled;
  const activeBusiness = useMemo(() => getActiveBusiness(snapshot), [snapshot]);
  const activeBusinessId = activeWorkspace === 'business' ? activeBusiness.id : undefined;

  const [periodKey, setPeriodKey] = useState<PeriodKey>('W');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const activePeriod =
    PERIOD_OPTIONS.find((item) => item.key === periodKey) ?? PERIOD_OPTIONS[1];

  useEffect(() => {
    setSelectedIndex(null);
  }, [periodKey, activeWorkspace, activeBusinessId]);

  const now = useMemo(() => new Date(), []);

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

  const insights = useMemo(
    () => computeInsights(snapshot, activeWorkspace, activePeriod.days, now, activeBusinessId),
    [snapshot, activeWorkspace, activePeriod.days, now, activeBusinessId],
  );

  const chartPoints = useMemo(
    () => buildChartPoints(insights.dailySeries, periodKey),
    [insights.dailySeries, periodKey],
  );

  const { peakIndex, rawMaxMinor } = useMemo(() => {
    let maxVal = 0;
    let peak = -1;
    chartPoints.forEach((point, index) => {
      if (point.expenseMinor > maxVal) {
        maxVal = point.expenseMinor;
        peak = index;
      }
    });
    return { peakIndex: peak, rawMaxMinor: maxVal };
  }, [chartPoints]);

  // For Daily ('D'), highlight the most recent active day; otherwise highlight the peak day.
  const defaultIndex = useMemo(() => {
    if (chartPoints.length === 0) return -1;
    if (periodKey === 'D') {
      for (let i = chartPoints.length - 1; i >= 0; i -= 1) {
        if (chartPoints[i].expenseMinor > 0) return i;
      }
      return chartPoints.length - 1;
    }
    return peakIndex >= 0 ? peakIndex : chartPoints.length - 1;
  }, [chartPoints, periodKey, peakIndex]);

  const activeIndex =
    selectedIndex !== null && selectedIndex < chartPoints.length ? selectedIndex : defaultIndex;

  const plotCoords = useMemo<PlotCoord[]>(() => {
    const n = chartPoints.length;
    if (n === 0) return [];
    const plotW = SVG_W - PAD_X * 2;
    const plotH = BASELINE_Y - PAD_TOP - 8;

    return chartPoints.map((point, index) => {
      const x = n === 1 ? PAD_X + plotW / 2 : PAD_X + (index / (n - 1)) * plotW;
      const ratio = rawMaxMinor > 0 ? point.expenseMinor / rawMaxMinor : 0;
      const y = BASELINE_Y - ratio * plotH;
      return { x, y, point };
    });
  }, [chartPoints, rawMaxMinor]);

  const { linePath, areaPath } = useMemo(
    () => buildMonotonePaths(plotCoords, BASELINE_Y),
    [plotCoords],
  );

  const activeCoord = activeIndex >= 0 ? plotCoords[activeIndex] ?? null : null;

  const tooltipLeftPct = activeCoord
    ? Math.max(18, Math.min(82, (activeCoord.x / SVG_W) * 100))
    : 50;

  return (
    <div className={styles.page}>
      {/* Header: Statistics + Paired [ Stats | Guards ] + Circular Share */}
      <header className={styles.topBar}>
        <h1 className={styles.title}>Statistics</h1>

        <div className={styles.headerRight}>
          <nav className={styles.pairedSwitcher} aria-label="Statistics and flow guards">
            <Link
              to="/insights"
              className={`${styles.switchLink} ${styles.switchLinkActive}`}
              aria-current="page"
            >
              Stats
            </Link>
            <Link to="/budgets" className={styles.switchLink}>
              Guards
            </Link>
          </nav>

          <Link
            to="/share?template=weekly"
            className={styles.shareIconBtn}
            aria-label="Share statistics card"
            title="Share summary"
          >
            <Share2 size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Current Balance + 4 Circular Period Toggles (D, W, M, Y) */}
      <section className={styles.balanceRow} aria-label="Current balance and period">
        <div className={styles.balanceGroup}>
          <div className={styles.balanceLabelRow}>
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
                <span>{activeBusiness.name}</span>
              </span>
            ) : null}
          </div>

          <MoneyAmount
            amountMinor={totalBalanceMinor}
            size="lg"
            className={styles.balanceValue}
          />
        </div>

        <div className={styles.periodBar}>
          <div className={styles.periodCircles} role="group" aria-label="Statistics period">
            {PERIOD_OPTIONS.map((option) => {
              const active = periodKey === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  aria-label={option.ariaLabel}
                  aria-pressed={active}
                  className={`${styles.periodCircle} ${active ? styles.periodCircleActive : ''}`}
                  onClick={() => setPeriodKey(option.key)}
                >
                  {option.key}
                </button>
              );
            })}
          </div>
          <span className={styles.periodCaption}>{activePeriod.windowLabel}</span>
        </div>
      </section>

      <div className={styles.mainGrid}>
        {/* Smooth SVG Area Chart Card (Matte-Black Architectural Surface) */}
        <section className={styles.chartCard} aria-label="Cashflow trend chart">
          <div className={styles.bulletStats}>
            <div className={styles.bulletStat}>
              <span className={`${styles.bulletDot} ${styles.bulletDotIncome}`} aria-hidden="true" />
              <div className={styles.bulletText}>
                <MoneyAmount
                  amountMinor={insights.totalIncomeMinor}
                  size="sm"
                  className={styles.darkAmount}
                />
                <span className={styles.bulletLabel}>income</span>
              </div>
            </div>

            <div className={styles.bulletStat}>
              <span className={`${styles.bulletDot} ${styles.bulletDotExpense}`} aria-hidden="true" />
              <div className={styles.bulletText}>
                <MoneyAmount
                  amountMinor={insights.totalExpenseMinor}
                  size="sm"
                  className={styles.darkAmount}
                />
                <span className={styles.bulletLabel}>expense</span>
              </div>
            </div>
          </div>

          {rawMaxMinor === 0 ? (
            <div className={styles.emptyPlot}>
              <div className={styles.emptyBaseline} aria-hidden="true" />
              <span className={styles.emptyPlotText}>
                No expenses logged in the last {activePeriod.days} days
              </span>
            </div>
          ) : (
            <div className={styles.svgStage}>
              {/* Floating Pill Tooltip anchored above selected/peak point */}
              {activeCoord ? (
                <div
                  className={styles.tooltipAnchor}
                  style={{ left: `${tooltipLeftPct}%` }}
                  aria-live="polite"
                >
                  <div className={styles.tooltipPill}>
                    <span className={styles.tooltipDate}>{activeCoord.point.rangeLabel}</span>
                    <MoneyAmount
                      amountMinor={activeCoord.point.expenseMinor}
                      size="sm"
                      className={styles.tooltipAmount}
                    />
                  </div>
                </div>
              ) : null}

              <svg
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                className={styles.chartSvg}
                role="img"
                aria-label={`Expense curve over the last ${activePeriod.days} days`}
              >
                {/* Quiet horizontal guide rules */}
                <line
                  x1={PAD_X}
                  y1={PAD_TOP + 12}
                  x2={SVG_W - PAD_X}
                  y2={PAD_TOP + 12}
                  className={styles.guideLine}
                />
                <line
                  x1={PAD_X}
                  y1={(PAD_TOP + BASELINE_Y) / 2}
                  x2={SVG_W - PAD_X}
                  y2={(PAD_TOP + BASELINE_Y) / 2}
                  className={styles.guideLine}
                />
                <line
                  x1={PAD_X}
                  y1={BASELINE_Y}
                  x2={SVG_W - PAD_X}
                  y2={BASELINE_Y}
                  className={styles.baseLine}
                />

                {/* Gradient-free soft translucent area fill */}
                {areaPath ? <path d={areaPath} className={styles.areaFill} /> : null}

                {/* Smooth curve path */}
                {linePath ? <path d={linePath} className={styles.lineStroke} /> : null}

                {/* Vertical dashed reference line for active/peak point */}
                {activeCoord ? (
                  <line
                    x1={activeCoord.x}
                    y1={activeCoord.y}
                    x2={activeCoord.x}
                    y2={BASELINE_Y}
                    className={styles.refLine}
                  />
                ) : null}

                {/* Interactive point nodes */}
                {plotCoords.map((coord, index) => {
                  const isActive = index === activeIndex;
                  const ariaText = privacyEnabled
                    ? `${coord.point.rangeLabel}, amount hidden`
                    : `${coord.point.rangeLabel}, ${formatMoney(coord.point.expenseMinor, currency)} spent`;

                  return (
                    <g
                      key={coord.point.key}
                      role="button"
                      tabIndex={0}
                      aria-label={ariaText}
                      aria-pressed={isActive}
                      className={styles.pointGroup}
                      onClick={() => setSelectedIndex(index)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setSelectedIndex(index);
                        }
                      }}
                    >
                      <circle cx={coord.x} cy={coord.y} r="13" className={styles.hitCircle} />
                      {isActive ? (
                        <>
                          <circle cx={coord.x} cy={coord.y} r="9.5" className={styles.activeHalo} />
                          <circle cx={coord.x} cy={coord.y} r="4.8" className={styles.activeRing} />
                        </>
                      ) : (
                        <circle cx={coord.x} cy={coord.y} r="2.6" className={styles.inactiveDot} />
                      )}

                      {coord.point.showAxisLabel ? (
                        <text
                          x={coord.x}
                          y={SVG_H - 4}
                          textAnchor={
                            index === 0
                              ? 'start'
                              : index === plotCoords.length - 1
                                ? 'end'
                                : 'middle'
                          }
                          className={`${styles.axisTick} ${isActive ? styles.axisTickActive : ''}`}
                        >
                          {coord.point.axisLabel}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </section>

        {/* Recent Categories — 2-Column Frosted Rounded Cards (Image 1 Screen 3) */}
        <section className={styles.categoriesSection} aria-label="Recent categories">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Recent categories</h2>
            <span className={styles.sectionMeta}>
              {insights.byCategory.length}{' '}
              {insights.byCategory.length === 1 ? 'category' : 'categories'}
            </span>
          </div>

          {insights.byCategory.length === 0 ? (
            <div className={styles.emptyCategories}>
              <p className={styles.emptyCatText}>
                No spending categories recorded across this window.
              </p>
            </div>
          ) : (
            <div className={styles.categoryGrid}>
              {insights.byCategory.map((row) => (
                <Link
                  key={row.categoryId}
                  to={`/activity?category=${row.categoryId}`}
                  className={styles.categoryCard}
                >
                  <div className={styles.categoryCardTop}>
                    <CategoryBadge
                      icon={row.icon}
                      swatch={row.swatch}
                      size="md"
                      className={styles.roundBadge}
                    />
                    <span className={styles.categoryShare}>{row.percentage}%</span>
                  </div>

                  <div className={styles.categoryCardBody}>
                    <span className={styles.categoryName}>{row.name}</span>
                    <MoneyAmount
                      amountMinor={row.totalMinor}
                      size="md"
                      className={styles.categoryAmount}
                    />
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Interactive Analyst Takeaway -> Talk with Flow */}
          <button
            type="button"
            className={styles.insightNoteCard}
            onClick={() => navigate(`/chat?topic=${encodeURIComponent(insights.headline)}`)}
            aria-label={`Ask Flow about: ${insights.headline}`}
          >
            <FlowPortrait suitId="3d-focused" size="sm" bordered={false} />
            <div className={styles.insightNoteCopy}>
              <p className={styles.insightHeadline}>{insights.headline}</p>
              <span className={styles.askFlowCue}>
                <span>Ask Flow</span>
                <ChevronRight size={13} strokeWidth={1.5} aria-hidden="true" />
              </span>
            </div>
            <div className={styles.calmChip}>
              <span className={styles.calmNumber}>{insights.calmDays}</span>
              <span className={styles.calmLabel}>calm</span>
            </div>
          </button>
        </section>
      </div>
    </div>
  );
}
