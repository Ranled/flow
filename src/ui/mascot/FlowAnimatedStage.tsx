import { useCallback, useEffect, useRef, useState } from 'react';
import { webHaptics } from '../../adapters/web/webHaptics';
import type { FlowReaction } from '../../core/flowAiEngine';
import { useFlowStore } from '../../state/useFlowStore';
import { FlowLiveCharacter, type FlowExpression } from './FlowLiveCharacter';
import styles from './FlowAnimatedStage.module.css';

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

  const [uncontrolledExpression, setUncontrolledExpression] = useState<FlowExpression | null>(null);
  const [pokeSeq, setPokeSeq] = useState(0);
  const prevReactionRef = useRef<FlowReaction>(reaction);

  useEffect(() => {
    if (prevReactionRef.current !== reaction) {
      prevReactionRef.current = reaction;
      setUncontrolledExpression(null);
    }
  }, [reaction]);

  const activeExpression: FlowExpression =
    expression ?? uncontrolledExpression ?? mapReactionToExpression(reaction);

  const triggerPokeAnimation = useCallback(() => {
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
      : EXPRESSION_CAPTIONS[activeExpression]);

  const typingPerkActive = isTyping && activeExpression !== 'thinking';
  const badgeLabel = EXPRESSION_LABELS[activeExpression];
  const badgeDotClass = styles[`dot_expr_${activeExpression}`];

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
          className={[styles.mascotButton, styles.mascotButtonLive].join(' ')}
          onClick={handlePoke}
          aria-label={`Tap Flow (${badgeLabel} expression) to poke and cycle expression`}
          title="Tap Flow to poke"
        >
          {pokeSeq > 0 ? (
            <span key={pokeSeq} className={styles.pokeRipple} aria-hidden="true" />
          ) : null}

          <span className={styles.podiumShadow} aria-hidden="true" />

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
