import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getAppHomePath } from '../../core/appEnv';
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  EyeOff,
  MessageCircle,
  Sparkles,
  Zap,
  type LucideProps,
} from 'lucide-react';
import { webHaptics } from '../../adapters/web/webHaptics';
import { DEFAULT_SUIT_ID, SUIT_CATALOG } from '../../core/constants';
import { mapReactionToSuit, type FlowReaction } from '../../core/flowAiEngine';
import styles from './FlowSpotlightTour.module.css';

const FALLBACK_MASCOT_URL = '/mascots/flow-coach-blazer.jpg';

const PRELOAD_MASCOT_URLS = [
  SUIT_CATALOG['3d-peeking'].imageUrl,
  SUIT_CATALOG['3d-coach'].imageUrl,
  SUIT_CATALOG['3d-happy'].imageUrl,
  SUIT_CATALOG['3d-focused'].imageUrl,
];

type TourReaction = Exclude<FlowReaction, 'thinking'>;

interface TourStep {
  id: string;
  target: string | null;
  title: string;
  reaction: TourReaction;
  hint: string;
  copy: string;
  hintIcon: ComponentType<LucideProps>;
  padX: number;
  padY: number;
  radius: number;
  scrollToView?: boolean;
}

const TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'workspace-switcher',
    target: 'workspace-switcher',
    title: 'Personal & multiple businesses',
    reaction: 'curious',
    hint: 'Tap Personal or Business',
    copy: 'Keep personal life and each shop or business strictly separate. Switch businesses or add a new one anytime.',
    hintIcon: ArrowLeftRight,
    padX: 6,
    padY: 5,
    radius: 16,
  },
  {
    id: 'quick-actions',
    target: 'quick-actions',
    title: 'Fast 4-tap actions',
    reaction: 'coach',
    hint: 'Tap + Add or Summary',
    copy: 'Log where, when, and how in seconds, transfer between wallets, record income, or jump straight into Select-to-Summary.',
    hintIcon: Zap,
    padX: 10,
    padY: 9,
    radius: 22,
    scrollToView: true,
  },
  {
    id: 'peeking-flow',
    target: 'peeking-flow',
    title: 'Talk with Flow AI',
    reaction: 'happy',
    hint: 'Tap Flow or Ask Flow',
    copy: 'Poke Flow for live tips or tap Ask Flow to ask questions about your spending, shops, savings examples, and affordability.',
    hintIcon: MessageCircle,
    padX: 6,
    padY: 6,
    radius: 22,
    scrollToView: true,
  },
  {
    id: 'privacy-toggle',
    target: 'privacy-toggle',
    title: 'Screenshot Privacy Shield',
    reaction: 'careful',
    hint: 'Tap Eye icon',
    copy: 'Blur exact peso amounts in one tap so your summaries and wallet screens are safe to screenshot and share.',
    hintIcon: EyeOff,
    padX: 6,
    padY: 6,
    radius: 16,
  },
  {
    id: 'bottom-dock',
    target: 'bottom-dock',
    title: 'Navigate every screen',
    reaction: 'analyst',
    hint: 'Activity · + · Wallets · Stats',
    copy: 'Select logs in Activity to create titled summaries, manage tactile Wallets, view Statistics charts, or switch to Monochrome in Settings.',
    hintIcon: Compass,
    padX: 4,
    padY: 4,
    radius: 20,
  },
  {
    id: 'ready',
    target: null,
    title: 'You are ready to flow',
    reaction: 'excited',
    hint: 'Developed by Raian Lee D. Vallejo',
    copy: 'Start logging, customize expense titles in Summary, or replay this guide anytime from Settings.',
    hintIcon: Sparkles,
    padX: 0,
    padY: 0,
    radius: 24,
  },
];

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: number;
}

interface OverlayBounds {
  width: number;
  height: number;
}

interface CardLayout {
  top: number;
  left: number;
  width: number;
  placement: 'below' | 'above' | 'center';
  caretLeft: number | null;
}

export interface FlowSpotlightTourProps {
  active: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

function findTourRoot(overlayEl: HTMLElement): HTMLElement | Document {
  const explicitRoot = overlayEl.closest<HTMLElement>('[data-tour-root]');
  if (explicitRoot) return explicitRoot;
  if (overlayEl.parentElement) return overlayEl.parentElement;
  return document;
}

function findVisibleTarget(
  root: HTMLElement | Document,
  targetKey: string,
): HTMLElement | null {
  const selector = `[data-tour="${targetKey}"]`;
  const scopedMatches = root.querySelectorAll<HTMLElement>(selector);
  for (const el of scopedMatches) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }
  if (root !== document) {
    const docMatches = document.querySelectorAll<HTMLElement>(selector);
    for (const el of docMatches) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return el;
      }
    }
  }
  return null;
}

function findInnerScroller(
  targetEl: HTMLElement,
  boundary: HTMLElement | Document,
): HTMLElement | null {
  let current = targetEl.parentElement;
  while (current && current !== boundary && current !== document.body) {
    const style = window.getComputedStyle(current);
    const overflowY = style.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      current.scrollHeight > current.clientHeight + 2
    ) {
      return current;
    }
    current = current.parentElement;
  }
  return null;
}

function scrollTargetIntoView(
  targetEl: HTMLElement,
  overlayEl: HTMLElement,
  root: HTMLElement | Document,
  step: TourStep,
): void {
  const innerScroller = findInnerScroller(targetEl, root);
  if (innerScroller) {
    if (!step.scrollToView) {
      if (step.id === 'workspace-switcher' && innerScroller.scrollTop > 12) {
        innerScroller.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    const scrollerRect = innerScroller.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const offsetWithinScroller =
      innerScroller.scrollTop + (targetRect.top - scrollerRect.top);
    const desiredOffset =
      step.id === 'peeking-flow'
        ? Math.max(0, offsetWithinScroller - scrollerRect.height * 0.24)
        : Math.max(
            0,
            offsetWithinScroller - (scrollerRect.height - targetRect.height) / 2,
          );

    if (Math.abs(desiredOffset - innerScroller.scrollTop) > 8) {
      innerScroller.scrollTo({ top: desiredOffset, behavior: 'smooth' });
    }
    return;
  }

  const overlayRect = overlayEl.getBoundingClientRect();
  const targetRect = targetEl.getBoundingClientRect();
  const clipped =
    targetRect.top < overlayRect.top + 12 ||
    targetRect.bottom > overlayRect.bottom - 12;

  if (step.scrollToView || clipped) {
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
  }
}

function measureSpotlightRect(
  targetEl: HTMLElement,
  overlayEl: HTMLElement,
  step: TourStep,
): SpotlightRect {
  const overlayRect = overlayEl.getBoundingClientRect();
  const targetRect = targetEl.getBoundingClientRect();
  const edgeInset = 4;

  const rawTop = targetRect.top - overlayRect.top;
  const rawLeft = targetRect.left - overlayRect.left;

  const left = Math.max(edgeInset, rawLeft - step.padX);
  const top = Math.max(edgeInset, rawTop - step.padY);
  const right = Math.min(
    overlayRect.width - edgeInset,
    rawLeft + targetRect.width + step.padX,
  );
  const bottom = Math.min(
    overlayRect.height - edgeInset,
    rawTop + targetRect.height + step.padY,
  );

  return {
    top: Math.round(top),
    left: Math.round(left),
    width: Math.max(24, Math.round(right - left)),
    height: Math.max(24, Math.round(bottom - top)),
    radius: step.radius,
  };
}

function computeCardLayout(
  bounds: OverlayBounds,
  spotlight: SpotlightRect | null,
  cardHeight: number,
  isCelebration: boolean,
): CardLayout {
  const marginX = 12;
  const marginY = 12;
  const gap = 14;
  const maxCardW = isCelebration ? 336 : 352;
  const width = Math.max(240, Math.min(maxCardW, Math.round(bounds.width - marginX * 2)));

  if (isCelebration || !spotlight) {
    const left = Math.max(marginX, Math.round((bounds.width - width) / 2));
    const top = Math.max(marginY, Math.round((bounds.height - cardHeight) / 2));
    return {
      top,
      left,
      width,
      placement: 'center',
      caretLeft: null,
    };
  }

  const targetCenterX = spotlight.left + spotlight.width / 2;
  const left =
    bounds.width <= 440
      ? Math.round((bounds.width - width) / 2)
      : Math.round(
          Math.max(16, Math.min(targetCenterX - width / 2, bounds.width - width - 16)),
        );

  const targetCenterY = spotlight.top + spotlight.height / 2;
  const spaceBelow = bounds.height - (spotlight.top + spotlight.height) - marginY - gap;
  const spaceAbove = spotlight.top - marginY - gap;

  let placement: 'below' | 'above';
  if (targetCenterY <= bounds.height * 0.5) {
    placement = spaceBelow >= cardHeight || spaceBelow >= spaceAbove ? 'below' : 'above';
  } else {
    placement = spaceAbove >= cardHeight || spaceAbove >= spaceBelow ? 'above' : 'below';
  }

  const rawTop =
    placement === 'below'
      ? spotlight.top + spotlight.height + gap
      : spotlight.top - cardHeight - gap;

  const top = Math.round(
    Math.max(marginY, Math.min(rawTop, bounds.height - cardHeight - marginY)),
  );

  const caretLeft = Math.round(
    Math.max(26, Math.min(targetCenterX - left, width - 26)),
  );

  return {
    top,
    left,
    width,
    placement,
    caretLeft,
  };
}

export function FlowSpotlightTour({
  active,
  onComplete,
  onSkip,
}: FlowSpotlightTourProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const [stepIndex, setStepIndex] = useState(0);
  const [spotlight, setSpotlight] = useState<SpotlightRect | null>(null);
  const [overlayBounds, setOverlayBounds] = useState<OverlayBounds>({
    width: 376,
    height: 700,
  });
  const [cardHeight, setCardHeight] = useState(208);
  const [transitionReady, setTransitionReady] = useState(false);
  const [poking, setPoking] = useState(false);
  const [pokeSeq, setPokeSeq] = useState(0);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const pokeTimerRef = useRef<number | null>(null);
  const wasActiveRef = useRef(false);

  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === TOUR_STEPS.length - 1;
  const isCelebration = step.target === null;

  // Reset step, preload 3D mascot PNGs, and navigate to '/' when tour activates
  useEffect(() => {
    if (active && !wasActiveRef.current) {
      setStepIndex(0);
      setSpotlight(null);
      setTransitionReady(false);

      for (const src of PRELOAD_MASCOT_URLS) {
        const img = new Image();
        img.src = src;
      }

      const homePath = getAppHomePath();
      if (location.pathname !== homePath) {
        navigate(homePath);
      }
    }
    wasActiveRef.current = active;
  }, [active, location.pathname, navigate]);

  // Cleanup poke timer
  useEffect(() => {
    return () => {
      if (pokeTimerRef.current !== null) {
        window.clearTimeout(pokeTimerRef.current);
      }
    };
  }, []);

  // Enable smooth CSS gliding after initial paint snaps into position
  useEffect(() => {
    if (!active) {
      setTransitionReady(false);
      return;
    }
    let frame2: number | null = null;
    const frame1 = window.requestAnimationFrame(() => {
      frame2 = window.requestAnimationFrame(() => {
        setTransitionReady(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(frame1);
      if (frame2 !== null) {
        window.cancelAnimationFrame(frame2);
      }
    };
  }, [active]);

  // Measure target rect before paint, smoothly scroll into view, and track resize/scroll updates
  useLayoutEffect(() => {
    if (!active) return;

    const overlayEl = overlayRef.current;
    if (!overlayEl) return;

    const root = findTourRoot(overlayEl);
    let rafId: number | null = null;
    let settleFrameId: number | null = null;
    let cancelled = false;

    const updateBoundsAndTarget = () => {
      if (cancelled || !overlayRef.current) return;
      const el = overlayRef.current;
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setOverlayBounds((prev) =>
          Math.abs(prev.width - rect.width) > 0.5 ||
          Math.abs(prev.height - rect.height) > 0.5
            ? { width: rect.width, height: rect.height }
            : prev,
        );
      }

      if (!step.target) {
        setSpotlight(null);
        return;
      }

      const targetEl = findVisibleTarget(root, step.target);
      if (!targetEl) {
        setSpotlight(null);
        return;
      }

      const nextRect = measureSpotlightRect(targetEl, el, step);
      setSpotlight((prev) => {
        if (
          prev &&
          prev.top === nextRect.top &&
          prev.left === nextRect.left &&
          prev.width === nextRect.width &&
          prev.height === nextRect.height &&
          prev.radius === nextRect.radius
        ) {
          return prev;
        }
        return nextRect;
      });
    };

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updateBoundsAndTarget();
      });
    };

    // Scroll target cleanly into view on step entry
    if (step.target) {
      const initialTarget = findVisibleTarget(root, step.target);
      if (initialTarget) {
        scrollTargetIntoView(initialTarget, overlayEl, root, step);
      }
    }

    updateBoundsAndTarget();

    // Track route transition / smooth-scroll settle frames briefly (~440ms)
    const startTime = performance.now();
    const runSettleLoop = (now: number) => {
      if (cancelled) return;
      updateBoundsAndTarget();
      if (now - startTime < 440) {
        settleFrameId = window.requestAnimationFrame(runSettleLoop);
      }
    };
    settleFrameId = window.requestAnimationFrame(runSettleLoop);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            scheduleUpdate();
          })
        : null;

    resizeObserver?.observe(overlayEl);
    if (step.target) {
      const targetEl = findVisibleTarget(root, step.target);
      if (targetEl) {
        resizeObserver?.observe(targetEl);
      }
    }

    window.addEventListener('resize', scheduleUpdate, { passive: true });
    window.addEventListener('scroll', scheduleUpdate, { capture: true, passive: true });

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (settleFrameId !== null) window.cancelAnimationFrame(settleFrameId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('scroll', scheduleUpdate, { capture: true });
    };
  }, [active, location.pathname, step]);

  // Keep tooltip card height measured so ABOVE/CENTERED placement never clips
  useLayoutEffect(() => {
    if (!active) return;
    const cardEl = cardRef.current;
    if (!cardEl) return;

    const measureCard = () => {
      const nextH = cardEl.offsetHeight;
      if (nextH > 0) {
        setCardHeight((prev) => (Math.abs(prev - nextH) > 1 ? nextH : prev));
      }
    };

    measureCard();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measureCard);
    observer.observe(cardEl);
    return () => observer.disconnect();
  }, [active, stepIndex, overlayBounds.width]);

  // Focus card gently when tour activates without triggering viewport scroll
  useEffect(() => {
    if (!active) return;
    const id = window.requestAnimationFrame(() => {
      cardRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [active]);

  const handleBack = useCallback(() => {
    if (stepIndex <= 0) return;
    webHaptics.light();
    setStepIndex((idx) => Math.max(0, idx - 1));
  }, [stepIndex]);

  const handleNext = useCallback(() => {
    if (stepIndex >= TOUR_STEPS.length - 1) {
      webHaptics.medium();
      onComplete();
      return;
    }
    webHaptics.light();
    setStepIndex((idx) => Math.min(TOUR_STEPS.length - 1, idx + 1));
  }, [onComplete, stepIndex]);

  const handleSkip = useCallback(() => {
    webHaptics.light();
    onSkip();
  }, [onSkip]);

  const handleSelectStep = useCallback((index: number) => {
    webHaptics.light();
    setStepIndex(index);
  }, []);

  const handlePokeMascot = useCallback(() => {
    webHaptics.light();
    setPoking(false);
    window.requestAnimationFrame(() => {
      setPoking(true);
    });
    if (pokeTimerRef.current !== null) {
      window.clearTimeout(pokeTimerRef.current);
    }
    pokeTimerRef.current = window.setTimeout(() => {
      setPoking(false);
    }, 440);
    setPokeSeq((n) => n + 1);
  }, []);

  // Capture keyboard navigation (Escape, Left, Right) before global shortcuts
  useEffect(() => {
    if (!active) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        handleSkip();
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        event.stopPropagation();
        if (stepIndex < TOUR_STEPS.length - 1) {
          handleNext();
        }
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        event.stopPropagation();
        if (stepIndex > 0) {
          handleBack();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [active, handleBack, handleNext, handleSkip, stepIndex]);

  const cardLayout = useMemo(
    () =>
      computeCardLayout(
        overlayBounds,
        spotlight,
        cardHeight,
        isCelebration,
      ),
    [cardHeight, isCelebration, overlayBounds, spotlight],
  );

  if (!active) {
    return null;
  }

  const suitId = mapReactionToSuit(step.reaction);
  const suit = SUIT_CATALOG[suitId] ?? SUIT_CATALOG[DEFAULT_SUIT_ID];
  const primarySrc = suit.imageUrl;
  const useFallback = Boolean(failedSrcs[primarySrc]);
  const activeSrc = useFallback ? FALLBACK_MASCOT_URL : primarySrc;

  const HintIcon = step.hintIcon;
  const hasSpotlightCutout = !isCelebration && spotlight !== null;

  const showCuriousAccents = step.reaction === 'curious';
  const showJoyAccents = step.reaction === 'happy' || step.reaction === 'excited';
  const showCarefulSweat = step.reaction === 'careful';
  const showAnalystRing = step.reaction === 'analyst';

  return (
    <div
      ref={overlayRef}
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="FLOW interactive guide"
    >
      <div className={styles.clickShield} aria-hidden="true" />

      {hasSpotlightCutout ? (
        <div
          className={[
            styles.spotlight,
            transitionReady ? styles.spotlightAnimated : '',
          ]
            .filter(Boolean)
            .join(' ')}
          style={{
            top: `${spotlight.top}px`,
            left: `${spotlight.left}px`,
            width: `${spotlight.width}px`,
            height: `${spotlight.height}px`,
            borderRadius: `${spotlight.radius}px`,
          }}
          aria-hidden="true"
        />
      ) : (
        <div className={styles.backdropFull} aria-hidden="true" />
      )}

      <div
        className={[
          styles.cardPositioner,
          transitionReady ? styles.cardPositionerAnimated : '',
        ]
          .filter(Boolean)
          .join(' ')}
        style={{
          top: `${cardLayout.top}px`,
          left: `${cardLayout.left}px`,
          width: `${cardLayout.width}px`,
        }}
      >
        <div
          ref={cardRef}
          tabIndex={-1}
          className={[
            styles.card,
            isCelebration ? styles.cardCelebration : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {cardLayout.caretLeft !== null && cardLayout.placement !== 'center' ? (
            <span
              className={[
                styles.caret,
                cardLayout.placement === 'below'
                  ? styles.caretTop
                  : styles.caretBottom,
              ].join(' ')}
              style={{ left: `${cardLayout.caretLeft}px` }}
              aria-hidden="true"
            />
          ) : null}

          <div
            key={step.id}
            className={[
              styles.stepContent,
              isCelebration ? styles.stepContentCentered : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <div
              className={[
                styles.heroRow,
                isCelebration ? styles.heroRowCentered : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <button
                type="button"
                className={[
                  styles.mascotButton,
                  isCelebration ? styles.mascotButtonLarge : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={handlePokeMascot}
                aria-label={`Tap Flow mascot (${step.reaction} reaction)`}
                title="Tap Flow"
              >
                {showAnalystRing ? (
                  <svg
                    className={styles.focusRingSvg}
                    viewBox="0 0 88 88"
                    aria-hidden="true"
                  >
                    <circle
                      cx="44"
                      cy="44"
                      r="39"
                      className={styles.focusRingOuter}
                    />
                    <circle
                      cx="44"
                      cy="44"
                      r="31"
                      className={styles.focusRingInner}
                    />
                  </svg>
                ) : null}

                {pokeSeq > 0 ? (
                  <span
                    key={pokeSeq}
                    className={styles.pokeRipple}
                    aria-hidden="true"
                  />
                ) : null}

                <span className={styles.podiumShadow} aria-hidden="true" />

                <span
                  className={[styles.pokeLayer, poking ? styles.poking : '']
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span
                    className={[
                      styles.reactionLayer,
                      styles[`reaction_${step.reaction}`],
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <img
                      src={activeSrc}
                      alt={`3D Flow mascot (${step.reaction})`}
                      className={[
                        styles.mascotImage,
                        useFallback ? styles.fallbackImage : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      draggable={false}
                      loading="eager"
                      decoding="async"
                      onError={() => {
                        if (!useFallback) {
                          setFailedSrcs((prev) => ({ ...prev, [primarySrc]: true }));
                        }
                      }}
                    />
                  </span>
                </span>

                {showCuriousAccents ? (
                  <span className={styles.accentLayer} aria-hidden="true">
                    <svg className={styles.curiousSvg} viewBox="0 0 84 84">
                      <circle
                        cx="66"
                        cy="22"
                        r="3"
                        className={[styles.curiousDot, styles.accentA1].join(' ')}
                      />
                      <circle
                        cx="74"
                        cy="13"
                        r="4.2"
                        className={[styles.curiousDot, styles.accentA2].join(' ')}
                      />
                    </svg>
                  </span>
                ) : null}

                {showJoyAccents ? (
                  <span
                    className={[
                      styles.accentLayer,
                      step.reaction === 'excited' ? styles.excitedAccent : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-hidden="true"
                  >
                    <svg className={styles.joySvg} viewBox="0 0 84 84">
                      <path
                        d="M15 12 C15 12 19 17.2 19 19.8 C19 22 17.2 23.6 15 23.6 C12.8 23.6 11 22 11 19.8 C11 17.2 15 12 15 12 Z"
                        className={[styles.joyDroplet, styles.accentA1].join(' ')}
                      />
                      <g className={[styles.joyCoin, styles.accentA2].join(' ')}>
                        <circle cx="68" cy="18" r="4.5" />
                        <circle cx="68" cy="18" r="2" fill="none" />
                      </g>
                      <path
                        d="M73 26 C73 26 76 30 76 32 C76 33.7 74.7 35 73 35 C71.3 35 70 33.7 70 32 C70 30 73 26 73 26 Z"
                        className={[styles.joyDroplet, styles.accentA3].join(' ')}
                      />
                    </svg>
                  </span>
                ) : null}

                {showCarefulSweat ? (
                  <span className={styles.accentLayer} aria-hidden="true">
                    <svg className={styles.sweatSvg} viewBox="0 0 18 24">
                      <g className={styles.sweatDrop}>
                        <path d="M9 2 C9 2 15 10.5 15 15 C15 18.3 12.3 21 9 21 C5.7 21 3 18.3 3 15 C3 10.5 9 2 9 2 Z" />
                        <ellipse
                          cx="7.2"
                          cy="13.8"
                          rx="1.4"
                          ry="2.4"
                          className={styles.sweatGlint}
                        />
                      </g>
                    </svg>
                  </span>
                ) : null}
              </button>

              <div
                className={[
                  styles.metaColumn,
                  isCelebration ? styles.metaColumnCentered : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <div
                  className={[
                    styles.topBar,
                    isCelebration ? styles.topBarCentered : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span className={styles.stepBadge}>
                    {stepIndex + 1} / {TOUR_STEPS.length}
                  </span>

                  {!isLastStep ? (
                    <button
                      type="button"
                      className={styles.skipBtn}
                      onClick={handleSkip}
                    >
                      Skip
                    </button>
                  ) : null}
                </div>

                <h2
                  className={[
                    styles.title,
                    isCelebration ? styles.titleCentered : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {step.title}
                </h2>

                <span
                  className={[
                    styles.hintPill,
                    isCelebration ? styles.hintPillCelebration : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <HintIcon
                    size={12}
                    strokeWidth={1.5}
                    className={styles.hintIcon}
                    aria-hidden="true"
                  />
                  <span className={styles.hintText}>{step.hint}</span>
                </span>
              </div>
            </div>

            <p
              className={[
                styles.bodyCopy,
                isCelebration ? styles.bodyCopyCentered : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {step.copy}
            </p>
          </div>

          <div className={styles.footer}>
            <div
              className={styles.dots}
              role="tablist"
              aria-label="Guide progress"
            >
              {TOUR_STEPS.map((item, idx) => {
                const isCurrent = idx === stepIndex;
                const isDone = idx < stepIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    aria-label={`Step ${idx + 1} of ${TOUR_STEPS.length}: ${item.title}`}
                    className={[
                      styles.dotBtn,
                      isCurrent ? styles.dotActive : '',
                      isDone ? styles.dotDone : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => handleSelectStep(idx)}
                  >
                    <span className={styles.dotPip} aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            <div className={styles.actions}>
              {!isFirstStep ? (
                <button
                  type="button"
                  className={styles.backBtn}
                  onClick={handleBack}
                >
                  <ChevronLeft size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>Back</span>
                </button>
              ) : null}

              <button
                type="button"
                className={styles.primaryBtn}
                onClick={handleNext}
              >
                <span>{isLastStep ? 'Done' : 'Next'}</span>
                {isLastStep ? (
                  <Check size={14} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <ChevronRight size={14} strokeWidth={1.5} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
