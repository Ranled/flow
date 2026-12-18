import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Fish, Hand, MessageCircle, Sparkles } from 'lucide-react';
import { webHaptics } from '../../../adapters/web/webHaptics';
import { resolveAquariumView } from '../../../core/aquarium';
import {
  DEFAULT_FISH_COLOR,
  DEFAULT_SUIT_COLOR,
  FISH_COLOR_CATALOG,
  SUIT_CATALOG,
  SUIT_COLOR_CATALOG,
} from '../../../core/constants';
import { computeTotalBalance, getScopeLabel } from '../../../core/ledger';
import { computeMascotMood } from '../../../core/mascotEngine';
import type { FishColorId, MascotMood, SuitColorId, SuitId } from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { FlowCustomizerControls } from '../../mascot/FlowCustomizerControls';
import { FlowLiveCharacter, type FlowExpression } from '../../mascot/FlowLiveCharacter';
import styles from './MascotRoute.module.css';

const LIVE_EXPRESSIONS: Array<{
  id: FlowExpression;
  label: string;
  cue: string;
  line: string;
}> = [
  {
    id: 'smile',
    label: 'Smile',
    cue: 'Happy grin',
    line: 'Feeling buoyant — every steady habit keeps the tide calm.',
  },
  {
    id: 'curious',
    label: 'Curious',
    cue: 'Wide eyes',
    line: 'Move your pointer or tap an expression to see my face react live.',
  },
  {
    id: 'thinking',
    label: 'Thinking',
    cue: 'Deep focus',
    line: 'Reading balances, margins, and upcoming bills behind the scenes.',
  },
  {
    id: 'sad',
    label: 'Sad',
    cue: 'Droopy tear',
    line: 'A little tight right now — let us steady the pace together.',
  },
  {
    id: 'angry',
    label: 'Angry',
    cue: 'Cute pout',
    line: 'Watch that budget cap before overspending slips past the guard.',
  },
  {
    id: 'surprised',
    label: 'Surprised',
    cue: 'Big gasp',
    line: 'Whoa — that big number just made my fins flare right up.',
  },
];

function mapMoodToInitialExpression(mood: MascotMood): FlowExpression {
  switch (mood) {
    case 'celebrating':
      return 'smile';
    case 'analytical':
      return 'thinking';
    case 'attentive':
      return 'sad';
    default:
      return 'curious';
  }
}

const AUTO_TAILOR_RULES: Array<{ when: string; suitId: SuitId }> = [
  { when: 'Daily & business ledgers', suitId: '3d-coach' },
  { when: 'Statistics & custom summaries', suitId: '3d-focused' },
  { when: 'Paydays & funded goals', suitId: '3d-happy' },
  { when: 'Home card rim lookout', suitId: '3d-peeking' },
];

export function MascotRoute() {
  const snapshot = useFlowStore((s) => s.snapshot);
  const setAutoTailor = useFlowStore((s) => s.setAutoTailor);
  const setFishColor = useFlowStore((s) => s.setFishColor);
  const setSuitColor = useFlowStore((s) => s.setSuitColor);
  const boopMascot = useFlowStore((s) => s.boopMascot);
  const showToast = useFlowStore((s) => s.showToast);

  const activeWorkspace = snapshot.activeWorkspace;
  const activeBusinessId = snapshot.activeBusinessId;
  const mascotPrefs = snapshot.mascotPrefs;
  const scopeLabel = getScopeLabel(snapshot);

  const fishColor: FishColorId = mascotPrefs.fishColor ?? DEFAULT_FISH_COLOR;
  const suitColor: SuitColorId = mascotPrefs.suitColor ?? DEFAULT_SUIT_COLOR;
  const leadFishName = snapshot.aquarium?.fish[0]?.name || 'Flow';

  const [liveExpression, setLiveExpression] = useState<FlowExpression>('curious');
  const [hasPickedLiveExpr, setHasPickedLiveExpr] = useState(false);
  const [livePokeSeq, setLivePokeSeq] = useState(0);

  const moodResult = useMemo(
    () => computeMascotMood(snapshot, activeWorkspace, undefined, activeBusinessId),
    [snapshot, activeWorkspace, activeBusinessId],
  );

  const aquariumSummary = useMemo(() => {
    const balance = computeTotalBalance(
      snapshot.wallets,
      snapshot.transactions,
      activeWorkspace,
      activeBusinessId,
    );
    return resolveAquariumView(balance, snapshot.aquarium);
  }, [snapshot.wallets, snapshot.transactions, snapshot.aquarium, activeWorkspace, activeBusinessId]);

  const activeLiveExpression: FlowExpression = hasPickedLiveExpr
    ? liveExpression
    : mapMoodToInitialExpression(moodResult.mood);

  const activeLiveMeta =
    LIVE_EXPRESSIONS.find((item) => item.id === activeLiveExpression) ?? LIVE_EXPRESSIONS[1];

  const handleBoop = () => {
    webHaptics.light();
    boopMascot();
    setLivePokeSeq((n) => n + 1);
  };

  const handleSelectLiveExpression = (expr: FlowExpression) => {
    webHaptics.light();
    setLiveExpression(expr);
    setHasPickedLiveExpr(true);
    setLivePokeSeq((n) => n + 1);
  };

  const handleSelectFishColor = (color: FishColorId) => {
    setFishColor(color);
    setLiveExpression('smile');
    setHasPickedLiveExpr(true);
    setLivePokeSeq((n) => n + 1);
    const meta = FISH_COLOR_CATALOG[color];
    showToast(`${leadFishName} coat set to ${meta.label}`);
  };

  const handleSelectSuitColor = (color: SuitColorId) => {
    setSuitColor(color);
    setLiveExpression('smile');
    setHasPickedLiveExpr(true);
    setLivePokeSeq((n) => n + 1);
    const meta = SUIT_COLOR_CATALOG[color];
    showToast(`${leadFishName} switched to ${meta.label}`);
  };

  const moodDotClass =
    moodResult.mood === 'celebrating'
      ? styles.moodCelebrating
      : moodResult.mood === 'attentive'
        ? styles.moodAttentive
        : moodResult.mood === 'analytical'
          ? styles.moodAnalytical
          : moodResult.mood === 'private'
            ? styles.moodPrivate
            : styles.moodSteady;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerCopy}>
          <h1 className={styles.title}>Mascot Studio</h1>
          <p className={styles.subtitle}>
            Customize your live 3D companion&apos;s fish coat, tailored suit, and expressions
          </p>
        </div>
        <span className={styles.headerMeta}>
          <Sparkles size={13} strokeWidth={1.5} aria-hidden="true" />
          <span>Live 3D</span>
        </span>
      </header>

      {/* Interactive Live 3D Stage Card */}
      <section className={styles.stageCard} aria-label="Interactive Live 3D Flow character stage">
        <div className={styles.stageTopBar}>
          <span className={styles.moodPill}>
            <span className={[styles.moodDot, moodDotClass].join(' ')} aria-hidden="true" />
            <span>{`Live 3D · ${activeLiveMeta.label}`}</span>
          </span>
          <span className={styles.stageScope}>{scopeLabel}</span>
        </div>

        {/* Floating Speech Pill */}
        <div className={styles.speechBubble} aria-live="polite">
          <p className={styles.speechLine}>{activeLiveMeta.line}</p>
        </div>

        {/* Interactive Live 3D Character Center Podium */}
        <div className={styles.stageCenter}>
          <div className={[styles.portraitTrigger, styles.portraitTriggerLive].join(' ')}>
            <FlowLiveCharacter
              expression={activeLiveExpression}
              fishColor={fishColor}
              suitColor={suitColor}
              size={208}
              interactive
              pokeSignal={livePokeSeq}
              onPoke={handleBoop}
            />
          </div>
          <span className={styles.podiumShadow} aria-hidden="true" />
        </div>

        <div className={styles.stageInfoRow}>
          <div className={styles.stageIdentity}>
            <span className={styles.stageSuitName}>
              {leadFishName} · {FISH_COLOR_CATALOG[fishColor].label} &amp;{' '}
              {SUIT_COLOR_CATALOG[suitColor].label}
            </span>
            <span className={styles.stageMoodSummary}>
              Live 3D companion · drag to turn, tap to poke
            </span>
          </div>

          <button type="button" className={styles.boopButton} onClick={handleBoop}>
            <Hand size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Boop ({mascotPrefs.boopCount})</span>
          </button>
        </div>

        {/* Talk with Flow & Aquarium CTAs */}
        <div className={styles.ctaStack}>
          <Link to="/chat" className={styles.talkCta}>
            <span className={styles.talkCtaLeft}>
              <span className={styles.talkCtaIcon} aria-hidden="true">
                <MessageCircle size={15} strokeWidth={1.5} />
              </span>
              <span className={styles.talkCtaText}>
                <span className={styles.talkCtaTitle}>Talk with {leadFishName}</span>
                <span className={styles.talkCtaSub}>Ask about stats, shops &amp; saving tips</span>
              </span>
            </span>
            <ChevronRight size={16} strokeWidth={1.5} className={styles.talkCtaArrow} aria-hidden="true" />
          </Link>

          <Link to="/aquarium" className={styles.aquariumCta}>
            <span className={styles.talkCtaLeft}>
              <span className={styles.aquariumCtaIcon} aria-hidden="true">
                <Fish size={15} strokeWidth={1.6} />
              </span>
              <span className={styles.talkCtaText}>
                <span className={styles.talkCtaTitle}>Flow Aquarium</span>
                <span className={styles.talkCtaSub}>
                  {aquariumSummary.alive
                    ? `${aquariumSummary.tier.label} · ${aquariumSummary.fish.length} swimming · feed & rename`
                    : 'Balance at zero · visit tank to revive'}
                </span>
              </span>
            </span>
            <ChevronRight size={16} strokeWidth={1.5} className={styles.aquariumCtaArrow} aria-hidden="true" />
          </Link>
        </div>

        {/* Live Facial Expressions */}
        <div className={styles.transformBlock}>
          <div className={styles.transformHead}>
            <span className={styles.transformTitle}>Live facial expressions</span>
            <span className={styles.transformHint}>Tap to animate Flow&apos;s face</span>
          </div>

          <div
            className={styles.liveExprGrid}
            role="radiogroup"
            aria-label="Live Flow facial expressions"
          >
            {LIVE_EXPRESSIONS.map((item) => {
              const active = activeLiveExpression === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={[
                    styles.liveExprPill,
                    active ? styles.liveExprPillActive : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => handleSelectLiveExpression(item.id)}
                >
                  <span className={styles.liveExprHead}>
                    <span
                      className={[
                        styles.liveExprDot,
                        styles[`exprDot_${item.id}`],
                        active ? styles.liveExprDotActive : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      aria-hidden="true"
                    />
                    <span className={styles.liveExprLabel}>{item.label}</span>
                  </span>
                  <span className={styles.liveExprCue}>{item.cue}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live 3D Companion Customizer Card */}
      <section className={styles.customizerSection} aria-label="Customize your 3D Flow companion">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Companion Style</h2>
          <span className={styles.sectionSub}>5 fish coats · 4 tailored suits</span>
        </div>

        <div className={styles.customizerSurface}>
          <FlowCustomizerControls
            fishColor={fishColor}
            suitColor={suitColor}
            onSelectFishColor={handleSelectFishColor}
            onSelectSuitColor={handleSelectSuitColor}
          />
        </div>
      </section>

      {/* Auto-tailor card */}
      <section className={styles.tailorCard} aria-label="Auto-tailor preferences">
        <button
          type="button"
          className={styles.tailorToggleRow}
          role="switch"
          aria-checked={mascotPrefs.autoTailor}
          onClick={() => setAutoTailor(!mascotPrefs.autoTailor)}
        >
          <span className={styles.tailorCopy}>
            <span className={styles.tailorTitle}>Auto-tailor by context</span>
            <span className={styles.tailorDesc}>
              Automatically adapts Flow&apos;s expression for statistics, paydays, and ledgers.
            </span>
          </span>
          <span
            className={[styles.switchTrack, mascotPrefs.autoTailor ? styles.switchTrackOn : '']
              .filter(Boolean)
              .join(' ')}
            aria-hidden="true"
          >
            <span className={styles.switchThumb} />
          </span>
        </button>

        <div className={styles.contextList}>
          {AUTO_TAILOR_RULES.map((rule) => (
            <div key={rule.when} className={styles.contextItem}>
              <span className={styles.contextWhen}>{rule.when}</span>
              <span className={styles.contextSuit}>{SUIT_CATALOG[rule.suitId].shortName}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
