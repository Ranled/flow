import { useCallback, useEffect, useRef, useState } from 'react';
import { VibrantMascotIntro } from '../routes/intro-demo/VibrantMascotIntro';
import styles from './FlowSplashIntro.module.css';

export const FLOW_INTRO_STORAGE_KEY = 'flow:intro-played:v2';
export const FLOW_INTRO_SESSION_KEY = FLOW_INTRO_STORAGE_KEY;
export const FLOW_INTRO_REPLAY_EVENT = 'flow:replay-intro';

const AUTO_FADE_DELAY_MS = 6800;
const AUTO_FADE_REDUCED_DELAY_MS = 3000;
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

export function FlowSplashIntro({
  open,
  onComplete,
  variant = 'phone',
  ctaLabel = 'Start Flowing',
}: FlowSplashIntroProps) {
  const [exiting, setExiting] = useState(false);
  const [playKey, setPlayKey] = useState(1);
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
    setPlayKey((k) => k + 1);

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
      if (event.key === 'Escape' || event.key === 'Enter') {
        dismiss();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(autoTimer);
      window.removeEventListener('keydown', handleKeyDown);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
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
      aria-label="FLOW welcome intro"
      style={{ padding: 0, overflow: 'hidden' }}
    >
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        <VibrantMascotIntro
          playKey={playKey}
          loop={false}
          speed={1}
          mood="sunlit-wave"
          mascot="happy"
          ctaLabel={ctaLabel}
          onCtaClick={dismiss}
        />
        <button
          type="button"
          onClick={dismiss}
          aria-label="Skip intro"
          style={{
            position: 'absolute',
            top: 'max(14px, env(safe-area-inset-top, 14px))',
            right: '16px',
            zIndex: 20,
            border: '1px solid rgba(255, 110, 26, 0.22)',
            background: 'rgba(255, 255, 255, 0.78)',
            color: '#9A3D0A',
            borderRadius: '999px',
            padding: '6px 14px',
            fontSize: '0.78rem',
            fontWeight: 600,
            cursor: 'pointer',
            backdropFilter: 'blur(8px)',
          }}
        >
          Skip
        </button>
      </div>
    </div>
  );
}
