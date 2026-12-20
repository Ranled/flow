import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import styles from './VibrantMascotIntro.module.css';

export type VibrantMoodId = 'sunlit-wave' | 'tangerine-burst';
export type MascotPoseId = 'happy' | 'coach';

export interface VibrantMascotIntroProps {
  playKey: number;
  loop?: boolean;
  speed?: number;
  mood?: VibrantMoodId;
  mascot?: MascotPoseId;
  paused?: boolean;
  ctaLabel?: string;
  onCtaClick?: () => void;
  onPhaseChange?: (phase: 1 | 2 | 3 | 4) => void;
}

const FLOATING_COINS = [
  { id: 'c1', className: styles.coinFloat1, size: 30 },
  { id: 'c2', className: styles.coinFloat2, size: 22 },
  { id: 'c3', className: styles.coinFloat3, size: 26 },
  { id: 'c4', className: styles.coinFloat4, size: 19 },
] as const;

function CrispPesoCoin({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      className={styles.coinSvg}
      aria-hidden="true"
    >
      <circle cx="18" cy="19.4" r="15" className={styles.coinRim} />
      <circle cx="18" cy="17.4" r="15" className={styles.coinFace} />
      <circle
        cx="18"
        cy="17.4"
        r="11.6"
        className={styles.coinInnerRing}
        strokeWidth="1.4"
        strokeDasharray="2.5 2"
      />
      <path
        d="M14.6 23.2V11.6H19.4C22.0 11.6 23.6 13.0 23.6 15.2C23.6 17.4 22.0 18.8 19.4 18.8H14.6M12.2 14.3H24.4M12.2 16.7H23.8"
        className={styles.coinGlyph}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function VibrantMascotIntro({
  playKey,
  loop = true,
  speed = 1,
  mood = 'sunlit-wave',
  mascot = 'happy',
  paused = false,
  ctaLabel = 'Start Flowing',
  onCtaClick,
  onPhaseChange,
}: VibrantMascotIntroProps) {
  const [cycle, setCycle] = useState(0);
  const totalMs = Math.round(9600 / speed);

  useEffect(() => {
    setCycle(0);
  }, [playKey, speed, loop, mood, mascot]);

  useEffect(() => {
    if (paused) return;

    onPhaseChange?.(1);
    const t2 = window.setTimeout(() => onPhaseChange?.(2), Math.round(850 / speed));
    const t3 = window.setTimeout(() => onPhaseChange?.(3), Math.round(1650 / speed));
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

  const instanceKey = `${playKey}-${cycle}-${mood}-${mascot}-${speed}`;
  const mascotSrc =
    mascot === 'coach' ? '/mascots/flow-3d-coach.png' : '/mascots/flow-3d-happy.png';

  return (
    <div
      key={instanceKey}
      className={[
        styles.stage,
        styles[`mood_${mood}`],
        paused ? styles.paused : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ '--intro-speed': String(speed) } as React.CSSProperties}
      aria-label="FLOW Offline Money Tracker vibrant mascot intro"
    >
      {/* Opening vibrant tide-wash sweep (Beat 1) */}
      <div className={styles.openingWaveSweep} aria-hidden="true" />

      {/* Warm sunlit radial glows & aesthetic floating orbs */}
      <div className={styles.sunGlowTop} aria-hidden="true" />
      <div className={styles.sunGlowMid} aria-hidden="true" />

      {/* Subtle floating sparkles */}
      <div className={styles.sparkleLayer} aria-hidden="true">
        <span className={[styles.sparkleDot, styles.sp1].join(' ')} />
        <span className={[styles.sparkleDot, styles.sp2].join(' ')} />
        <span className={[styles.sparkleDot, styles.sp3].join(' ')} />
        <span className={[styles.sparkleDot, styles.sp4].join(' ')} />
      </div>

      {/* UPPER SAFE ZONE: Mascot Arena + Typography */}
      <div className={styles.heroContent}>
        {/* Mascot Stage with orbiting ₱ coins */}
        <div className={styles.mascotArena}>
          <div className={styles.mascotHalo} aria-hidden="true" />
          <div className={styles.mascotRing} aria-hidden="true" />

          {/* Floating Philippine Peso Coins */}
          {FLOATING_COINS.map((coin) => (
            <span
              key={coin.id}
              className={[styles.coinOrbit, coin.className].join(' ')}
              aria-hidden="true"
            >
              <CrispPesoCoin size={coin.size} />
            </span>
          ))}

          {/* 3D FLOW Mascot */}
          <div className={styles.mascotPopWrap}>
            <div className={styles.mascotFloatWrap}>
              <img
                src={mascotSrc}
                alt="FLOW Mascot"
                className={styles.mascotImg}
                loading="eager"
                decoding="async"
              />
            </div>
          </div>

          <span className={styles.mascotShadow} aria-hidden="true" />
        </div>

        {/* Crisp Brand Typography */}
        <div className={styles.copyBlock}>
          <h2 className={styles.brandTitle}>
            FLOW<span className={styles.brandDot}>.</span>
          </h2>
          <p className={styles.brandSubtitle}>Offline Money Tracker</p>
          <p className={styles.brandTagline}>
            Track every peso, wallet, and flow — vibrant, private, and always yours.
          </p>
        </div>
      </div>

      {/* LOWER LIQUID WAVE SPLIT (Inspired by Reference #2: undulating white-bordered wave) */}
      <div className={styles.waveSplitLayer} aria-hidden="true">
        {/* Back Marigold Yellow Wave */}
        <div className={styles.waveBackTrack}>
          <svg
            viewBox="0 0 1200 260"
            preserveAspectRatio="none"
            className={styles.waveSvg}
          >
            <path
              d="M0 92 C160 36 320 144 480 88 C640 32 800 140 960 86 C1080 48 1140 96 1200 92 L1200 260 L0 260 Z"
              className={styles.waveBackFill}
            />
          </svg>
          <svg
            viewBox="0 0 1200 260"
            preserveAspectRatio="none"
            className={styles.waveSvg}
          >
            <path
              d="M0 92 C160 36 320 144 480 88 C640 32 800 140 960 86 C1080 48 1140 96 1200 92 L1200 260 L0 260 Z"
              className={styles.waveBackFill}
            />
          </svg>
        </div>

        {/* Front Vibrant Orange Wave + Signature Crisp Pure-White Dividing Wave Line */}
        <div className={styles.waveFrontTrack}>
          <svg
            viewBox="0 0 1200 260"
            preserveAspectRatio="none"
            className={styles.waveSvg}
          >
            <path
              d="M0 108 C170 158 330 52 510 104 C690 156 860 54 1040 104 C1120 126 1165 114 1200 108 L1200 260 L0 260 Z"
              className={styles.waveFrontFill}
            />
            <path
              d="M0 108 C170 158 330 52 510 104 C690 156 860 54 1040 104 C1120 126 1165 114 1200 108"
              className={styles.waveWhiteLine}
              fill="none"
            />
          </svg>
          <svg
            viewBox="0 0 1200 260"
            preserveAspectRatio="none"
            className={styles.waveSvg}
          >
            <path
              d="M0 108 C170 158 330 52 510 104 C690 156 860 54 1040 104 C1120 126 1165 114 1200 108 L1200 260 L0 260 Z"
              className={styles.waveFrontFill}
            />
            <path
              d="M0 108 C170 158 330 52 510 104 C690 156 860 54 1040 104 C1120 126 1165 114 1200 108"
              className={styles.waveWhiteLine}
              fill="none"
            />
          </svg>
        </div>
      </div>

      {/* Bottom CTA & Feature Pill inside the Vibrant Wave Zone */}
      <div className={styles.bottomWaveCta}>
        {onCtaClick ? (
          <button
            type="button"
            className={styles.ctaPill}
            onClick={onCtaClick}
            style={{ border: 'none', cursor: 'pointer', font: 'inherit' }}
          >
            <span>{ctaLabel}</span>
            <span className={styles.ctaIconBubble}>
              <ArrowRight size={13} strokeWidth={2.4} aria-hidden="true" />
            </span>
          </button>
        ) : (
          <div className={styles.ctaPill}>
            <span>{ctaLabel}</span>
            <span className={styles.ctaIconBubble}>
              <ArrowRight size={13} strokeWidth={2.4} aria-hidden="true" />
            </span>
          </div>
        )}
        <span className={styles.footerCaption}>
          Built and developed by Raian Lee D. Vallejo
        </span>
      </div>
    </div>
  );
}
