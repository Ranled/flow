import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react';
import { webHaptics } from '../../../adapters/web/webHaptics';
import { CURRENCIES, DEFAULT_CURRENCY, SUIT_CATALOG } from '../../../core/constants';
import { getBoopLine } from '../../../core/mascotCopy';
import { getCurrencySymbol, parseMajorToMinor } from '../../../core/moneyFormat';
import type { CurrencyCode, WorkspaceScope } from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { MoneyAmount } from '../../components/MoneyAmount';
import { FlowPortrait } from '../../mascot/FlowPortrait';
import styles from './WelcomeRoute.module.css';

type OnboardingStep = 1 | 2 | 3;

const CURRENCY_ORDER: CurrencyCode[] = ['PHP', 'USD', 'EUR', 'JPY', 'SGD'];

const WALLET_PRESETS: Record<WorkspaceScope, readonly string[]> = {
  personal: ['Everyday Bank', 'GCash E-Wallet', 'Cash Envelope'],
  business: ['Operating Bank', 'Site Petty Cash', 'Business E-Wallet'],
};

function sanitizeOpeningBalance(raw: string, decimals: number): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return '';
  if (decimals === 0) {
    return cleaned.replace(/\./g, '').slice(0, 9);
  }
  const firstDot = cleaned.indexOf('.');
  if (firstDot === -1) {
    return cleaned.slice(0, 9);
  }
  const intPart = cleaned.slice(0, firstDot).slice(0, 9);
  const fracPart = cleaned
    .slice(firstDot + 1)
    .replace(/\./g, '')
    .slice(0, decimals);
  return `${intPart || '0'}.${fracPart}`;
}

export function WelcomeRoute() {
  const navigate = useNavigate();
  const startFresh = useFlowStore((s) => s.startFresh);
  const resetDemo = useFlowStore((s) => s.resetDemo);

  const [step, setStep] = useState<OnboardingStep>(1);
  const [currency, setCurrency] = useState<CurrencyCode>(DEFAULT_CURRENCY);
  const [workspace, setWorkspace] = useState<WorkspaceScope>('personal');
  const [walletName, setWalletName] = useState<string>(WALLET_PRESETS.personal[0]);
  const [walletNameEdited, setWalletNameEdited] = useState(false);
  const [openingRaw, setOpeningRaw] = useState('');
  const [boopIndex, setBoopIndex] = useState(0);

  const currencyCfg = CURRENCIES[currency] ?? CURRENCIES[DEFAULT_CURRENCY];
  const currencySymbol = getCurrencySymbol(currency);

  const openingMinor = useMemo(
    () => parseMajorToMinor(openingRaw, currency),
    [openingRaw, currency],
  );

  const openingPresets = useMemo(
    () =>
      currency === 'PHP' || currency === 'JPY'
        ? [0, 5000, 25000]
        : [0, 500, 2500],
    [currency],
  );

  const coachMeta = SUIT_CATALOG['3d-coach'];

  const coachLine = useMemo(
    () => getBoopLine(workspace, '3d-coach', boopIndex, false),
    [workspace, boopIndex],
  );

  const handleSelectWorkspace = (nextWs: WorkspaceScope) => {
    webHaptics.light();
    setWorkspace(nextWs);
    if (!walletNameEdited) {
      setWalletName(WALLET_PRESETS[nextWs][0]);
    }
  };

  const handleStartFresh = () => {
    webHaptics.medium();
    const resolvedName =
      walletName.trim() || WALLET_PRESETS[workspace][0];
    startFresh(currency, workspace, resolvedName, openingMinor);
    navigate('/', { replace: true });
  };

  const handleExploreDemo = () => {
    webHaptics.medium();
    resetDemo();
    navigate('/', { replace: true });
  };

  const handleBoopCoach = () => {
    webHaptics.light();
    setBoopIndex((prev) => prev + 1);
  };

  const resolvedWalletName =
    walletName.trim() || WALLET_PRESETS[workspace][0];

  return (
    <div className={styles.stage}>
      <main className={styles.phoneCanvas}>
        {/* Top bar */}
        <header className={styles.topBar}>
          <div className={styles.brandRow}>
            <FlowPortrait suitId="3d-coach" size="xs" shape="rounded" bordered={false} />
            <span className={styles.wordmark}>FLOW</span>
          </div>

          <button
            type="button"
            className={styles.demoQuietBtn}
            onClick={handleExploreDemo}
          >
            <Sparkles size={13} strokeWidth={1.5} aria-hidden="true" />
            <span>Explore PHP demo</span>
          </button>
        </header>

        {/* STEP 1: Sleek Tilted Matte-Black FLOW Card + 3D Flow Coach Hero */}
        {step === 1 ? (
          <section className={styles.stepSection} aria-label="Welcome to FLOW">
            <div className={styles.heroVisualStage}>
              <div className={styles.tiltedCard}>
                <div className={styles.tiltedCardTop}>
                  <span className={styles.tiltedBrand}>FLOW</span>
                  <span className={styles.tiltedBadge}>
                    {workspace === 'business' ? 'Business' : 'Personal'}
                  </span>
                </div>

                <div className={styles.tiltedCardBalance}>
                  <span className={styles.tiltedBalanceLabel}>Total balance</span>
                  <span className={styles.tiltedBalanceValue}>
                    {currencySymbol}34,620
                    <span className={styles.tiltedBalanceCents}>
                      {currencyCfg.decimals === 0 ? '' : '.00'}
                    </span>
                  </span>
                </div>

                <div className={styles.tiltedCardBottom}>
                  <span className={styles.tiltedMeta}>{currencyCfg.code} · Local ledger</span>
                  <span className={styles.tiltedDigits}>•••• 4821</span>
                </div>
              </div>

              <button
                type="button"
                className={styles.floatingMascotBtn}
                onClick={handleBoopCoach}
                aria-label="Tap 3D Flow Coach"
                title="Tap Flow"
              >
                <span className={styles.welcomeFloatWrap}>
                  <FlowPortrait
                    suitId="3d-coach"
                    size="lg"
                    shape="rounded"
                    bordered={false}
                  />
                </span>
              </button>
            </div>

            <div className={styles.heroCopy}>
              <h1 className={styles.heroTitle}>
                Calm clarity for daily life and business books
              </h1>
              <p className={styles.heroSubtitle}>
                Keep Personal and multiple Business ledgers strictly isolated, then select any
                logs into a clean shareable summary.
              </p>
            </div>

            <div className={styles.quickSetup}>
              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>Currency</span>
                <div className={styles.currencyRow} role="radiogroup" aria-label="Currency">
                  {CURRENCY_ORDER.map((code) => {
                    const cfg = CURRENCIES[code];
                    const active = currency === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={[
                          styles.currencyPill,
                          active ? styles.currencyPillActive : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => {
                          webHaptics.light();
                          setCurrency(code);
                          setOpeningRaw('');
                        }}
                      >
                        <span>{cfg.symbol}</span>
                        <span className={styles.currencyCode}>{cfg.code}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>Starting workspace</span>
                <div className={styles.workspaceGrid} role="radiogroup" aria-label="Workspace">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={workspace === 'personal'}
                    className={[
                      styles.workspaceBtn,
                      workspace === 'personal' ? styles.workspaceBtnActive : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => handleSelectWorkspace('personal')}
                  >
                    <span className={styles.workspaceTitle}>Personal</span>
                    <span className={styles.workspaceDesc}>Daily pace &amp; savings pots</span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={workspace === 'business'}
                    className={[
                      styles.workspaceBtn,
                      workspace === 'business' ? styles.workspaceBtnActive : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => handleSelectWorkspace('business')}
                  >
                    <span className={styles.workspaceTitleRow}>
                      <span className={styles.businessDot} aria-hidden="true" />
                      <span className={styles.workspaceTitle}>Business</span>
                    </span>
                    <span className={styles.workspaceDesc}>Projects &amp; client books</span>
                  </button>
                </div>
              </div>
            </div>

            <footer className={styles.bottomNav}>
              <div className={styles.stepDots} aria-label="Step 1 of 3">
                <span className={[styles.dot, styles.dotActive].join(' ')} />
                <span className={styles.dot} />
                <span className={styles.dot} />
              </div>

              <button
                type="button"
                className={styles.circleNextBtn}
                onClick={() => {
                  webHaptics.light();
                  setStep(2);
                }}
                aria-label="Continue to first wallet"
              >
                <ArrowRight size={20} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </footer>
          </section>
        ) : null}

        {/* STEP 2: First Wallet Setup */}
        {step === 2 ? (
          <section className={styles.stepSection} aria-label="Set up first wallet">
            <div className={styles.miniCardPreview}>
              <div className={styles.tiltedCardTop}>
                <span className={styles.tiltedBrand}>{resolvedWalletName}</span>
                <span className={styles.tiltedBadge}>
                  {workspace === 'business' ? 'Business' : 'Personal'}
                </span>
              </div>
              <div className={styles.miniCardBalance}>
                <MoneyAmount
                  amountMinor={openingMinor}
                  currency={currency}
                  privacyEnabled={false}
                  size="lg"
                  className={styles.miniCardAmount}
                />
              </div>
            </div>

            <div className={styles.heroCopy}>
              <h1 className={styles.stepTitle}>First wallet</h1>
              <p className={styles.heroSubtitle}>
                Name your primary {workspace === 'business' ? 'business' : 'personal'} account
              </p>
            </div>

            <div className={styles.quickSetup}>
              <div className={styles.fieldGroup}>
                <label htmlFor="welcome-wallet-name" className={styles.fieldLabel}>
                  Wallet name
                </label>
                <div className={styles.presetRow}>
                  {WALLET_PRESETS[workspace].map((preset) => {
                    const active = walletName === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        className={[
                          styles.presetChip,
                          active ? styles.presetChipActive : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => {
                          webHaptics.light();
                          setWalletName(preset);
                          setWalletNameEdited(true);
                        }}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>

                <input
                  id="welcome-wallet-name"
                  type="text"
                  className={styles.textInput}
                  value={walletName}
                  onChange={(event) => {
                    setWalletName(event.target.value);
                    setWalletNameEdited(true);
                  }}
                  placeholder={WALLET_PRESETS[workspace][0]}
                  maxLength={40}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="welcome-opening-balance" className={styles.fieldLabel}>
                  Opening balance
                </label>
                <div className={styles.balanceInputWrap}>
                  <span className={styles.balancePrefix} aria-hidden="true">
                    {currencySymbol}
                  </span>
                  <input
                    id="welcome-opening-balance"
                    type="text"
                    inputMode="decimal"
                    className={styles.balanceInput}
                    value={openingRaw}
                    onChange={(event) =>
                      setOpeningRaw(
                        sanitizeOpeningBalance(
                          event.target.value,
                          currencyCfg.decimals,
                        ),
                      )
                    }
                    placeholder={currencyCfg.decimals === 0 ? '0' : '0.00'}
                    autoComplete="off"
                  />
                </div>

                <div className={styles.presetRow}>
                  {openingPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={[
                        styles.presetChip,
                        openingMinor ===
                        preset *
                          (currencyCfg.decimals === 0
                            ? 1
                            : 10 ** currencyCfg.decimals)
                          ? styles.presetChipActive
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => {
                        webHaptics.light();
                        setOpeningRaw(preset === 0 ? '' : String(preset));
                      }}
                    >
                      {preset === 0
                        ? 'Zero'
                        : `${currencySymbol}${preset.toLocaleString('en-US')}`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <footer className={styles.bottomNav}>
              <button
                type="button"
                className={styles.backIconBtn}
                onClick={() => {
                  webHaptics.light();
                  setStep(1);
                }}
                aria-label="Back to step 1"
              >
                <ArrowLeft size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>

              <div className={styles.stepDots} aria-label="Step 2 of 3">
                <span className={styles.dot} />
                <span className={[styles.dot, styles.dotActive].join(' ')} />
                <span className={styles.dot} />
              </div>

              <button
                type="button"
                className={styles.circleNextBtn}
                onClick={() => {
                  webHaptics.light();
                  setStep(3);
                }}
                aria-label="Continue to meet 3D Flow Coach"
              >
                <ArrowRight size={20} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </footer>
          </section>
        ) : null}

        {/* STEP 3: Meet 3D Flow Coach & Launch */}
        {step === 3 ? (
          <section className={styles.stepSection} aria-label="Meet 3D Flow Coach">
            <div className={styles.coachStage}>
              <div className={styles.coachSpeech} aria-live="polite">
                {coachLine}
              </div>

              <button
                type="button"
                className={styles.coachTapBtn}
                onClick={handleBoopCoach}
                aria-label="Tap 3D Flow Coach"
                title="Tap Flow"
              >
                <span className={styles.welcomeFloatWrap}>
                  <FlowPortrait
                    suitId="3d-coach"
                    size="xl"
                    shape="rounded"
                    bordered={false}
                  />
                </span>
              </button>

              <div className={styles.coachMeta}>
                <h1 className={styles.stepTitle}>{coachMeta.name}</h1>
                <p className={styles.heroSubtitle}>
                  Tap Flow anytime for calm notes. Adapts across Personal, Business, and Stats.
                </p>
              </div>
            </div>

            <div className={styles.recapList} aria-label="Setup summary">
              <div className={styles.recapRow}>
                <span className={styles.recapKey}>Currency</span>
                <span className={styles.recapValue}>
                  {currencyCfg.code} ({currencyCfg.symbol})
                </span>
              </div>
              <div className={styles.recapRow}>
                <span className={styles.recapKey}>Workspace</span>
                <span className={styles.recapValue}>
                  {workspace === 'business' ? 'Business ledger' : 'Personal ledger'}
                </span>
              </div>
              <div className={styles.recapRow}>
                <span className={styles.recapKey}>First wallet</span>
                <span className={styles.recapValue}>
                  <span>{resolvedWalletName}</span>
                  <span aria-hidden="true">·</span>
                  <MoneyAmount
                    amountMinor={openingMinor}
                    currency={currency}
                    privacyEnabled={false}
                    size="sm"
                  />
                </span>
              </div>
            </div>

            <div className={styles.finalActions}>
              <button
                type="button"
                className={styles.startFreshBtn}
                onClick={handleStartFresh}
              >
                <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Start fresh</span>
              </button>

              <button
                type="button"
                className={styles.exploreDemoBtn}
                onClick={handleExploreDemo}
              >
                <span>Explore PHP demo</span>
                <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            <footer className={styles.bottomNav}>
              <button
                type="button"
                className={styles.backIconBtn}
                onClick={() => {
                  webHaptics.light();
                  setStep(2);
                }}
                aria-label="Back to step 2"
              >
                <ArrowLeft size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>

              <div className={styles.stepDots} aria-label="Step 3 of 3">
                <span className={styles.dot} />
                <span className={styles.dot} />
                <span className={[styles.dot, styles.dotActive].join(' ')} />
              </div>

              <button
                type="button"
                className={styles.circleNextBtn}
                onClick={handleStartFresh}
                aria-label="Start fresh ledger"
              >
                <ArrowRight size={20} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </footer>
          </section>
        ) : null}

        {/* Subtle Wave SVG Divider & Developer Credit */}
        <footer className={styles.creditFooter}>
          <div className={styles.waveDivider} aria-hidden="true">
            <svg
              viewBox="0 0 360 22"
              preserveAspectRatio="none"
              className={styles.waveDividerSvg}
            >
              <path
                d="M0 13 C45 4 90 20 135 12 C180 4 225 20 270 12 C315 4 338 15 360 12"
                className={styles.waveDividerYellow}
              />
              <path
                d="M0 15 C55 21 110 5 170 13 C230 21 290 6 360 14"
                className={styles.waveDividerBrand}
              />
            </svg>
          </div>
          <p className={styles.creditLine}>
            <span>FLOW Money Tracker</span>
            <span className={styles.creditSep} aria-hidden="true">
              ·
            </span>
            <span>
              Developed by <strong className={styles.creditAuthor}>Raian Lee D. Vallejo</strong>
            </span>
          </p>
        </footer>
      </main>
    </div>
  );
}
