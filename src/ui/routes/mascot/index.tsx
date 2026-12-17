import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { AppWindow, Check, ChevronRight, Fish, Hand, MessageCircle, Shirt, Sparkles } from 'lucide-react';
import { webHaptics } from '../../../adapters/web/webHaptics';
import { resolveAquariumView } from '../../../core/aquarium';
import { DEFAULT_SUIT_ID, SUIT_CATALOG, SUIT_LIST } from '../../../core/constants';
import { computeTotalBalance, getScopeLabel } from '../../../core/ledger';
import { getBoopLine } from '../../../core/mascotCopy';
import { computeMascotMood } from '../../../core/mascotEngine';
import type { MascotMood, SuitId } from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { FlowLiveCharacter, type FlowExpression } from '../../mascot/FlowLiveCharacter';
import { FlowPortrait } from '../../mascot/FlowPortrait';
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

const MOOD_LABELS: Record<MascotMood, string> = {
  steady: 'Steady',
  celebrating: 'Celebrating',
  attentive: 'Attentive',
  analytical: 'Analytical',
  private: 'Private',
};

const TRANSFORM_POSES: Array<{ id: SuitId; label: string; cue: string }> = [
  { id: '3d-peeking', label: 'Peeking', cue: 'Rim lookout' },
  { id: '3d-coach', label: 'Coach', cue: 'Calm guide' },
  { id: '3d-focused', label: 'Focused', cue: 'Deep stats' },
  { id: '3d-happy', label: 'Happy', cue: 'Payday joy' },
];

const PLUSH_3D_SUITS = SUIT_LIST.filter((suit) => suit.id.startsWith('3d-'));
const CLASSIC_2D_SUITS = SUIT_LIST.filter((suit) => !suit.id.startsWith('3d-'));

const AUTO_TAILOR_RULES: Array<{ when: string; suitId: SuitId }> = [
  { when: 'Daily & business ledgers', suitId: '3d-coach' },
  { when: 'Statistics & custom summaries', suitId: '3d-focused' },
  { when: 'Paydays & funded goals', suitId: '3d-happy' },
  { when: 'Home card rim lookout', suitId: '3d-peeking' },
];

export function MascotRoute() {
  const snapshot = useFlowStore((s) => s.snapshot);
  const setDefaultSuit = useFlowStore((s) => s.setDefaultSuit);
  const setAppIcon = useFlowStore((s) => s.setAppIcon);
  const setAutoTailor = useFlowStore((s) => s.setAutoTailor);
  const boopMascot = useFlowStore((s) => s.boopMascot);
  const showToast = useFlowStore((s) => s.showToast);

  const activeWorkspace = snapshot.activeWorkspace;
  const activeBusinessId = snapshot.activeBusinessId;
  const privacyEnabled = snapshot.preferences.privacyEnabled;
  const mascotPrefs = snapshot.mascotPrefs;
  const scopeLabel = getScopeLabel(snapshot);

  const [studioMode, setStudioMode] = useState<'live' | '3d'>('live');
  const [liveExpression, setLiveExpression] = useState<FlowExpression>('curious');
  const [hasPickedLiveExpr, setHasPickedLiveExpr] = useState(false);
  const [livePokeSeq, setLivePokeSeq] = useState(0);
  const [booping, setBooping] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const boopTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (boopTimerRef.current !== null) {
        window.clearTimeout(boopTimerRef.current);
      }
    };
  }, []);

  const currentSuit = SUIT_CATALOG[mascotPrefs.defaultSuitId] ?? SUIT_CATALOG[DEFAULT_SUIT_ID];
  const currentAppIcon = SUIT_CATALOG[mascotPrefs.appIconId] ?? SUIT_CATALOG[DEFAULT_SUIT_ID];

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

  const dialogueLine = useMemo(
    () =>
      getBoopLine(
        activeWorkspace,
        currentSuit.id,
        mascotPrefs.boopCount,
        privacyEnabled,
      ),
    [activeWorkspace, currentSuit.id, mascotPrefs.boopCount, privacyEnabled],
  );

  const stageSpeechLine = studioMode === 'live' ? activeLiveMeta.line : dialogueLine;

  const triggerBounce = useCallback(() => {
    setBooping(false);
    window.requestAnimationFrame(() => {
      setBooping(true);
    });
    if (boopTimerRef.current !== null) {
      window.clearTimeout(boopTimerRef.current);
    }
    boopTimerRef.current = window.setTimeout(() => {
      setBooping(false);
    }, 420);
  }, []);

  const handleBoop = () => {
    webHaptics.light();
    boopMascot();
    if (studioMode === 'live') {
      setLivePokeSeq((n) => n + 1);
    } else {
      triggerBounce();
    }
  };

  const handleSelectLiveExpression = (expr: FlowExpression) => {
    webHaptics.light();
    setLiveExpression(expr);
    setHasPickedLiveExpr(true);
    setLivePokeSeq((n) => n + 1);
  };

  const handlePointerMove = useCallback((event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'touch') return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Math.round(-ny * 18 * 10) / 10,
      ry: Math.round(nx * 20 * 10) / 10,
    });
  }, []);

  const handlePointerLeave = useCallback(() => {
    setTilt({ rx: 0, ry: 0 });
  }, []);

  const handleTransformPose = (suitId: SuitId) => {
    webHaptics.light();
    setDefaultSuit(suitId);
    triggerBounce();
  };

  const handleWearSuit = (suitId: SuitId) => {
    webHaptics.light();
    setDefaultSuit(suitId);
    triggerBounce();
    const meta = SUIT_CATALOG[suitId];
    showToast(`Flow switched to ${meta.shortName}`);
  };

  const handleSetAppIcon = (suitId: SuitId) => {
    webHaptics.medium();
    setAppIcon(suitId);
    const meta = SUIT_CATALOG[suitId];
    showToast(`App icon set to ${meta.shortName}`);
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

  const tiltStyle: CSSProperties = {
    transform: `perspective(600px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
  };

  const renderWardrobeGrid = (suits: typeof SUIT_LIST) => (
    <div className={styles.wardrobeGrid}>
      {suits.map((suit) => {
        const isWearing = mascotPrefs.defaultSuitId === suit.id;
        const isAppIcon = mascotPrefs.appIconId === suit.id;

        return (
          <article
            key={suit.id}
            className={[styles.suitCard, isWearing ? styles.suitCardActive : '']
              .filter(Boolean)
              .join(' ')}
          >
            <div className={styles.suitVisual}>
              <FlowPortrait
                suitId={suit.id}
                size="lg"
                shape="rounded"
                bordered={false}
              />
              {isWearing ? (
                <span className={styles.suitBadge}>Active</span>
              ) : null}
            </div>

            <div className={styles.suitMeta}>
              <h3 className={styles.suitName}>{suit.shortName}</h3>
              <span className={styles.suitRole}>{suit.role}</span>
            </div>

            <div className={styles.suitActions}>
              <button
                type="button"
                className={isWearing ? styles.miniBtnSelected : styles.miniBtn}
                aria-pressed={isWearing}
                onClick={() => handleWearSuit(suit.id)}
              >
                {isWearing ? (
                  <Check size={13} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Shirt size={13} strokeWidth={1.5} aria-hidden="true" />
                )}
                <span>{isWearing ? 'Wearing' : 'Wear'}</span>
              </button>

              <button
                type="button"
                className={isAppIcon ? styles.miniBtnSelected : styles.miniBtn}
                aria-pressed={isAppIcon}
                onClick={() => handleSetAppIcon(suit.id)}
              >
                {isAppIcon ? (
                  <Check size={13} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <AppWindow size={13} strokeWidth={1.5} aria-hidden="true" />
                )}
                <span>{isAppIcon ? 'Icon on' : 'App icon'}</span>
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerCopy}>
          <h1 className={styles.title}>Mascot Studio</h1>
          <p className={styles.subtitle}>
            Play with Flow&apos;s live expressions, 3D wardrobe, and app icon
          </p>
        </div>
        <span className={styles.headerMeta}>
          <Sparkles size={13} strokeWidth={1.5} aria-hidden="true" />
          <span>{currentAppIcon.shortName}</span>
        </span>
      </header>

      {/* Interactive Live & 3D Stage Card */}
      <section className={styles.stageCard} aria-label="Interactive Flow character stage">
        <div className={styles.stageTopBar}>
          <span className={styles.moodPill}>
            <span className={[styles.moodDot, moodDotClass].join(' ')} aria-hidden="true" />
            <span>
              {studioMode === 'live'
                ? `Live · ${activeLiveMeta.label}`
                : MOOD_LABELS[moodResult.mood]}
            </span>
          </span>
          <span className={styles.stageScope}>{scopeLabel}</span>
        </div>

        {/* Crisp Live Animated vs 3D Plush Mode Switch */}
        <div
          className={styles.studioModeSwitch}
          role="tablist"
          aria-label="Character studio render mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={studioMode === 'live'}
            className={[
              styles.studioModeBtn,
              studioMode === 'live' ? styles.studioModeBtnActive : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => {
              webHaptics.light();
              setStudioMode('live');
            }}
          >
            Live Animated
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioMode === '3d'}
            className={[
              styles.studioModeBtn,
              studioMode === '3d' ? styles.studioModeBtnActive : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => {
              webHaptics.light();
              setStudioMode('3d');
            }}
          >
            3D Plush
          </button>
        </div>

        {/* Floating Speech Pill */}
        <div className={styles.speechBubble} aria-live="polite">
          <p className={styles.speechLine}>{stageSpeechLine}</p>
        </div>

        {/* Interactive Live / 3D Character Center Podium */}
        <div className={styles.stageCenter}>
          {studioMode === 'live' ? (
            <div className={[styles.portraitTrigger, styles.portraitTriggerLive].join(' ')}>
              <FlowLiveCharacter
                expression={activeLiveExpression}
                size={196}
                interactive
                pokeSignal={livePokeSeq}
                onPoke={handleBoop}
              />
            </div>
          ) : (
            <button
              type="button"
              className={[
                styles.portraitTrigger,
                booping ? styles.portraitBooping : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={handleBoop}
              onPointerMove={handlePointerMove}
              onPointerLeave={handlePointerLeave}
              aria-label={`Tap to boop ${currentSuit.name}`}
            >
              <span className={styles.tiltWrap} style={tiltStyle}>
                <span className={styles.floatWrap}>
                  <FlowPortrait
                    suitId={currentSuit.id}
                    size="xl"
                    shape="rounded"
                    bordered={false}
                  />
                </span>
              </span>
            </button>
          )}
          <span className={styles.podiumShadow} aria-hidden="true" />
        </div>

        <div className={styles.stageInfoRow}>
          <div className={styles.stageIdentity}>
            <span className={styles.stageSuitName}>
              {studioMode === 'live' ? `Flow · ${activeLiveMeta.label}` : currentSuit.name}
            </span>
            <span className={styles.stageMoodSummary}>
              {studioMode === 'live'
                ? 'Live Blender 3D · drag to turn, tap to poke'
                : moodResult.summaryLine}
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
                <span className={styles.talkCtaTitle}>Talk with Flow</span>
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
                <span className={styles.aquariumCtaTitle}>Flow Aquarium</span>
                <span className={styles.aquariumCtaSub}>
                  {aquariumSummary.alive
                    ? `${aquariumSummary.tier.label} · ${aquariumSummary.fish.length} swimming · feed & rename`
                    : 'Balance at zero · visit tank to revive'}
                </span>
              </span>
            </span>
            <ChevronRight size={16} strokeWidth={1.5} className={styles.aquariumCtaArrow} aria-hidden="true" />
          </Link>
        </div>

        {/* Live Facial Expressions (Live Mode) or 3D Emotional Transform (3D Mode) */}
        {studioMode === 'live' ? (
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
        ) : (
          <div className={styles.transformBlock}>
            <div className={styles.transformHead}>
              <span className={styles.transformTitle}>Emotional transform</span>
              <span className={styles.transformHint}>Tap to shift 3D pose</span>
            </div>

            <div className={styles.transformRow} role="radiogroup" aria-label="3D Flow expression">
              {TRANSFORM_POSES.map((pose) => {
                const active = mascotPrefs.defaultSuitId === pose.id;
                return (
                  <button
                    key={pose.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={[
                      styles.transformPill,
                      active ? styles.transformPillActive : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => handleTransformPose(pose.id)}
                  >
                    <span className={styles.transformThumb}>
                      <FlowPortrait
                        suitId={pose.id}
                        size="xs"
                        shape="rounded"
                        bordered={false}
                      />
                    </span>
                    <span className={styles.transformLabel}>{pose.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Collection 1: 3D Plush Collection */}
      <section className={styles.section} aria-label="3D Plush Collection">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>3D Plush Collection</h2>
          <span className={styles.sectionSub}>4 studio renders</span>
        </div>
        {renderWardrobeGrid(PLUSH_3D_SUITS)}
      </section>

      {/* Collection 2: Classic 2D Suits */}
      <section className={styles.section} aria-label="Classic 2D Suits">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Classic 2D Suits</h2>
          <span className={styles.sectionSub}>4 tailored portraits</span>
        </div>
        {renderWardrobeGrid(CLASSIC_2D_SUITS)}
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
