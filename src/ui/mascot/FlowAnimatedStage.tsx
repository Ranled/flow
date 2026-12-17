import { useCallback, useEffect, useRef, useState } from 'react';
import { webHaptics } from '../../adapters/web/webHaptics';
import { DEFAULT_SUIT_ID, SUIT_CATALOG } from '../../core/constants';
import { mapReactionToSuit, type FlowReaction } from '../../core/flowAiEngine';
import { useFlowStore } from '../../state/useFlowStore';
import { FlowLiveCharacter, type FlowExpression } from './FlowLiveCharacter';
import styles from './FlowAnimatedStage.module.css';

const FALLBACK_MASCOT_URL = '/mascots/flow-coach-blazer.jpg';

const REACTION_LABELS: Record<FlowReaction, string> = {
  thinking: 'Thinking',
  analyst: 'Analyst',
  happy: 'Happy',
  coach: 'Coach',
  careful: 'Careful',
  curious: 'Curious',
  excited: 'Excited',
};

const EXPRESSION_LABELS: Record<FlowExpression, string> = {
  smile: 'Smile',
  curious: 'Curious',
  thinking: 'Thinking',
  sad: 'Sad',
  angry: 'Angry',
  surprised: 'Surprised',
};

const EXPRESSION_CAPTIONS: Record<FlowExpression, string> = {
  smile: 'Steady rhythm across your wallets and goals.',
  curious: 'Ready whenever you want to check spending, shops, or goals.',
  thinking: 'Reading your live ledger and checking every number.',
  sad: 'Watching tight margins closely so we can steady the pace.',
  angry: 'Heads up — guard that budget cap before overspending slips past.',
  surprised: 'Big movement on the ledger! Worth a closer look right now.',
};

const REACTION_CAPTIONS: Record<FlowReaction, string> = {
  curious: 'Ready whenever you want to check spending, shops, or goals.',
  thinking: 'Reading your live ledger and checking every number.',
  happy: 'Steady rhythm across your wallets and goals.',
  excited: 'Strong momentum worth noticing on your ledger.',
  analyst: 'Mapping category shares, pace, and clean comparisons.',
  coach: 'Calm, practical options tailored to your real balances.',
  careful: 'Watching close margins so nothing catches you off guard.',
};

const EXPRESSION_CYCLE: readonly FlowExpression[] = [
  'smile',
  'curious',
  'thinking',
  'sad',
  'angry',
  'surprised',
];

const EXPRESSION_PILLS: readonly { id: FlowExpression; label: string }[] = [
  { id: 'smile', label: 'Smile' },
  { id: 'curious', label: 'Curious' },
  { id: 'thinking', label: 'Thinking' },
  { id: 'sad', label: 'Sad' },
  { id: 'angry', label: 'Angry' },
  { id: 'surprised', label: 'Surprised' },
];

export function mapReactionToExpression(reaction: FlowReaction): FlowExpression {
  switch (reaction) {
    case 'happy':
    case 'excited':
      return 'smile';
    case 'thinking':
    case 'analyst':
      return 'thinking';
    case 'careful':
      return 'sad';
    case 'coach':
      return 'smile';
    case 'curious':
    default:
      return 'curious';
  }
}

export function mapExpressionToReaction(expression: FlowExpression): FlowReaction {
  switch (expression) {
    case 'smile':
      return 'happy';
    case 'thinking':
      return 'thinking';
    case 'sad':
    case 'angry':
      return 'careful';
    case 'surprised':
      return 'excited';
    case 'curious':
    default:
      return 'curious';
  }
}

export interface FlowAnimatedStageProps {
  reaction: FlowReaction;
  /** Optional explicit live facial expression override (e.g. angry/surprised from chat intent). */
  expression?: FlowExpression;
  isTyping?: boolean;
  caption?: string;
  compact?: boolean;
  onReactionChange?: (reaction: FlowReaction) => void;
  onExpressionChange?: (expression: FlowExpression) => void;
  onPoke?: (nextReaction: FlowReaction) => void;
  className?: string;
}

export function FlowAnimatedStage({
  reaction,
  expression,
  isTyping = false,
  caption,
  compact = false,
  onReactionChange,
  onExpressionChange,
  onPoke,
  className,
}: FlowAnimatedStageProps) {
  const boopMascot = useFlowStore((s) => s.boopMascot);

  const [displayMode, setDisplayMode] = useState<'live' | '3d'>('live');
  const [uncontrolledExpression, setUncontrolledExpression] = useState<FlowExpression | null>(null);
  const [poking, setPoking] = useState(false);
  const [pokeSeq, setPokeSeq] = useState(0);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const pokeTimerRef = useRef<number | null>(null);
  const prevReactionRef = useRef<FlowReaction>(reaction);

  useEffect(() => {
    if (prevReactionRef.current !== reaction) {
      prevReactionRef.current = reaction;
      setUncontrolledExpression(null);
    }
  }, [reaction]);

  useEffect(() => {
    return () => {
      if (pokeTimerRef.current !== null) {
        window.clearTimeout(pokeTimerRef.current);
      }
    };
  }, []);

  const activeExpression: FlowExpression =
    expression ?? uncontrolledExpression ?? mapReactionToExpression(reaction);

  const suitId = mapReactionToSuit(reaction);
  const suit = SUIT_CATALOG[suitId] ?? SUIT_CATALOG[DEFAULT_SUIT_ID];
  const primarySrc = suit.imageUrl;
  const useFallback = Boolean(failedSrcs[primarySrc]);
  const activeSrc = useFallback ? FALLBACK_MASCOT_URL : primarySrc;

  const triggerPokeAnimation = useCallback(() => {
    setPoking(false);
    window.requestAnimationFrame(() => {
      setPoking(true);
    });
    if (pokeTimerRef.current !== null) {
      window.clearTimeout(pokeTimerRef.current);
    }
    pokeTimerRef.current = window.setTimeout(() => {
      setPoking(false);
    }, 450);
    setPokeSeq((n) => n + 1);
  }, []);

  const handlePoke = useCallback(() => {
    webHaptics.light();
    boopMascot();
    triggerPokeAnimation();

    const currentIndex = EXPRESSION_CYCLE.indexOf(activeExpression);
    const nextExpression =
      EXPRESSION_CYCLE[(currentIndex + 1) % EXPRESSION_CYCLE.length] ?? 'smile';
    const nextReaction = mapExpressionToReaction(nextExpression);

    if (expression === undefined) {
      setUncontrolledExpression(nextExpression);
    }
    onExpressionChange?.(nextExpression);
    onReactionChange?.(nextReaction);
    onPoke?.(nextReaction);
  }, [
    activeExpression,
    boopMascot,
    expression,
    onExpressionChange,
    onPoke,
    onReactionChange,
    triggerPokeAnimation,
  ]);

  const handleSelectExpression = useCallback(
    (nextExpression: FlowExpression) => {
      webHaptics.light();
      triggerPokeAnimation();
      const nextReaction = mapExpressionToReaction(nextExpression);
      if (expression === undefined) {
        setUncontrolledExpression(nextExpression);
      }
      onExpressionChange?.(nextExpression);
      onReactionChange?.(nextReaction);
    },
    [expression, onExpressionChange, onReactionChange, triggerPokeAnimation],
  );

  const displayCaption =
    caption ??
    (isTyping && activeExpression !== 'thinking'
      ? 'Listening as you type your question.'
      : displayMode === 'live'
        ? EXPRESSION_CAPTIONS[activeExpression]
        : REACTION_CAPTIONS[reaction]);

  const isLive = displayMode === 'live';
  const showThoughtBubbles = !isLive && reaction === 'thinking';
  const showJoyAccents = !isLive && (reaction === 'happy' || reaction === 'excited');
  const showAnalystRing = !isLive && reaction === 'analyst';
  const showCarefulSweat = !isLive && reaction === 'careful';
  const typingPerkActive = isTyping && activeExpression !== 'thinking';

  const badgeLabel = isLive
    ? EXPRESSION_LABELS[activeExpression]
    : REACTION_LABELS[reaction];
  const badgeDotClass = isLive
    ? styles[`dot_expr_${activeExpression}`]
    : styles[`dot_${reaction}`];

  return (
    <section
      className={[styles.stageCard, compact ? styles.compact : '', className]
        .filter(Boolean)
        .join(' ')}
      aria-label="Animated Flow companion stage"
    >
      <div className={styles.stageHero}>
        <button
          type="button"
          className={[styles.mascotButton, isLive ? styles.mascotButtonLive : '']
            .filter(Boolean)
            .join(' ')}
          onClick={handlePoke}
          aria-label={`Tap Flow (${badgeLabel} expression) to poke and cycle expression`}
          title="Tap Flow to poke"
        >
          {showAnalystRing ? (
            <svg
              className={styles.focusRingSvg}
              viewBox="0 0 88 88"
              aria-hidden="true"
            >
              <circle cx="44" cy="44" r="39" className={styles.focusRingOuter} />
              <circle cx="44" cy="44" r="31" className={styles.focusRingInner} />
            </svg>
          ) : null}

          {pokeSeq > 0 ? (
            <span key={pokeSeq} className={styles.pokeRipple} aria-hidden="true" />
          ) : null}

          <span className={styles.podiumShadow} aria-hidden="true" />

          {isLive ? (
            <span
              className={[
                styles.typingLayer,
                typingPerkActive ? styles.typingActive : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <FlowLiveCharacter
                expression={activeExpression}
                size={compact ? 80 : 90}
                interactive={false}
                pokeSignal={pokeSeq}
                className={styles.liveCharFill}
              />
            </span>
          ) : (
            <span
              className={[styles.pokeLayer, poking ? styles.poking : '']
                .filter(Boolean)
                .join(' ')}
            >
              <span
                className={[
                  styles.typingLayer,
                  typingPerkActive ? styles.typingActive : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <span
                  className={[styles.reactionLayer, styles[`reaction_${reaction}`]]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <img
                    src={activeSrc}
                    alt={`Flow feeling ${REACTION_LABELS[reaction].toLowerCase()}`}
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
            </span>
          )}

          {/* 3D-mode Reaction-specific animated SVG accents */}
          {showThoughtBubbles ? (
            <span className={styles.accentLayer} aria-hidden="true">
              <svg className={styles.thoughtSvg} viewBox="0 0 84 84">
                <circle
                  cx="62"
                  cy="28"
                  r="2.6"
                  className={[styles.thoughtBubble, styles.thoughtB1].join(' ')}
                />
                <circle
                  cx="69"
                  cy="19"
                  r="3.8"
                  className={[styles.thoughtBubble, styles.thoughtB2].join(' ')}
                />
                <circle
                  cx="75"
                  cy="9"
                  r="5.2"
                  className={[styles.thoughtBubble, styles.thoughtB3].join(' ')}
                />
              </svg>
            </span>
          ) : null}

          {showJoyAccents ? (
            <span
              className={[
                styles.accentLayer,
                reaction === 'excited' ? styles.excitedAccent : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-hidden="true"
            >
              <svg className={styles.joySvg} viewBox="0 0 84 84">
                <path
                  d="M15 11 C15 11 19 16.5 19 19.2 C19 21.4 17.2 23 15 23 C12.8 23 11 21.4 11 19.2 C11 16.5 15 11 15 11 Z"
                  className={[styles.joyDroplet, styles.joyA1].join(' ')}
                />
                <g className={[styles.joyCoin, styles.joyA2].join(' ')}>
                  <circle cx="68" cy="18" r="4.6" />
                  <circle cx="68" cy="18" r="2.1" fill="none" />
                </g>
                <path
                  d="M73 25 C73 25 76 29 76 31 C76 32.7 74.7 34 73 34 C71.3 34 70 32.7 70 31 C70 29 73 25 73 25 Z"
                  className={[styles.joyDroplet, styles.joyA3].join(' ')}
                />
              </svg>
            </span>
          ) : null}

          {showCarefulSweat ? (
            <span className={styles.accentLayer} aria-hidden="true">
              <svg className={styles.sweatSvg} viewBox="0 0 18 24">
                <g className={styles.sweatDrop}>
                  <path d="M9 2 C9 2 15 10.5 15 15 C15 18.3 12.3 21 9 21 C5.7 21 3 18.3 3 15 C3 10.5 9 2 9 2 Z" />
                  <ellipse cx="7.2" cy="13.8" rx="1.4" ry="2.4" className={styles.sweatGlint} />
                </g>
              </svg>
            </span>
          ) : null}
        </button>

        <div className={styles.stageMeta}>
          <div className={styles.badgeRow}>
            <span className={styles.moodBadge} aria-live="polite">
              <span
                className={[styles.moodDot, badgeDotClass].filter(Boolean).join(' ')}
                aria-hidden="true"
              />
              <span>{badgeLabel}</span>
            </span>

            <div
              className={styles.modeToggle}
              role="group"
              aria-label="Switch between Live animated face and 3D plush"
            >
              <button
                type="button"
                className={[styles.modeBtn, isLive ? styles.modeBtnActive : '']
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={isLive}
                onClick={() => {
                  webHaptics.light();
                  setDisplayMode('live');
                }}
              >
                Live
              </button>
              <button
                type="button"
                className={[styles.modeBtn, !isLive ? styles.modeBtnActive : '']
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={!isLive}
                onClick={() => {
                  webHaptics.light();
                  setDisplayMode('3d');
                }}
              >
                3D
              </button>
            </div>
          </div>

          <p className={styles.caption}>{displayCaption}</p>
        </div>
      </div>

      {/* 6 Live Facial Expression Switcher Pills */}
      <div className={styles.pillRow} role="group" aria-label="Test Flow facial expressions">
        {EXPRESSION_PILLS.map((pill) => {
          const active = activeExpression === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              className={[
                styles.reactionPill,
                active ? styles.reactionPillActive : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-pressed={active}
              onClick={() => handleSelectExpression(pill.id)}
            >
              <span
                className={[
                  styles.pillDot,
                  styles[`dot_expr_${pill.id}`],
                  active ? styles.pillDotActive : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-hidden="true"
              />
              <span>{pill.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
