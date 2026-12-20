import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
} from 'lucide-react';
import {
  PesoFlowIntro,
  type IntroLockupLayout,
  type IntroPaletteId,
} from './PesoFlowIntro';
import {
  VibrantMascotIntro,
  type MascotPoseId,
  type VibrantMoodId,
} from './VibrantMascotIntro';
import styles from './IntroDemoRoute.module.css';

type ConceptId = 'vibrant-mascot' | 'peso-minimal';

const VIBRANT_PHASE_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: '1 · Tide Sweep',
  2: '2 · Mascot & ₱ Coins',
  3: '3 · FLOW Typography',
  4: '4 · Living Wave CTA',
};

const MINIMAL_PHASE_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: '1 · Hero ₱ Coin Drop',
  2: '2 · Peso Coin Flow',
  3: '3 · Lockup Slide',
  4: '4 · Polarity Flip Hold',
};

const PALETTES: { id: IntroPaletteId; label: string; swatch: [string, string] }[] = [
  { id: 'flow-obsidian', label: 'FLOW Brand', swatch: ['#111318', '#ECE59A'] },
  { id: 'peso-emerald', label: 'Peso Gold', swatch: ['#0C221B', '#F0C95C'] },
  { id: 'pure-mono', label: 'Monochrome', swatch: ['#09090B', '#F4F4F5'] },
];

const VIBRANT_MOODS: { id: VibrantMoodId; label: string; swatch: [string, string] }[] = [
  { id: 'sunlit-wave', label: 'Sunlit Orange Wave', swatch: ['#FFF8E6', '#FF6E1A'] },
  { id: 'tangerine-burst', label: 'Tangerine Sunset', swatch: ['#FF6A13', '#FFD046'] },
];

const MASCOTS: { id: MascotPoseId; label: string }[] = [
  { id: 'happy', label: 'Happy Flow' },
  { id: 'coach', label: 'Coach Flow' },
];

const LAYOUTS: { id: IntroLockupLayout; label: string }[] = [
  { id: 'flow-sub', label: 'FLOW / Money Flow' },
  { id: 'money-flow-stack', label: 'MONEY / FLOW' },
];

const SPEEDS = [0.75, 1, 1.25] as const;

export function IntroDemoRoute() {
  const [concept, setConcept] = useState<ConceptId>('vibrant-mascot');
  const [playKey, setPlayKey] = useState(1);
  const [loop, setLoop] = useState(true);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [palette, setPalette] = useState<IntroPaletteId>('flow-obsidian');
  const [layout, setLayout] = useState<IntroLockupLayout>('flow-sub');
  const [mood, setMood] = useState<VibrantMoodId>('sunlit-wave');
  const [mascot, setMascot] = useState<MascotPoseId>('happy');
  const [fullscreen, setFullscreen] = useState(false);
  const [phase, setPhase] = useState<1 | 2 | 3 | 4>(1);

  const phaseLabels =
    concept === 'vibrant-mascot' ? VIBRANT_PHASE_LABELS : MINIMAL_PHASE_LABELS;

  const handleReplay = () => {
    setPaused(false);
    setPlayKey((k) => k + 1);
  };

  const renderIntro = () =>
    concept === 'vibrant-mascot' ? (
      <VibrantMascotIntro
        playKey={playKey}
        loop={loop}
        speed={speed}
        mood={mood}
        mascot={mascot}
        paused={paused}
        onPhaseChange={setPhase}
      />
    ) : (
      <PesoFlowIntro
        playKey={playKey}
        loop={loop}
        speed={speed}
        palette={palette}
        layout={layout}
        paused={paused}
        onPhaseChange={setPhase}
      />
    );

  if (fullscreen) {
    return (
      <div className={styles.fullscreenShell}>
        {renderIntro()}

        <div className={styles.fullscreenHud}>
          <span className={styles.phasePill}>{phaseLabels[phase]}</span>
          <div className={styles.hudActions}>
            <button type="button" className={styles.hudBtn} onClick={handleReplay}>
              <RotateCcw size={14} />
              <span>Replay</span>
            </button>
            <button
              type="button"
              className={styles.hudBtn}
              onClick={() => setFullscreen(false)}
            >
              <Minimize2 size={14} />
              <span>Exit Fullscreen</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link to="/home" className={styles.backLink}>
          <ArrowLeft size={16} />
          <span>Back to FLOW</span>
        </Link>
        <div className={styles.headerMeta}>
          <span className={styles.badge}>Intro Prototype</span>
          <h1 className={styles.heading}>FLOW · App Launch Intro Studio</h1>
        </div>
      </header>

      <main className={styles.workspace}>
        {/* Phone Frame Preview (matches 9:16 mobile app launch) */}
        <section className={styles.previewCol} aria-label="Mobile intro preview">
          <div className={styles.phoneFrame}>
            <div className={styles.phoneNotch} aria-hidden="true" />
            <div className={styles.phoneScreen}>{renderIntro()}</div>
            <div className={styles.phoneHomeBar} aria-hidden="true" />
          </div>

          <div className={styles.phaseBar}>
            {([1, 2, 3, 4] as const).map((p) => (
              <span
                key={p}
                className={[styles.phaseStep, phase === p ? styles.phaseStepActive : '']
                  .filter(Boolean)
                  .join(' ')}
              >
                {phaseLabels[p]}
              </span>
            ))}
          </div>
        </section>

        {/* Revision & Iteration Controls */}
        <aside className={styles.controlsCol} aria-label="Intro demo controls">
          <div className={styles.panel}>
            {/* Concept Switcher */}
            <div className={styles.panelSection}>
              <span className={styles.sectionLabel}>Intro Concept</span>
              <div className={styles.btnRow}>
                <button
                  type="button"
                  className={[
                    styles.ghostBtn,
                    concept === 'vibrant-mascot' ? styles.ghostBtnActive : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => {
                    setConcept('vibrant-mascot');
                    setPaused(false);
                    setPlayKey((k) => k + 1);
                  }}
                >
                  <span>Vibrant Mascot Wave</span>
                </button>
                <button
                  type="button"
                  className={[
                    styles.ghostBtn,
                    concept === 'peso-minimal' ? styles.ghostBtnActive : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => {
                    setConcept('peso-minimal');
                    setPaused(false);
                    setPlayKey((k) => k + 1);
                  }}
                >
                  <span>Minimalist Peso Coin</span>
                </button>
              </div>
            </div>

            <div className={styles.panelSection}>
              <span className={styles.sectionLabel}>Playback</span>
              <div className={styles.btnRow}>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={handleReplay}
                >
                  <RotateCcw size={15} />
                  <span>Replay</span>
                </button>
                <button
                  type="button"
                  className={styles.ghostBtn}
                  onClick={() => setPaused((p) => !p)}
                >
                  {paused ? <Play size={15} /> : <Pause size={15} />}
                  <span>{paused ? 'Resume' : 'Pause'}</span>
                </button>
                <button
                  type="button"
                  className={[styles.ghostBtn, loop ? styles.ghostBtnActive : '']
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setLoop((l) => !l)}
                  aria-pressed={loop}
                >
                  <Repeat size={15} />
                  <span>Loop</span>
                </button>
              </div>
            </div>

            {concept === 'vibrant-mascot' ? (
              <>
                <div className={styles.panelSection}>
                  <span className={styles.sectionLabel}>Orange · Yellow · White Mood</span>
                  <div className={styles.optionGrid}>
                    {VIBRANT_MOODS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={[
                          styles.optionCard,
                          mood === item.id ? styles.optionCardActive : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => {
                          setMood(item.id);
                          setPaused(false);
                        }}
                      >
                        <span className={styles.swatchPair} aria-hidden="true">
                          <span
                            className={styles.swatchDot}
                            style={{ backgroundColor: item.swatch[0] }}
                          />
                          <span
                            className={styles.swatchDot}
                            style={{ backgroundColor: item.swatch[1] }}
                          />
                        </span>
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.panelSection}>
                  <span className={styles.sectionLabel}>FLOW Mascot</span>
                  <div className={styles.btnRow}>
                    {MASCOTS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={[
                          styles.ghostBtn,
                          mascot === item.id ? styles.ghostBtnActive : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => {
                          setMascot(item.id);
                          setPaused(false);
                        }}
                      >
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className={styles.panelSection}>
                  <span className={styles.sectionLabel}>Palette</span>
                  <div className={styles.optionGrid}>
                    {PALETTES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={[
                          styles.optionCard,
                          palette === item.id ? styles.optionCardActive : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => {
                          setPalette(item.id);
                          setPaused(false);
                        }}
                      >
                        <span className={styles.swatchPair} aria-hidden="true">
                          <span
                            className={styles.swatchDot}
                            style={{ backgroundColor: item.swatch[0] }}
                          />
                          <span
                            className={styles.swatchDot}
                            style={{ backgroundColor: item.swatch[1] }}
                          />
                        </span>
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.panelSection}>
                  <span className={styles.sectionLabel}>Wordmark Lockup</span>
                  <div className={styles.btnRow}>
                    {LAYOUTS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={[
                          styles.ghostBtn,
                          layout === item.id ? styles.ghostBtnActive : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => {
                          setLayout(item.id);
                          setPaused(false);
                        }}
                      >
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className={styles.panelSection}>
              <span className={styles.sectionLabel}>Speed</span>
              <div className={styles.btnRow}>
                {SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={[
                      styles.ghostBtn,
                      speed === s ? styles.ghostBtnActive : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => {
                      setSpeed(s);
                      setPaused(false);
                    }}
                  >
                    <span>{s}x</span>
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.panelFooter}>
              <button
                type="button"
                className={styles.fullBtn}
                onClick={() => setFullscreen(true)}
              >
                <Maximize2 size={15} />
                <span>Preview Fullscreen</span>
              </button>
              <p className={styles.hint}>
                Standalone demo route (<code>/intro-demo</code>). Your live app splash
                screen is untouched until you approve the final look.
              </p>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
