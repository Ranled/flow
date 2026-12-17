import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import styles from './FlowSplashIntro.module.css';

export const FLOW_INTRO_STORAGE_KEY = 'flow:intro-played:v1';
export const FLOW_INTRO_SESSION_KEY = FLOW_INTRO_STORAGE_KEY;
export const FLOW_INTRO_REPLAY_EVENT = 'flow:replay-intro';

const AUTO_FADE_DELAY_MS = 5800;
const AUTO_FADE_REDUCED_DELAY_MS = 2800;
const EXIT_DURATION_MS = 420;
const EXIT_REDUCED_DURATION_MS = 180;

export function hasIntroPlayed(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(FLOW_INTRO_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markIntroPlayed(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FLOW_INTRO_STORAGE_KEY, '1');
  } catch {
    // Ignore storage failures in private browsing.
  }
}

export function resetIntroPlayed(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(FLOW_INTRO_STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}

export function triggerFlowIntroReplay(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(FLOW_INTRO_REPLAY_EVENT));
}

export interface FlowSplashIntroProps {
  open: boolean;
  onComplete: () => void;
  onReplayIntro?: () => void;
  variant?: 'phone' | 'full' | 'mobile';
  ctaLabel?: string;
}

const SIDE_BUBBLES = [
  { id: 'bl1', className: styles.bubbleLeft1 },
  { id: 'bl2', className: styles.bubbleLeft2 },
  { id: 'bl3', className: styles.bubbleLeft3 },
  { id: 'br1', className: styles.bubbleRight1 },
  { id: 'br2', className: styles.bubbleRight2 },
  { id: 'br3', className: styles.bubbleRight3 },
] as const;

const SPINNING_COINS = [
  { id: 'c1', className: styles.coin1 },
  { id: 'c2', className: styles.coin2 },
  { id: 'c3', className: styles.coin3 },
  { id: 'c4', className: styles.coin4 },
  { id: 'c5', className: styles.coin5 },
  { id: 'c6', className: styles.coin6 },
] as const;

function WaterBubbleSvg() {
  return (
    <svg viewBox="0 0 24 24" className={styles.bubbleSvg} aria-hidden="true">
      <circle cx="12" cy="12" r="9.2" className={styles.bubbleBody} />
      <path
        d="M7.6 9.8C8.3 7.6 10.1 6.3 12.2 6.2C11 7.2 9.7 8.5 8.8 10.5C8.3 10.5 7.9 10.2 7.6 9.8Z"
        className={styles.bubbleShine}
      />
      <circle cx="15.4" cy="15.6" r="1.2" className={styles.bubbleShine} />
    </svg>
  );
}

function PesoCoinSvg() {
  return (
    <svg viewBox="0 0 40 40" className={styles.coinSvg} aria-hidden="true">
      <circle cx="20" cy="20" r="17.5" className={styles.coinOuter} />
      <circle cx="20" cy="20" r="13.5" className={styles.coinInnerRing} />
      <path
        d="M11.5 11.2L24.5 5.4L28.5 9.2L15.2 15.2Z"
        className={styles.coinGlint}
      />
      <text x="20" y="25.6" textAnchor="middle" className={styles.coinGlyph}>
        ₱
      </text>
    </svg>
  );
}

export function FlowSplashIntro({
  open,
  onComplete,
  variant = 'phone',
  ctaLabel = 'Enter FLOW',
}: FlowSplashIntroProps) {
  const [exiting, setExiting] = useState(false);
  const completedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);

  const dismiss = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    markIntroPlayed();
    setExiting(true);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const exitDuration = prefersReduced
      ? EXIT_REDUCED_DURATION_MS
      : EXIT_DURATION_MS;

    exitTimerRef.current = window.setTimeout(() => {
      onComplete();
    }, exitDuration);
  }, [onComplete]);

  useEffect(() => {
    if (!open) {
      completedRef.current = false;
      setExiting(false);
      return;
    }

    completedRef.current = false;
    setExiting(false);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const autoFadeDelay = prefersReduced
      ? AUTO_FADE_REDUCED_DELAY_MS
      : AUTO_FADE_DELAY_MS;

    const autoTimer = window.setTimeout(() => {
      dismiss();
    }, autoFadeDelay);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dismiss();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(autoTimer);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, dismiss]);

  if (!open) {
    return null;
  }

  const rootClassName = [
    styles.overlay,
    variant === 'full' || variant === 'mobile' ? styles.overlayViewport : '',
    variant === 'full' ? styles.overlayFull : '',
    exiting ? styles.overlayExiting : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={rootClassName}
      role="dialog"
      aria-modal="true"
      aria-label="FLOW Money Tracker launch intro"
    >
      {/* Ambient aura */}
      <div className={styles.auraLayer} aria-hidden="true">
        <span className={styles.auraOrbYellow} />
        <span className={styles.auraOrbBlue} />
      </div>

      {/* Top Skip Row */}
      <div className={styles.topBar}>
        <button
          type="button"
          className={styles.skipBtn}
          onClick={dismiss}
          aria-label="Skip intro"
        >
          <span>Skip</span>
        </button>
      </div>

      {/* BAND 1: Dedicated Swim & Mascot Arena (strictly above typography — ZERO overlap!) */}
      <div className={styles.swimBand}>
        <div className={styles.sideBubblesLayer} aria-hidden="true">
          {SIDE_BUBBLES.map((b) => (
            <span key={b.id} className={[styles.bubble, b.className].join(' ')}>
              <WaterBubbleSvg />
            </span>
          ))}
        </div>

        <span className={styles.settleHalo} aria-hidden="true" />
        <span className={styles.settleRipple} aria-hidden="true" />

        {/* Stage 1: Lively multi-crest swimming 3D Flow Coach */}
        <div className={styles.swimmerLayer} aria-hidden="true">
          <div className={styles.swimmerPitch}>
            <img
              src="/mascots/flow-3d-coach.png"
              alt=""
              className={styles.mascotImg}
              loading="eager"
              decoding="async"
            />
          </div>
        </div>

        {/* Stage 3: Settled floating 3D Happy Flow */}
        <div className={styles.happyMascotLayer}>
          <div className={styles.happyFloatInner}>
            <img
              src="/mascots/flow-3d-happy.png"
              alt="Happy Flow mascot welcoming you to FLOW Money Tracker"
              className={styles.mascotImg}
              loading="eager"
              decoding="async"
            />
          </div>
        </div>

        <span className={styles.podiumShadow} aria-hidden="true" />
      </div>

      {/* BAND 2: Protected Typography & CTA Zone (100% overlap-free!) */}
      <div className={styles.textBand}>
        <div className={styles.brandWordmarkRow}>
          <img src="/logo.png" alt="" className={styles.brandLogoMark} width={34} height={34} />
          <span className={styles.wordmark}>FLOW</span>
        </div>
        <span className={styles.subtitle}>Money Tracker</span>
        <p className={styles.tagline}>
          Where, when, and how your money flows
        </p>

        <div className={styles.enterBtnWrap}>
          <button type="button" className={styles.enterBtn} onClick={dismiss}>
            <span>{ctaLabel}</span>
            <ArrowRight size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* BAND 3: Dedicated Fluid Ocean Waves + 6 3D-Spinning ₱ Money Coins + Credit */}
      <div className={styles.waveBand}>
        <div className={styles.waveStage} aria-hidden="true">
          <div className={styles.waveBackWrap}>
            <svg viewBox="0 0 1200 220" preserveAspectRatio="none" className={styles.waveSvg}>
              <path
                d="M0 96 C150 42 300 148 450 96 C600 44 750 148 900 96 C1050 44 1125 122 1200 96 L1200 220 L0 220 Z"
                className={styles.waveBackFill}
              />
            </svg>
          </div>

          <div className={styles.waveMidWrap}>
            <svg viewBox="0 0 1200 220" preserveAspectRatio="none" className={styles.waveSvg}>
              <path
                d="M0 108 C170 154 320 56 500 104 C680 152 840 58 1020 106 C1110 132 1160 116 1200 108 L1200 220 L0 220 Z"
                className={styles.waveMidFill}
              />
            </svg>
          </div>

          <div className={styles.waveFrontWrap}>
            <svg viewBox="0 0 1200 200" preserveAspectRatio="none" className={styles.waveSvg}>
              <path
                d="M0 104 C160 66 320 146 480 104 C640 62 800 146 960 104 C1080 74 1140 120 1200 104 L1200 200 L0 200 Z"
                className={styles.waveFrontFill}
              />
              <path
                d="M0 104 C160 66 320 146 480 104 C640 62 800 146 960 104 C1080 74 1140 120 1200 104"
                className={styles.waveCrestInk}
              />
            </svg>
          </div>
        </div>

        {/* 6 Animated 3D-Spinning ₱ Money Coins arcing cleanly along Band 3's wave crest */}
        <div className={styles.coinsLayer} aria-hidden="true">
          {SPINNING_COINS.map((coin) => (
            <span key={coin.id} className={[styles.coinArc, coin.className].join(' ')}>
              <span className={styles.coinSpin}>
                <PesoCoinSvg />
              </span>
            </span>
          ))}
        </div>

        {/* Refined Bottom Credit Badge */}
        <footer className={styles.footerCredit}>
          <div className={styles.creditBadge}>
            <span className={styles.creditDot} aria-hidden="true" />
            <span>
              Developed by{' '}
              <strong className={styles.creditAuthor}>Raian Lee D. Vallejo</strong>
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
