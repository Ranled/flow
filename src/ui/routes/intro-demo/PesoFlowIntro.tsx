import { useEffect, useState } from 'react';
import styles from './PesoFlowIntro.module.css';

export type IntroPaletteId = 'flow-obsidian' | 'peso-emerald' | 'pure-mono';
export type IntroLockupLayout = 'flow-sub' | 'money-flow-stack';

export interface PesoFlowIntroProps {
  /** Incrementing key to replay the animation from 0.00s */
  playKey: number;
  /** Whether the animation loops automatically like the reference GIF */
  loop?: boolean;
  /** Playback speed multiplier (0.75, 1, 1.25) */
  speed?: number;
  /** Visual color palette preset */
  palette?: IntroPaletteId;
  /** Wordmark lockup style */
  layout?: IntroLockupLayout;
  /** Pause / resume CSS animations */
  paused?: boolean;
  /** Callback fired when current phase changes (1..4) */
  onPhaseChange?: (phase: 1 | 2 | 3 | 4) => void;
}

/**
 * Pure 2D flat vector Philippine Peso (₱) Coin Emblem
 * Inspired by the Berryspider logo-reveal reference:
 * - Crisp solid vector silhouettes with negative-space ₱ knockout
 * - Main hero ₱ coin + 3 flowing satellite ₱ coins that cascade in a fluid arc
 * - Cleanly flips polarity from Dark+Gold/Accent -> Light+Obsidian Monochrome
 */
function PesoCoinEmblem() {
  return (
    <div className={styles.emblemWrap} aria-hidden="true">
      {/* Satellite flowing coins (animate out along a liquid wave arc in Beat 2, then tuck cleanly into lockup) */}
      <svg
        viewBox="0 0 120 120"
        className={styles.emblemSvg}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Satellite Coin 1 (top-left trailing coin) */}
        <g className={styles.coinSat1}>
          <circle cx="26" cy="34" r="13.5" className={styles.coinSatFill} />
          <circle cx="26" cy="34" r="10.2" className={styles.coinSatRing} />
          {/* Minimalist ₱ glyph */}
          <path
            d="M23.5 39.2V28.8H27.2C29.1 28.8 30.3 29.8 30.3 31.5C30.3 33.2 29.1 34.2 27.2 34.2H23.5M21.8 31.0H30.8M21.8 33.1H30.2"
            className={styles.coinSatGlyph}
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Satellite Coin 2 (bottom-left small coin) */}
        <g className={styles.coinSat2}>
          <circle cx="22" cy="84" r="10.5" className={styles.coinSatFill} />
          <circle cx="22" cy="84" r="7.8" className={styles.coinSatRing} />
          <path
            d="M20.2 88.0V80.0H23.0C24.4 80.0 25.3 80.8 25.3 82.1C25.3 83.4 24.4 84.2 23.0 84.2H20.2M18.9 81.8H25.7M18.9 83.4H25.2"
            className={styles.coinSatGlyph}
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Satellite Coin 3 (top-right crest coin) */}
        <g className={styles.coinSat3}>
          <circle cx="95" cy="28" r="11.5" className={styles.coinSatFill} />
          <circle cx="95" cy="28" r="8.6" className={styles.coinSatRing} />
          <path
            d="M93.0 32.3V23.7H96.0C97.5 23.7 98.5 24.6 98.5 26.0C98.5 27.4 97.5 28.3 96.0 28.3H93.0M91.6 25.6H99.0M91.6 27.4H98.4"
            className={styles.coinSatGlyph}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Flowing liquid wave ribbon connecting coins briefly in Beat 2 */}
        <path
          d="M18 74 C 34 52, 46 88, 62 62 C 78 36, 88 54, 102 36"
          className={styles.flowRibbon}
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Hero Philippine Peso Coin (centered at 60, 62) */}
        <g className={styles.heroCoinGroup}>
          {/* Stacked coin rim shadow (flat 2D offset disc for coin depth) */}
          <circle cx="60" cy="67" r="35" className={styles.heroCoinRim} />

          {/* Main flat coin body */}
          <circle cx="60" cy="61" r="35" className={styles.heroCoinBody} />

          {/* Crisp milled inner ring cutout */}
          <circle
            cx="60"
            cy="61"
            r="27.5"
            className={styles.heroCoinInnerRing}
            strokeWidth="2.4"
            strokeDasharray="4 3.4"
          />

          {/* Subtle flow-wave notch accent at bottom of coin */}
          <path
            d="M42 75.5 C 50 71.5, 56 79.5, 64 75.5 C 70 72.5, 74 74.5, 78 73.5"
            className={styles.heroCoinWave}
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Bold Geometric Philippine Peso (₱) Sign */}
          <g className={styles.heroPesoGlyph}>
            {/* Vertical stem + P bowl */}
            <path
              d="M52.5 74.5V46.5H63.5C69.6 46.5 73.4 50.0 73.4 55.2C73.4 60.4 69.6 63.9 63.5 63.9H52.5"
              strokeWidth="5.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Signature double horizontal bars of Philippine Peso ₱ */}
            <line x1="46.5" y1="53.0" x2="75.5" y2="53.0" strokeWidth="3.4" strokeLinecap="round" />
            <line x1="46.5" y1="58.6" x2="74.2" y2="58.6" strokeWidth="3.4" strokeLinecap="round" />
          </g>

          {/* Clean flat diagonal glint bar (sweeps across coin face in Beat 1/2) */}
          <g clipPath="url(#heroCoinClip)">
            <rect
              x="16"
              y="16"
              width="14"
              height="92"
              transform="rotate(24 60 61)"
              className={styles.heroCoinGlint}
            />
          </g>
        </g>

        <defs>
          <clipPath id="heroCoinClip">
            <circle cx="60" cy="61" r="35" />
          </clipPath>
        </defs>
      </svg>
    </div>
  );
}

export function PesoFlowIntro({
  playKey,
  loop = true,
  speed = 1,
  palette = 'flow-obsidian',
  layout = 'flow-sub',
  paused = false,
  onPhaseChange,
}: PesoFlowIntroProps) {
  const [cycle, setCycle] = useState(0);

  // Total duration of 1 full sequence (matches the ~7.0s reference pacing)
  const totalMs = Math.round(7000 / speed);

  useEffect(() => {
    setCycle(0);
  }, [playKey, speed, loop, palette, layout]);

  useEffect(() => {
    if (paused) return;

    onPhaseChange?.(1);
    const t2 = window.setTimeout(() => onPhaseChange?.(2), Math.round(950 / speed));
    const t3 = window.setTimeout(() => onPhaseChange?.(3), Math.round(1800 / speed));
    const t4 = window.setTimeout(() => onPhaseChange?.(4), Math.round(2550 / speed));

    let tLoop: number | undefined;
    if (loop) {
      tLoop = window.setTimeout(() => {
        setCycle((c) => c + 1);
      }, totalMs);
    }

    return () => {
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
      if (tLoop !== undefined) window.clearTimeout(tLoop);
    };
  }, [playKey, cycle, speed, loop, paused, totalMs, onPhaseChange]);

  const instanceKey = `${playKey}-${cycle}-${palette}-${layout}-${speed}`;

  return (
    <div
      key={instanceKey}
      className={[
        styles.stage,
        styles[`palette_${palette}`],
        paused ? styles.paused : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ '--intro-speed': String(speed) } as React.CSSProperties}
      aria-label="FLOW Money Flow Philippine Peso coin intro animation"
    >
      {/* Background Polarity Flip Layer (Dark Phase -> Light Phase) */}
      <div className={styles.bgLightFlip} aria-hidden="true" />

      {/* Centered Lockup Container */}
      <div className={styles.lockupAnchor}>
        {/* Coin Emblem (starts dead-center, then glides left into horizontal lockup) */}
        <div className={styles.emblemTrack}>
          <PesoCoinEmblem />
        </div>

        {/* Wordmark Mask (wipes in tone-on-tone in Beat 3, snaps to crisp ink in Beat 4) */}
        <div className={styles.wordmarkClip}>
          <div className={styles.wordmarkTrack}>
            {layout === 'money-flow-stack' ? (
              <div className={styles.stackedWordmark}>
                <span className={styles.titleLine}>MONEY</span>
                <span className={styles.titleLine}>FLOW</span>
                <span className={styles.subtitleLine}>Philippine Peso</span>
              </div>
            ) : (
              <div className={styles.heroWordmark}>
                <span className={styles.titleHero}>FLOW</span>
                <span className={styles.subtitleHero}>Money Flow</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
