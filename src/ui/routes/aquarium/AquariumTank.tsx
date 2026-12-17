import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from 'react';
import type { ComputedTankFish, ResolvedAquariumView } from '../../../core/aquarium';
import { DEFAULT_SUIT_ID, SUIT_CATALOG } from '../../../core/constants';
import { webHaptics } from '../../../adapters/web/webHaptics';
import styles from './AquariumTank.module.css';

interface FishPhysicsBody {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  phase: number;
  facingRight: boolean;
  eatBounce: number;
  wobbleSpeed: number;
}

interface PelletBody {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  eaten: boolean;
}

interface EatBurst {
  id: number;
  x: number;
  y: number;
  label: string;
}

export interface AquariumTankProps {
  view: ResolvedAquariumView;
  selectedFishId: string;
  feedSignal: number;
  onSelectFish: (fishId: string) => void;
  onPelletEaten: (fishId: string) => void;
}

const AMBIENT_BUBBLES = [
  { left: '12%', size: 7, dur: '5.1s', delay: '0.2s' },
  { left: '16%', size: 5, dur: '4.3s', delay: '2.1s' },
  { left: '84%', size: 8, dur: '5.8s', delay: '0.9s' },
  { left: '89%', size: 5, dur: '4.6s', delay: '3.0s' },
  { left: '52%', size: 6, dur: '6.2s', delay: '1.5s' },
];

const TANK_PAD_X = 44;
const TANK_TOP_Y = 66;
const TANK_BOTTOM_PAD = 62;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function AquariumTank({
  view,
  selectedFishId,
  feedSignal,
  onSelectFish,
  onPelletEaten,
}: AquariumTankProps) {
  const tankRef = useRef<HTMLDivElement | null>(null);
  const fishNodeRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const spriteNodeRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const pelletNodeRefs = useRef<Map<number, HTMLSpanElement>>(new Map());

  const bodiesRef = useRef<Map<string, FishPhysicsBody>>(new Map());
  const pelletsRef = useRef<PelletBody[]>([]);
  const nextPelletIdRef = useRef(1);
  const nextBurstIdRef = useRef(1);
  const viewRef = useRef(view);
  const onPelletEatenRef = useRef(onPelletEaten);
  const lastFeedSignalRef = useRef(feedSignal);

  const [pelletIds, setPelletIds] = useState<number[]>([]);
  const [bursts, setBursts] = useState<EatBurst[]>([]);

  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  useEffect(() => {
    onPelletEatenRef.current = onPelletEaten;
  }, [onPelletEaten]);

  // Spawn food pellets at a given x coordinate (or spread across the top of the tank)
  const dropPellets = useCallback((originX?: number, count = 3) => {
    if (!viewRef.current.alive) return;
    const tankEl = tankRef.current;
    const width = tankEl ? tankEl.clientWidth : 340;
    const baseCenter =
      originX !== undefined
        ? clamp(originX, TANK_PAD_X, Math.max(TANK_PAD_X + 20, width - TANK_PAD_X))
        : width * 0.5;

    const spawned: PelletBody[] = [];
    for (let i = 0; i < count; i += 1) {
      const spread = (i - (count - 1) / 2) * 26 + (Math.random() - 0.5) * 14;
      const x = clamp(baseCenter + spread, 26, Math.max(40, width - 26));
      spawned.push({
        id: nextPelletIdRef.current++,
        x,
        y: 26 + Math.random() * 14,
        vx: (Math.random() - 0.5) * 10,
        vy: 30 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        eaten: false,
      });
    }

    pelletsRef.current = [...pelletsRef.current.slice(-9), ...spawned];
    setPelletIds(pelletsRef.current.map((p) => p.id));
  }, []);

  // Respond when the user clicks the external "Feed" button
  useEffect(() => {
    if (feedSignal !== lastFeedSignalRef.current) {
      lastFeedSignalRef.current = feedSignal;
      if (feedSignal > 0) {
        dropPellets(undefined, 4);
      }
    }
  }, [feedSignal, dropPellets]);

  // Ensure every visible fish has an initialized physics body
  useEffect(() => {
    const tankEl = tankRef.current;
    const width = tankEl ? tankEl.clientWidth : 340;
    const height = tankEl ? tankEl.clientHeight : 276;
    const existing = bodiesRef.current;
    const activeIds = new Set(view.fish.map((f) => f.id));

    for (const id of Array.from(existing.keys())) {
      if (!activeIds.has(id)) {
        existing.delete(id);
      }
    }

    view.fish.forEach((fish, idx) => {
      if (!existing.has(fish.id)) {
        const laneCount = Math.max(1, view.fish.length);
        const fraction = (idx + 1) / (laneCount + 1);
        const startX = clamp(width * fraction, TANK_PAD_X, width - TANK_PAD_X);
        const startY = clamp(
          TANK_TOP_Y + 34 + (idx % 3) * 38,
          TANK_TOP_Y,
          height - TANK_BOTTOM_PAD,
        );
        existing.set(fish.id, {
          id: fish.id,
          x: startX,
          y: startY,
          vx: (idx % 2 === 0 ? 1 : -1) * (26 + idx * 4),
          vy: 0,
          targetX: clamp(width * (1 - fraction), TANK_PAD_X, width - TANK_PAD_X),
          targetY: startY,
          phase: idx * 1.45,
          facingRight: idx % 2 === 0,
          eatBounce: 0,
          wobbleSpeed: 2.2 + (idx % 3) * 0.45,
        });
      }
    });
  }, [view.fish]);

  // 60fps Aquarium physics loop (imperative DOM transforms, zero React re-renders per frame)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      const tankEl = tankRef.current;
      const width = tankEl ? tankEl.clientWidth : 340;
      const height = tankEl ? tankEl.clientHeight : 276;
      const minX = TANK_PAD_X;
      const maxX = Math.max(minX + 12, width - TANK_PAD_X);
      const minY = TANK_TOP_Y;
      const maxY = Math.max(minY + 12, height - TANK_BOTTOM_PAD);

      const currentView = viewRef.current;
      const pellets = pelletsRef.current;
      let pelletsChanged = false;

      // 1. Advance falling food pellets
      for (let i = pellets.length - 1; i >= 0; i -= 1) {
        const p = pellets[i];
        p.phase += dt * 3.4;
        p.x = clamp(p.x + Math.sin(p.phase) * 14 * dt + p.vx * dt, 18, width - 18);
        p.vx *= 0.96;
        p.y += p.vy * dt;

        if (p.y > height - 24 || p.eaten) {
          pellets.splice(i, 1);
          pelletsChanged = true;
          continue;
        }

        const pNode = pelletNodeRefs.current.get(p.id);
        if (pNode) {
          pNode.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
        }
      }

      // 2. Advance every swimming fish
      const fishById = new Map<string, ComputedTankFish>();
      for (const f of currentView.fish) {
        fishById.set(f.id, f);
      }

      for (const body of bodiesRef.current.values()) {
        const meta = fishById.get(body.id);
        if (!meta) continue;

        body.phase += dt * body.wobbleSpeed;
        body.eatBounce = Math.max(0, body.eatBounce - dt * 2.8);

        if (!meta.alive) {
          // Dead / perished state: float gently belly-up near top surface
          const floatTargetY = 64 + Math.sin(body.phase * 0.7) * 5;
          body.vy += (floatTargetY - body.y) * 2.4 * dt;
          body.vy *= 0.9;
          body.vx *= 0.94;
          body.x = clamp(body.x + body.vx * dt + Math.sin(body.phase * 0.5) * 4 * dt, minX, maxX);
          body.y = clamp(body.y + body.vy * dt, 48, maxY);
        } else {
          // Look for nearest uneaten food pellet
          let nearestPellet: PelletBody | null = null;
          let nearestDistSq = Number.POSITIVE_INFINITY;
          for (const p of pellets) {
            if (p.eaten) continue;
            const dx = p.x - body.x;
            const dy = p.y - body.y;
            const dSq = dx * dx + dy * dy;
            if (dSq < nearestDistSq) {
              nearestDistSq = dSq;
              nearestPellet = p;
            }
          }

          if (nearestPellet) {
            const dx = nearestPellet.x - body.x;
            const dy = nearestPellet.y - body.y;
            const dist = Math.hypot(dx, dy) || 1;
            const chaseSpeed = meta.rarity === 'common' ? 88 : 118;
            const desiredVx = (dx / dist) * chaseSpeed;
            const desiredVy = (dy / dist) * chaseSpeed;
            body.vx += (desiredVx - body.vx) * Math.min(1, dt * 5.2);
            body.vy += (desiredVy - body.vy) * Math.min(1, dt * 5.2);

            if (dist < 30) {
              nearestPellet.eaten = true;
              pelletsChanged = true;
              body.eatBounce = 1;
              webHaptics.light();
              onPelletEatenRef.current(meta.id);

              const burstId = nextBurstIdRef.current++;
              const bx = body.x;
              const by = body.y - 16;
              setBursts((prev) => [...prev.slice(-4), { id: burstId, x: bx, y: by, label: '+Fed' }]);
              window.setTimeout(() => {
                setBursts((prev) => prev.filter((item) => item.id !== burstId));
              }, 920);
            }
          } else {
            // Calm cruising wander between targets
            const dx = body.targetX - body.x;
            const dy = body.targetY - body.y;
            const dist = Math.hypot(dx, dy);

            if (dist < 22) {
              body.targetX = minX + Math.random() * (maxX - minX);
              body.targetY = minY + Math.random() * (maxY - minY);
            }

            const cruiseSpeed =
              meta.rarity === 'common'
                ? 24
                : meta.rarity === 'legendary'
                  ? 44
                  : 35;

            const desiredVx = dist > 1 ? (dx / dist) * cruiseSpeed : 0;
            const desiredVy = dist > 1 ? (dy / dist) * (cruiseSpeed * 0.65) : 0;
            body.vx += (desiredVx - body.vx) * Math.min(1, dt * 2.1);
            body.vy += (desiredVy - body.vy) * Math.min(1, dt * 2.1);
          }

          body.x += body.vx * dt;
          body.y += (body.vy + Math.sin(body.phase * 1.4) * 9) * dt;

          // Gentle school separation so fish spread gracefully across the tank
          for (const other of bodiesRef.current.values()) {
            if (other.id === body.id) continue;
            const sdx = body.x - other.x;
            const sdy = body.y - other.y;
            const sDist = Math.hypot(sdx, sdy);
            const minGap = 66;
            if (sDist > 0.1 && sDist < minGap) {
              const push = ((minGap - sDist) / minGap) * 48 * dt;
              body.x += (sdx / sDist) * push;
              body.y += (sdy / sDist) * push;
            }
          }

          // Gentle wall bounce
          if (body.x < minX) {
            body.x = minX;
            body.vx = Math.abs(body.vx) + 14;
          } else if (body.x > maxX) {
            body.x = maxX;
            body.vx = -Math.abs(body.vx) - 14;
          }
          if (body.y < minY) {
            body.y = minY;
            body.vy = Math.abs(body.vy) * 0.6;
          } else if (body.y > maxY) {
            body.y = maxY;
            body.vy = -Math.abs(body.vy) * 0.6;
          }

          if (Math.abs(body.vx) > 4) {
            body.facingRight = body.vx >= 0;
          }
        }

        // Write imperative DOM transform to fish anchor (upright so name pill never flips)
        const anchorNode = fishNodeRefs.current.get(body.id);
        if (anchorNode) {
          anchorNode.style.transform = `translate3d(${body.x.toFixed(1)}px, ${body.y.toFixed(1)}px, 0)`;
        }

        // Write flip, wealth scale, skinny squash, swim tilt, and eat-bounce to inner sprite
        const spriteNode = spriteNodeRefs.current.get(body.id);
        if (spriteNode) {
          const bounceStretchX = 1 + Math.sin(body.eatBounce * Math.PI) * 0.16;
          const bounceStretchY = 1 - Math.sin(body.eatBounce * Math.PI) * 0.1;
          const dir = body.facingRight ? 1 : -1;
          const sx = meta.scaleX * bounceStretchX * dir;
          const sy = meta.scaleY * bounceStretchY;

          if (!meta.alive) {
            const deadTilt = Math.sin(body.phase * 0.7) * 5;
            spriteNode.style.transform = `scale(${meta.scaleX.toFixed(3)}, ${meta.scaleY.toFixed(3)}) rotate(${(180 + deadTilt).toFixed(1)}deg)`;
          } else {
            const swimTilt = clamp(body.vy * 0.14, -14, 14) * dir;
            const wiggle = Math.sin(body.phase * 2.8) * 2.5;
            spriteNode.style.transform = `scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(${(swimTilt + wiggle).toFixed(1)}deg)`;
          }
        }
      }

      if (pelletsChanged) {
        setPelletIds(pellets.map((p) => p.id));
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleTankClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!view.alive) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    webHaptics.light();
    dropPellets(clickX, 3);
  };

  const handleFishClick = (event: MouseEvent<HTMLButtonElement>, fishId: string) => {
    event.stopPropagation();
    webHaptics.light();
    onSelectFish(fishId);
    const body = bodiesRef.current.get(fishId);
    if (body && view.alive) {
      body.eatBounce = 0.8;
    }
  };

  const tankClass = [
    styles.tankShell,
    view.waterClarity === 'radiant' ? styles.tankRadiant : '',
    view.waterClarity === 'murky' ? styles.tankMurky : '',
  ]
    .filter(Boolean)
    .join(' ');

  const hudDotClass = !view.alive
    ? styles.hudDotDead
    : view.tier.rarity === 'common'
      ? styles.hudDotWarn
      : '';

  return (
    <div
      ref={tankRef}
      className={tankClass}
      onClick={handleTankClick}
      role="region"
      aria-label={`Flow Aquarium tank with ${view.fish.length} ${view.fish.length === 1 ? 'fish' : 'fish'}. ${view.alive ? 'Click water to drop food.' : 'Balance is zero; add income to revive.'}`}
    >
      <div className={styles.caustics} aria-hidden="true" />
      <div className={styles.glassHighlight} aria-hidden="true" />

      {/* Animated water surface */}
      <svg
        className={styles.surfaceWave}
        viewBox="0 0 420 28"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 10 Q 52 2, 105 10 T 210 10 T 315 10 T 420 10 L 420 0 L 0 0 Z"
          fill="var(--bg-card)"
          fillOpacity="0.42"
        />
        <path
          d="M0 14 Q 55 21, 110 14 T 220 14 T 330 14 T 420 14"
          fill="none"
          stroke="var(--bg-card)"
          strokeOpacity="0.72"
          strokeWidth="1.6"
        />
      </svg>

      {/* Ambient air bubbles */}
      {view.alive ? (
        <div className={styles.bubbleLayer} aria-hidden="true">
          {AMBIENT_BUBBLES.map((b, idx) => (
            <span
              key={idx}
              className={styles.bubble}
              style={
                {
                  left: b.left,
                  width: `${b.size}px`,
                  height: `${b.size}px`,
                  '--bubble-dur': b.dur,
                  '--bubble-delay': b.delay,
                } as CSSProperties
              }
            />
          ))}
        </div>
      ) : null}

      {/* Swaying kelp & rounded pebble floor */}
      <svg
        className={styles.scenerySvg}
        viewBox="0 0 380 92"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <g className={styles.kelpLeft}>
          <path
            d="M38 92 C 30 70, 48 54, 34 30 C 44 42, 54 64, 46 92 Z"
            fill="var(--swatch-sage)"
            fillOpacity={view.alive ? '0.45' : '0.22'}
          />
          <path
            d="M54 92 C 62 72, 48 60, 58 40 C 66 56, 68 74, 62 92 Z"
            fill="var(--swatch-aqua)"
            fillOpacity={view.alive ? '0.38' : '0.18'}
          />
        </g>

        <g className={styles.kelpMid}>
          <path
            d="M286 92 C 278 72, 296 60, 286 38 C 296 52, 302 72, 294 92 Z"
            fill="var(--swatch-aqua)"
            fillOpacity={view.alive ? '0.34' : '0.16'}
          />
        </g>

        <g className={styles.kelpRight}>
          <path
            d="M334 92 C 324 68, 346 52, 336 22 C 350 40, 354 66, 344 92 Z"
            fill="var(--swatch-sage)"
            fillOpacity={view.alive ? '0.44' : '0.20'}
          />
        </g>

        {/* Smooth sand & pebble floor */}
        <path
          d="M0 78 Q 95 66, 190 76 T 380 74 L 380 92 L 0 92 Z"
          fill="var(--bg-yellow-tint)"
          fillOpacity={view.alive ? '0.88' : '0.52'}
        />
        <ellipse cx="78" cy="83" rx="18" ry="6" fill="var(--border-strong)" fillOpacity="0.45" />
        <ellipse cx="148" cy="86" rx="14" ry="4.5" fill="var(--border-strong)" fillOpacity="0.32" />
        <ellipse cx="246" cy="84" rx="22" ry="6.5" fill="var(--border-strong)" fillOpacity="0.4" />
        <ellipse cx="318" cy="86" rx="15" ry="5" fill="var(--border-strong)" fillOpacity="0.34" />
      </svg>

      {/* Top HUD Pills */}
      <div className={styles.hudTop}>
        <span className={styles.hudPill}>
          <span className={[styles.hudDot, hudDotClass].filter(Boolean).join(' ')} aria-hidden="true" />
          <span>
            {view.tier.label} · {view.fish.length} {view.fish.length === 1 ? 'fish' : 'fish'}
          </span>
        </span>
        <span className={styles.hudPill}>
          {view.alive ? `${view.totalFeeds} fed` : 'Tank needs funds'}
        </span>
      </div>

      {/* Entities: Falling Food Pellets + Swimming Fish */}
      <div className={styles.entityLayer}>
        {pelletIds.map((pid) => (
          <span
            key={pid}
            ref={(el) => {
              if (el) pelletNodeRefs.current.set(pid, el);
              else pelletNodeRefs.current.delete(pid);
            }}
            className={styles.pellet}
            aria-hidden="true"
          />
        ))}

        {view.fish.map((fish) => {
          const suit = SUIT_CATALOG[fish.suitId] ?? SUIT_CATALOG[DEFAULT_SUIT_ID];
          const isSelected = fish.id === selectedFishId;
          return (
            <button
              key={fish.id}
              type="button"
              ref={(el) => {
                if (el) fishNodeRefs.current.set(fish.id, el);
                else fishNodeRefs.current.delete(fish.id);
              }}
              className={styles.fishAnchor}
              onClick={(e) => handleFishClick(e, fish.id)}
              aria-label={`Select ${fish.name}, ${fish.rarityLabel} ${fish.species}`}
            >
              <span
                className={[
                  styles.fishNamePill,
                  isSelected ? styles.fishNamePillSelected : '',
                  fish.hasCrown ? styles.fishNamePillCrowned : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {fish.name}
              </span>

              {!fish.alive ? (
                <svg
                  className={styles.haloBadge}
                  width="22"
                  height="8"
                  viewBox="0 0 22 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  aria-hidden="true"
                >
                  <ellipse cx="11" cy="4" rx="9" ry="2.6" />
                </svg>
              ) : null}

              <div
                ref={(el) => {
                  if (el) spriteNodeRefs.current.set(fish.id, el);
                  else spriteNodeRefs.current.delete(fish.id);
                }}
                className={styles.fishSpriteWrap}
              >
                {isSelected ? <span className={styles.fishSelectedRing} aria-hidden="true" /> : null}

                {fish.hasCrown ? (
                  <svg
                    className={styles.crownBadge}
                    width="18"
                    height="12"
                    viewBox="0 0 18 12"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M2 10.5L1 3.5L5.2 6.5L9 1.5L12.8 6.5L17 3.5L16 10.5H2Z" />
                  </svg>
                ) : null}

                {fish.hasSparkle ? (
                  <>
                    <svg
                      className={[styles.sparkleDot, styles.sparkleA].join(' ')}
                      viewBox="0 0 10 10"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M5 0L6.2 3.8L10 5L6.2 6.2L5 10L3.8 6.2L0 5L3.8 3.8Z" />
                    </svg>
                    <svg
                      className={[styles.sparkleDot, styles.sparkleB].join(' ')}
                      viewBox="0 0 10 10"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M5 0L6.2 3.8L10 5L6.2 6.2L5 10L3.8 6.2L0 5L3.8 3.8Z" />
                    </svg>
                  </>
                ) : null}

                <img
                  src={suit.imageUrl}
                  alt=""
                  className={[
                    styles.fishImg,
                    !fish.alive ? styles.fishImgDead : '',
                    fish.alive && fish.rarity === 'common' ? styles.fishImgSkinny : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  draggable={false}
                />
              </div>
            </button>
          );
        })}

        {bursts.map((b) => (
          <span
            key={b.id}
            className={styles.eatBurst}
            style={{ left: `${b.x.toFixed(1)}px`, top: `${b.y.toFixed(1)}px` }}
            aria-hidden="true"
          >
            {b.label}
          </span>
        ))}
      </div>

      {/* Bottom Interactive Hint or Perished Alert */}
      {view.alive ? (
        <span className={styles.hudHint}>Tap water to drop food</span>
      ) : (
        <div className={styles.deadBanner} onClick={(e) => e.stopPropagation()}>
          <div>
            <span className={styles.deadBannerText}>Your fish perished at zero balance</span>
            <span className={styles.deadBannerSub}>
              Log income or switch to a funded workspace to revive your tank.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
