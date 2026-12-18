import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { webHaptics } from '../../../adapters/web/webHaptics';
import { getAppHomePath } from '../../../core/appEnv';
import {
  CURRENCIES,
  DEFAULT_CURRENCY,
  DEFAULT_FISH_COLOR,
  DEFAULT_SUIT_COLOR,
  FISH_COLOR_CATALOG,
  SUIT_CATALOG,
  SUIT_COLOR_CATALOG,
} from '../../../core/constants';
import { getBoopLine } from '../../../core/mascotCopy';
import { getCurrencySymbol, parseMajorToMinor } from '../../../core/moneyFormat';
import type {
  CurrencyCode,
  FishColorId,
  SuitColorId,
  ThemeMode,
  WorkspaceScope,
} from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { MoneyAmount } from '../../components/MoneyAmount';
import { FlowCustomizerControls } from '../../mascot/FlowCustomizerControls';
import { FlowLiveCharacter, type FlowExpression } from '../../mascot/FlowLiveCharacter';
import {
  FlowSplashIntro,
  hasIntroPlayed,
  markIntroPlayed,
} from '../../shell/FlowSplashIntro';
import styles from './WelcomeRoute.module.css';

type OnboardingStep = 1 | 2 | 3;

const CURRENCY_ORDER: CurrencyCode[] = ['PHP', 'USD', 'EUR', 'JPY', 'SGD'];

const WALLET_PRESETS: Record<WorkspaceScope, readonly string[]> = {
  personal: ['Cash', 'Everyday Bank', 'GCash E-Wallet'],
  business: ['Operating Bank', 'Petty Cash', 'Business E-Wallet'],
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
  const setTheme = useFlowStore((s) => s.setTheme);
  const currentTheme = useFlowStore((s) => s.snapshot.preferences.theme);

  const [introOpen, setIntroOpen] = useState<boolean>(() => !hasIntroPlayed());
  const [step, setStep] = useState<OnboardingStep>(1);
  const [currency, setCurrency] = useState<CurrencyCode>(DEFAULT_CURRENCY);
  const [workspace, setWorkspace] = useState<WorkspaceScope>('personal');
  const [businessName, setBusinessName] = useState<string>('');
  const [themeChoice, setThemeChoice] = useState<ThemeMode>(
    currentTheme === 'monochrome' ? 'monochrome' : 'default',
  );
  const [walletName, setWalletName] = useState<string>(WALLET_PRESETS.personal[0]);
  const [walletNameEdited, setWalletNameEdited] = useState(false);
  const [openingRaw, setOpeningRaw] = useState('');
  const [fishName, setFishName] = useState('Flow');
  const [fishColor, setFishColor] = useState<FishColorId>(DEFAULT_FISH_COLOR);
  const [suitColor, setSuitColor] = useState<SuitColorId>(DEFAULT_SUIT_COLOR);
  const [liveExpression, setLiveExpression] = useState<FlowExpression>('curious');
  const [livePokeSeq, setLivePokeSeq] = useState(0);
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
        ? [0, 1000, 5000, 25000]
        : [0, 100, 500, 2500],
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

  const handleSelectTheme = (nextTheme: ThemeMode) => {
    webHaptics.light();
    setThemeChoice(nextTheme);
    setTheme(nextTheme);
  };

  const handleStartFresh = () => {
    webHaptics.medium();
    markIntroPlayed();
    const resolvedName = walletName.trim() || WALLET_PRESETS[workspace][0];
    startFresh(currency, workspace, resolvedName, openingMinor, {
      businessName: businessName.trim() || 'My business',
      theme: themeChoice,
      fishName: fishName.trim() || 'Flow',
      fishColor,
      suitColor,
    });
    navigate(getAppHomePath(), { replace: true });
  };

  const handleExploreDemo = () => {
    webHaptics.medium();
    markIntroPlayed();
    resetDemo();
    navigate(getAppHomePath(), { replace: true });
  };

  const handleBoopCoach = () => {
    webHaptics.light();
    setBoopIndex((prev) => prev + 1);
    setLivePokeSeq((n) => n + 1);
    setLiveExpression((prev) => (prev === 'smile' ? 'curious' : 'smile'));
  };

  const handleSelectFishColor = (next: FishColorId) => {
    setFishColor(next);
    setLiveExpression('smile');
    setLivePokeSeq((n) => n + 1);
  };

  const handleSelectSuitColor = (next: SuitColorId) => {
    setSuitColor(next);
    setLiveExpression('smile');
    setLivePokeSeq((n) => n + 1);
  };

  const resolvedWalletName =
    walletName.trim() || WALLET_PRESETS[workspace][0];
  const resolvedBusinessName = businessName.trim() || 'My business';
  const resolvedFishName = fishName.trim() || 'Flow';

  return (
    <div className={styles.stage}>
      <FlowSplashIntro
        open={introOpen}
        onComplete={() => {
          markIntroPlayed();
          setIntroOpen(false);
        }}
        variant="mobile"
        ctaLabel="Get started"
      />

      <main className={styles.phoneCanvas}>
        {/* Top bar */}
        <header className={styles.topBar}>
          <div className={styles.brandRow}>
            <img
              src="/logo.png"
              alt=""
              className={styles.brandLogoImg}
              width={30}
              height={30}
            />
            <span className={styles.wordmark}>FLOW</span>
          </div>

          <span className={styles.stepBadge}>Step {step} of 3</span>
        </header>

        {/* STEP 1: Clean Scratch Onboarding — Currency, Mode & Theme */}
        {step === 1 ? (
          <section className={styles.stepSection} aria-label="Welcome to FLOW">
            <div className={styles.heroVisualStage}>
              <div className={styles.tiltedCard}>
                <div className={styles.tiltedCardTop}>
                  <span className={styles.tiltedBrand}>FLOW</span>
                  <span className={styles.tiltedBadge}>
                    {workspace === 'business' ? resolvedBusinessName : 'Personal'}
                  </span>
                </div>

                <div className={styles.tiltedCardBalance}>
                  <span className={styles.tiltedBalanceLabel}>Starting balance</span>
                  <span className={styles.tiltedBalanceValue}>
                    {currencySymbol}0
                    <span className={styles.tiltedBalanceCents}>
                      {currencyCfg.decimals === 0 ? '' : '.00'}
                    </span>
                  </span>
                </div>

                <div className={styles.tiltedCardBottom}>
                  <span className={styles.tiltedMeta}>{currencyCfg.code} · Saved on device</span>
                  <span className={styles.tiltedDigits}>Fresh start</span>
                </div>
              </div>

              <div
                className={styles.floatingMascotLive}
                title="Drag to spin or tap Flow"
              >
                <FlowLiveCharacter
                  expression={liveExpression}
                  fishColor={fishColor}
                  suitColor={suitColor}
                  size={104}
                  interactive
                  pokeSignal={livePokeSeq}
                  onPoke={handleBoopCoach}
                />
              </div>
            </div>

            <div className={styles.heroCopy}>
              <h1 className={styles.heroTitle}>
                Start your pocket ledger from scratch
              </h1>
              <p className={styles.heroSubtitle}>
                Zero pre-filled data. Pick your currency, workspace, and look — everything saves
                privately on your device.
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
                    <span className={styles.workspaceDesc}>Projects &amp; shop books</span>
                  </button>
                </div>
              </div>

              {workspace === 'business' ? (
                <div className={styles.fieldGroup}>
                  <label htmlFor="welcome-business-name" className={styles.fieldLabel}>
                    Business name
                  </label>
                  <input
                    id="welcome-business-name"
                    type="text"
                    className={styles.textInput}
                    value={businessName}
                    onChange={(event) => setBusinessName(event.target.value)}
                    placeholder="My business"
                    maxLength={40}
                  />
                </div>
              ) : null}

              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>Theme</span>
                <div className={styles.themeRow} role="radiogroup" aria-label="App theme">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={themeChoice === 'default'}
                    className={[
                      styles.themeOptionBtn,
                      themeChoice === 'default' ? styles.themeOptionBtnActive : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => handleSelectTheme('default')}
                  >
                    Default cream
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={themeChoice === 'monochrome'}
                    className={[
                      styles.themeOptionBtn,
                      themeChoice === 'monochrome' ? styles.themeOptionBtnActive : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => handleSelectTheme('monochrome')}
                  >
                    Monochrome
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
                aria-label="Continue to first wallet setup"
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
                  {workspace === 'business' ? resolvedBusinessName : 'Personal'}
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
              <h1 className={styles.stepTitle}>Set up your first wallet</h1>
              <p className={styles.heroSubtitle}>
                Leave balance at zero or enter what you currently have on hand.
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
                  Opening balance (optional)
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
                aria-label="Continue to meet Flow"
              >
                <ArrowRight size={20} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </footer>
          </section>
        ) : null}

        {/* STEP 3: Customize Your Live 3D Flow Companion & Launch */}
        {step === 3 ? (
          <section className={styles.stepSection} aria-label="Customize your Flow companion">
            <div className={styles.coachStage}>
              <div className={styles.coachStageTop}>
                <span className={styles.live3dBadge}>
                  <span className={styles.live3dDot} aria-hidden="true" />
                  <span>Live 3D Pet</span>
                </span>
                <span className={styles.stageDragHint}>Drag to spin · Tap to boop</span>
              </div>

              <div className={styles.coachSpeech} aria-live="polite">
                {coachLine}
              </div>

              <div className={styles.live3dPodium}>
                <FlowLiveCharacter
                  expression={liveExpression}
                  fishColor={fishColor}
                  suitColor={suitColor}
                  size={176}
                  interactive
                  pokeSignal={livePokeSeq}
                  onPoke={handleBoopCoach}
                />
                <span className={styles.live3dShadow} aria-hidden="true" />
              </div>

              <div className={styles.coachMeta}>
                <h1 className={styles.stepTitle}>Customize {resolvedFishName}</h1>
                <p className={styles.heroSubtitle}>
                  Pick a coat, tailored suit, and name for your 3D companion.
                </p>
              </div>
            </div>

            <div className={styles.customizerCard}>
              <FlowCustomizerControls
                fishColor={fishColor}
                suitColor={suitColor}
                onSelectFishColor={handleSelectFishColor}
                onSelectSuitColor={handleSelectSuitColor}
                compact
              />

              <div className={styles.fieldGroup}>
                <label htmlFor="welcome-fish-name" className={styles.fieldLabel}>
                  Name your Flow pet
                </label>
                <input
                  id="welcome-fish-name"
                  type="text"
                  className={styles.textInput}
                  value={fishName}
                  onChange={(event) => setFishName(event.target.value)}
                  placeholder={coachMeta.shortName}
                  maxLength={22}
                />
              </div>
            </div>

            <div className={styles.recapList} aria-label="Setup summary">
              <div className={styles.recapRow}>
                <span className={styles.recapKey}>Companion</span>
                <span className={styles.recapValue}>
                  <span>{resolvedFishName}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>{FISH_COLOR_CATALOG[fishColor].label}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>{SUIT_COLOR_CATALOG[suitColor].label}</span>
                </span>
              </div>
              <div className={styles.recapRow}>
                <span className={styles.recapKey}>Currency</span>
                <span className={styles.recapValue}>
                  {currencyCfg.code} ({currencyCfg.symbol})
                </span>
              </div>
              <div className={styles.recapRow}>
                <span className={styles.recapKey}>Workspace</span>
                <span className={styles.recapValue}>
                  {workspace === 'business' ? resolvedBusinessName : 'Personal ledger'}
                </span>
              </div>
              <div className={styles.recapRow}>
                <span className={styles.recapKey}>First wallet</span>
                <span className={styles.recapValue}>
                  <span>{resolvedWalletName}</span>
                  <span aria-hidden="true">&middot;</span>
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
                <Check size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Launch my FLOW</span>
              </button>

              <button
                type="button"
                className={styles.quietDemoLink}
                onClick={handleExploreDemo}
              >
                Or load sample PHP demo data instead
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
                aria-label="Launch fresh ledger"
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
              &middot;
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
