import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import { ChevronRight } from 'lucide-react';
import styles from './FlowPeekingMascot.module.css';

export type PeekingMood = 'peeking' | 'happy' | 'focused' | 'coach';

const MOOD_ORDER: PeekingMood[] = ['peeking', 'happy', 'focused', 'coach'];

const MOOD_IMAGES: Record<PeekingMood, string> = {
  peeking: '/mascots/flow-3d-peeking.png',
  happy: '/mascots/flow-3d-happy.png',
  focused: '/mascots/flow-3d-focused.png',
  coach: '/mascots/flow-3d-coach.png',
};

const MOOD_FALLBACKS: Record<PeekingMood, string> = {
  peeking: '/mascots/flow-coach-blazer.jpg',
  happy: '/mascots/flow-celebration-tux.jpg',
  focused: '/mascots/flow-analyst-suit.jpg',
  coach: '/mascots/flow-ceo-suit.jpg',
};

const MOOD_LABELS: Record<PeekingMood, string> = {
  peeking: 'Peeking Flow',
  happy: 'Happy Flow',
  focused: 'Focused Flow',
  coach: 'Flow Coach',
};

const DEFAULT_TIPS: string[] = [
  'Calm tide today — every peso accounted for.',
  'Tap Activity to pick logs into a clean summary.',
  'Tap me again to switch moods and check in.',
  'Separate ledgers keep Personal and Business clear.',
];

export interface FlowPeekingMascotProps {
  mood?: PeekingMood;
  tip?: string;
  tips?: string[];
  size?: 'sm' | 'md' | 'lg';
  align?: 'left' | 'center' | 'right';
  overlapPx?: number;
  showBubble?: boolean;
  onBoop?: () => void;
  onBubbleClick?: () => void;
  bubbleActionLabel?: string;
  className?: string;
}

export function FlowPeekingMascot({
  mood = 'peeking',
  tip,
  tips,
  size = 'md',
  align = 'left',
  overlapPx = 14,
  showBubble = true,
  onBoop,
  onBubbleClick,
  bubbleActionLabel,
  className,
}: FlowPeekingMascotProps) {
  const [moodIndex, setMoodIndex] = useState<number>(() => {
    const idx = MOOD_ORDER.indexOf(mood);
    return idx >= 0 ? idx : 0;
  });
  const [tipIndex, setTipIndex] = useState(0);
  const [hopping, setHopping] = useState(false);
  const [bubbleBurstId, setBubbleBurstId] = useState(0);
  const [bubbleVisible, setBubbleVisible] = useState(showBubble);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  const hopTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const idx = MOOD_ORDER.indexOf(mood);
    if (idx >= 0) {
      setMoodIndex(idx);
    }
  }, [mood]);

  useEffect(() => {
    setBubbleVisible(showBubble);
  }, [showBubble]);

  useEffect(() => {
    setTipIndex(0);
  }, [tip]);

  useEffect(() => {
    return () => {
      if (hopTimerRef.current !== null) {
        window.clearTimeout(hopTimerRef.current);
      }
    };
  }, []);

  const tipList =
    tips && tips.length > 0 ? tips : tip ? [tip, ...DEFAULT_TIPS] : DEFAULT_TIPS;
  const activeMood = MOOD_ORDER[moodIndex] ?? 'peeking';
  const primarySrc = MOOD_IMAGES[activeMood];
  const useFallback = Boolean(failedSrcs[primarySrc]);
  const activeSrc = useFallback ? MOOD_FALLBACKS[activeMood] : primarySrc;
  const currentTip = tipList[tipIndex % tipList.length] ?? DEFAULT_TIPS[0];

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

  const handleTap = useCallback(() => {
    setHopping(false);
    window.requestAnimationFrame(() => {
      setHopping(true);
    });
    if (hopTimerRef.current !== null) {
      window.clearTimeout(hopTimerRef.current);
    }
    hopTimerRef.current = window.setTimeout(() => {
      setHopping(false);
    }, 460);

    setBubbleBurstId((n) => n + 1);
    setMoodIndex((idx) => (idx + 1) % MOOD_ORDER.length);
    setTipIndex((idx) => (idx + 1) % tipList.length);
    setBubbleVisible(true);
    onBoop?.();
  }, [onBoop, tipList.length]);

  const rootStyle = {
    '--peeking-overlap': `-${overlapPx}px`,
  } as CSSProperties;

  const tiltStyle: CSSProperties = {
    transform: `perspective(500px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
  };

  return (
    <div
      className={[
        styles.stage,
        styles[`align_${align}`],
        styles[`size_${size}`],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={rootStyle}
    >
      <div className={styles.cluster}>
        <button
          type="button"
          className={[styles.mascotBtn, hopping ? styles.hopping : '']
            .filter(Boolean)
            .join(' ')}
          onClick={handleTap}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          aria-label={`Tap ${MOOD_LABELS[activeMood]} for a tip`}
          title="Tap Flow"
        >
          {bubbleBurstId > 0 ? (
            <span key={bubbleBurstId} className={styles.bubbles} aria-hidden="true">
              <span className={[styles.bubbleDot, styles.b1].join(' ')} />
              <span className={[styles.bubbleDot, styles.b2].join(' ')} />
              <span className={[styles.bubbleDot, styles.b3].join(' ')} />
            </span>
          ) : null}

          <span className={styles.tiltLayer} style={tiltStyle}>
            <span className={styles.breathLayer}>
              <img
                src={activeSrc}
                alt={MOOD_LABELS[activeMood]}
                className={[
                  styles.mascotImg,
                  useFallback ? styles.fallbackImg : styles.plushImg,
                ].join(' ')}
                draggable={false}
                onError={() => {
                  if (!useFallback) {
                    setFailedSrcs((prev) => ({ ...prev, [primarySrc]: true }));
                  }
                }}
              />
            </span>
          </span>
        </button>

        {bubbleVisible && currentTip ? (
          <button
            type="button"
            key={`${tipIndex}-${moodIndex}`}
            className={styles.speechPill}
            onClick={onBubbleClick ?? handleTap}
            title={bubbleActionLabel ? `${bubbleActionLabel} in chat` : 'Tap to cycle tip'}
          >
            <span className={styles.speechDot} aria-hidden="true" />
            <span className={styles.speechBody}>
              <span className={styles.speechText}>{currentTip}</span>
              {bubbleActionLabel ? (
                <span className={styles.speechCta}>
                  <span>{bubbleActionLabel}</span>
                  <ChevronRight size={11} strokeWidth={1.5} aria-hidden="true" />
                </span>
              ) : null}
            </span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
