import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from 'react';
import * as THREE from 'three';
import type { ComputedTankFish, ResolvedAquariumView } from '../../../core/aquarium';
import {
  DEFAULT_FISH_COLOR,
  DEFAULT_SUIT_COLOR,
  DEFAULT_SUIT_ID,
  SUIT_CATALOG,
} from '../../../core/constants';
import type { FishColorId, SuitColorId } from '../../../core/types';
import { useFlowStore } from '../../../state/useFlowStore';
import { webHaptics } from '../../../adapters/web/webHaptics';
import {
  applyFlowAppearance,
  bindFlowRig,
  buildAquariumUnderwaterEnv,
  cloneFlowModel,
  damp,
  loadFlowModel,
  type FlowRigHandles,
} from '../../mascot/flow3dRig';
import styles from './AquariumTank.module.css';

interface FishPhysicsBody {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  phase: number;
  swimPhase: number;
  yaw: number;
  pitch: number;
  roll: number;
  facingRight: boolean;
  eatBounce: number;
  eatSmileTimer: number;
  glanceTimer: number;
  pokeSquash: number;
  pokeVel: number;
  blinkTimer: number;
  blinkPhase: number;
  wobbleSpeed: number;
}

interface SavedMatVisual {
  mat: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  baseOpacity: number;
  baseTransparent: boolean;
}

interface Fish3DInstance {
  id: string;
  pivot: THREE.Group;
  model: THREE.Group;
  rig: FlowRigHandles;
  materials: SavedMatVisual[];
  lastAlive: boolean;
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

const TANK_PAD_X = 56;
const TANK_TOP_Y = 74;
const TANK_BOTTOM_PAD = 68;
const CAMERA_FOV = 30;
const CAMERA_Z = 11.5;
const BASE_FISH_3D_SCALE = 0.86;

// Subtle, natural koi/goldfish tint multipliers for companion fish (lead Flow stays pure 1.0)
const COMPANION_TINTS = [
  null,
  new THREE.Color(1.04, 0.94, 0.90), // warm coral-peach koi
  new THREE.Color(1.06, 1.04, 0.88), // sunlit lemon-gold
  new THREE.Color(0.96, 0.98, 1.05), // pearl-cream koi
  new THREE.Color(1.06, 0.90, 0.86), // sunset goldfish
  new THREE.Color(1.02, 1.00, 0.94), // champagne gold
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function disposeFishInstance(inst: Fish3DInstance, scene: THREE.Scene) {
  scene.remove(inst.pivot);
  inst.model.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
}

function createFish3DInstance(
  id: string,
  index: number,
  template: THREE.Group,
  leadFishColor: FishColorId,
  leadSuitColor: SuitColorId,
): Fish3DInstance {
  const pivot = new THREE.Group();
  const model = cloneFlowModel(template);
  const rig = bindFlowRig(model);

  // Lead companion fish wears the user's customized coat & tailored suit!
  if (index === 0) {
    applyFlowAppearance(model, leadFishColor, leadSuitColor);
  } else {
    applyFlowAppearance(model, 'orange', leadSuitColor);
  }

  const tint = COMPANION_TINTS[index % COMPANION_TINTS.length];
  const materials: SavedMatVisual[] = [];

  model.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material) {
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of list) {
        if (m instanceof THREE.MeshStandardMaterial) {
          if (tint && (m.name.includes('Body_Plush') || m.name.includes('Fin_Pearlescent'))) {
            m.color.multiply(tint);
          }
          materials.push({
            mat: m,
            baseColor: m.color.clone(),
            baseOpacity: m.opacity,
            baseTransparent: m.transparent,
          });
        }
      }
    }
  });

  // Hide static anger prop by default; bubbles & coins are toggled dynamically on swim/eat
  if (rig.anger) rig.anger.visible = false;
  if (rig.teardrop) rig.teardrop.visible = false;
  rig.coins.forEach((c) => {
    c.visible = false;
  });

  pivot.add(model);
  return {
    id,
    pivot,
    model,
    rig,
    materials,
    lastAlive: true,
  };
}

function applyAliveMaterialState(inst: Fish3DInstance, alive: boolean) {
  if (inst.lastAlive === alive) return;
  inst.lastAlive = alive;
  for (const item of inst.materials) {
    if (alive) {
      item.mat.color.copy(item.baseColor);
      item.mat.opacity = item.baseOpacity;
      item.mat.transparent = item.baseTransparent;
    } else {
      const lum =
        item.baseColor.r * 0.299 + item.baseColor.g * 0.587 + item.baseColor.b * 0.114;
      item.mat.color.setRGB(lum * 0.88 + 0.08, lum * 0.90 + 0.09, lum * 0.94 + 0.10);
      item.mat.transparent = true;
      item.mat.opacity = Math.min(item.baseOpacity, 0.68);
    }
    item.mat.needsUpdate = true;
  }
}

export function AquariumTank({
  view,
  selectedFishId,
  feedSignal,
  onSelectFish,
  onPelletEaten,
}: AquariumTankProps) {
  const fishColor = useFlowStore((s) => s.snapshot.mascotPrefs.fishColor ?? DEFAULT_FISH_COLOR);
  const suitColor = useFlowStore((s) => s.snapshot.mascotPrefs.suitColor ?? DEFAULT_SUIT_COLOR);
  const appearanceRef = useRef<{ fishColor: FishColorId; suitColor: SuitColorId }>({
    fishColor,
    suitColor,
  });
  appearanceRef.current = { fishColor, suitColor };

  const tankRef = useRef<HTMLDivElement | null>(null);
  const webglHostRef = useRef<HTMLDivElement | null>(null);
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
  const [webglReady, setWebglReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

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

  // Ensure every visible fish has an initialized 3D physics body
  useEffect(() => {
    const tankEl = tankRef.current;
    const width = tankEl ? tankEl.clientWidth : 340;
    const height = tankEl ? tankEl.clientHeight : 292;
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
          TANK_TOP_Y + 38 + (idx % 3) * 40,
          TANK_TOP_Y,
          height - TANK_BOTTOM_PAD,
        );
        const facingRight = idx % 2 === 0;
        const startZ = idx === 0 ? 0.18 : ((idx % 3) - 1) * 0.28;
        existing.set(fish.id, {
          id: fish.id,
          x: startX,
          y: startY,
          z: startZ,
          vx: (facingRight ? 1 : -1) * (28 + idx * 4),
          vy: 0,
          vz: 0,
          targetX: clamp(width * (1 - fraction), TANK_PAD_X, width - TANK_PAD_X),
          targetY: startY,
          targetZ: startZ,
          phase: idx * 1.45,
          swimPhase: idx * 2.1,
          yaw: facingRight ? 1.02 : -1.02,
          pitch: 0,
          roll: 0,
          facingRight,
          eatBounce: 0,
          eatSmileTimer: 0,
          glanceTimer: idx === 0 ? 1.6 : 0,
          pokeSquash: 0,
          pokeVel: 0,
          blinkTimer: 1.4 + idx * 0.9,
          blinkPhase: 0,
          wobbleSpeed: 2.2 + (idx % 3) * 0.45,
        });
      }
    });
  }, [view.fish]);

  // Unified 60fps 3D WebGL + Aquarium Physics Loop
  useEffect(() => {
    const tankEl = tankRef.current;
    const webglHost = webglHostRef.current;
    if (!tankEl) return undefined;

    let disposed = false;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    let renderer: THREE.WebGLRenderer | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envTexture: THREE.Texture | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let causticLight: THREE.DirectionalLight | null = null;
    let templateModel: THREE.Group | null = null;
    const fish3dMap = new Map<string, Fish3DInstance>();
    const projVec = new THREE.Vector3();

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let tankW = Math.max(240, tankEl.clientWidth || 340);
    let tankH = Math.max(200, tankEl.clientHeight || 292);

    // Initialize full-tank WebGL 3D aquarium stage
    if (webglHost) {
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        renderer.setPixelRatio(dpr);
        renderer.setSize(tankW, tankH, false);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.12;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);

        const canvas = renderer.domElement;
        canvas.className = styles.webglCanvas;
        webglHost.innerHTML = '';
        webglHost.appendChild(canvas);

        scene = new THREE.Scene();
        pmrem = new THREE.PMREMGenerator(renderer);
        envTexture = buildAquariumUnderwaterEnv(pmrem);
        scene.environment = envTexture;

        camera = new THREE.PerspectiveCamera(CAMERA_FOV, tankW / tankH, 0.1, 40);
        camera.position.set(0, 0, CAMERA_Z);
        camera.lookAt(0, 0, 0);

        // Sunlit underwater 3-point + aquatic caustic lighting
        const hemi = new THREE.HemisphereLight(0xeef9ff, 0xd8cba8, 1.25);
        scene.add(hemi);

        causticLight = new THREE.DirectionalLight(0xfff7e2, 2.05);
        causticLight.position.set(-2.2, 5.2, 4.8);
        scene.add(causticLight);

        const waterFill = new THREE.DirectionalLight(0xbbe4ff, 0.95);
        waterFill.position.set(4.0, 1.4, 3.6);
        scene.add(waterFill);

        const goldenRim = new THREE.DirectionalLight(0xffc970, 1.85);
        goldenRim.position.set(1.2, 3.2, -4.5);
        scene.add(goldenRim);

        loadFlowModel()
          .then((loaded) => {
            if (disposed) return;
            templateModel = loaded;
            setWebglReady(true);
          })
          .catch(() => {
            if (!disposed) setWebglFailed(true);
          });
      } catch {
        setWebglFailed(true);
      }
    }

    // Keep WebGL viewport & perspective aspect locked to tank size on resize
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nextW = Math.max(240, Math.round(entry.contentRect.width));
      const nextH = Math.max(200, Math.round(entry.contentRect.height));
      if (nextW === tankW && nextH === tankH) return;
      tankW = nextW;
      tankH = nextH;
      if (renderer && camera) {
        camera.aspect = tankW / tankH;
        camera.updateProjectionMatrix();
        renderer.setSize(tankW, tankH, false);
      }
    });
    resizeObserver.observe(tankEl);

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const width = tankW;
      const height = tankH;
      const minX = TANK_PAD_X;
      const maxX = Math.max(minX + 12, width - TANK_PAD_X);
      const minY = TANK_TOP_Y;
      const maxY = Math.max(minY + 12, height - TANK_BOTTOM_PAD);

      const currentView = viewRef.current;
      const pellets = pelletsRef.current;
      let pelletsChanged = false;

      // Sync 3D fish instances in the WebGL scene with currentView.fish
      if (scene && templateModel) {
        const activeIds = new Set(currentView.fish.map((f) => f.id));
        for (const [id, inst] of Array.from(fish3dMap.entries())) {
          if (!activeIds.has(id)) {
            disposeFishInstance(inst, scene);
            fish3dMap.delete(id);
          }
        }
        currentView.fish.forEach((fish, idx) => {
          if (!fish3dMap.has(fish.id) && templateModel && scene) {
            const inst = createFish3DInstance(
              fish.id,
              idx,
              templateModel,
              appearanceRef.current.fishColor,
              appearanceRef.current.suitColor,
            );
            scene.add(inst.pivot);
            fish3dMap.set(fish.id, inst);
          }
        });
      }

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

      // Compute visible 3D world bounds at z = 0 for exact pixel <-> world mapping
      const visH = 2 * CAMERA_Z * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));
      const visW = visH * (width / height);

      // Gentle animated underwater sunlit caustic shimmer on the 3D scene
      if (causticLight && !reducedMotion) {
        causticLight.position.x = -2.2 + Math.sin(elapsed * 1.15) * 1.4;
        causticLight.intensity =
          (currentView.waterClarity === 'radiant'
            ? 2.25
            : currentView.waterClarity === 'murky'
              ? 1.35
              : 2.0) +
          Math.sin(elapsed * 2.4) * 0.16;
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
        body.eatBounce = Math.max(0, body.eatBounce - dt * 2.4);
        body.eatSmileTimer = Math.max(0, body.eatSmileTimer - dt);
        body.glanceTimer = Math.max(0, body.glanceTimer - dt);

        // Spring physics for interactive poke / chomp squash & stretch
        const accel = -140 * body.pokeSquash - 11 * body.pokeVel;
        body.pokeVel += accel * dt;
        body.pokeSquash += body.pokeVel * dt;

        let chasedPellet: PelletBody | null = null;

        if (!meta.alive) {
          // Perished state: float gently belly-up near top surface
          const floatTargetY = 72 + Math.sin(body.phase * 0.7) * 5;
          body.vy += (floatTargetY - body.y) * 2.4 * dt;
          body.vy *= 0.9;
          body.vx *= 0.94;
          body.x = clamp(body.x + body.vx * dt + Math.sin(body.phase * 0.5) * 4 * dt, minX, maxX);
          body.y = clamp(body.y + body.vy * dt, 56, maxY);
          body.z = damp(body.z, 0.05, 1.5, dt);
        } else {
          // Look for nearest uneaten food pellet
          let nearestDistSq = Number.POSITIVE_INFINITY;
          for (const p of pellets) {
            if (p.eaten) continue;
            const dx = p.x - body.x;
            const dy = p.y - body.y;
            const dSq = dx * dx + dy * dy;
            if (dSq < nearestDistSq) {
              nearestDistSq = dSq;
              chasedPellet = p;
            }
          }

          if (chasedPellet) {
            const dx = chasedPellet.x - body.x;
            const dy = chasedPellet.y - body.y;
            const dist = Math.hypot(dx, dy) || 1;
            const chaseSpeed = meta.rarity === 'common' ? 92 : 124;
            const desiredVx = (dx / dist) * chaseSpeed;
            const desiredVy = (dy / dist) * chaseSpeed;
            body.vx += (desiredVx - body.vx) * Math.min(1, dt * 5.2);
            body.vy += (desiredVy - body.vy) * Math.min(1, dt * 5.2);
            body.targetZ = 0.25; // glide slightly forward when chasing pellets

            if (dist < 32) {
              chasedPellet.eaten = true;
              pelletsChanged = true;
              body.eatBounce = 1;
              body.eatSmileTimer = 2.0;
              body.pokeVel = 4.6;
              webHaptics.light();
              onPelletEatenRef.current(meta.id);

              const burstId = nextBurstIdRef.current++;
              const bx = body.x;
              const by = body.y - 22;
              setBursts((prev) => [...prev.slice(-4), { id: burstId, x: bx, y: by, label: '+Fed' }]);
              window.setTimeout(() => {
                setBursts((prev) => prev.filter((item) => item.id !== burstId));
              }, 920);
            }
          } else {
            // Calm cruising wander between 3D targets
            const dx = body.targetX - body.x;
            const dy = body.targetY - body.y;
            const dist = Math.hypot(dx, dy);

            if (dist < 26) {
              body.targetX = minX + Math.random() * (maxX - minX);
              body.targetY = minY + Math.random() * (maxY - minY);
              body.targetZ = meta.isLead
                ? -0.15 + Math.random() * 0.55
                : -0.45 + Math.random() * 0.75;
              // Occasionally glance toward the glass at a waypoint
              if (Math.random() < 0.28) {
                body.glanceTimer = 1.4;
              }
            }

            const cruiseSpeed =
              meta.rarity === 'common'
                ? 26
                : meta.rarity === 'legendary'
                  ? 44
                  : 36;

            const desiredVx = dist > 1 ? (dx / dist) * cruiseSpeed : 0;
            const desiredVy = dist > 1 ? (dy / dist) * (cruiseSpeed * 0.68) : 0;
            body.vx += (desiredVx - body.vx) * Math.min(1, dt * 2.1);
            body.vy += (desiredVy - body.vy) * Math.min(1, dt * 2.1);
          }

          body.x += body.vx * dt;
          body.y += (body.vy + Math.sin(body.phase * 1.35) * 9.5) * dt;
          body.z = damp(body.z, body.targetZ, 1.3, dt);

          // Gentle school separation so fish spread gracefully across the tank
          for (const other of bodiesRef.current.values()) {
            if (other.id === body.id) continue;
            const sdx = body.x - other.x;
            const sdy = body.y - other.y;
            const sDist = Math.hypot(sdx, sdy);
            const minGap = 78;
            if (sDist > 0.1 && sDist < minGap) {
              const push = ((minGap - sDist) / minGap) * 52 * dt;
              body.x += (sdx / sDist) * push;
              body.y += (sdy / sDist) * push;
            }
          }

          // Gentle glass wall bounce
          if (body.x < minX) {
            body.x = minX;
            body.vx = Math.abs(body.vx) + 16;
          } else if (body.x > maxX) {
            body.x = maxX;
            body.vx = -Math.abs(body.vx) - 16;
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

        const speed = Math.hypot(body.vx, body.vy);
        const speedNorm = clamp(speed / 95, 0, 1.3);
        body.swimPhase += dt * (meta.alive ? 3.4 + speedNorm * 6.2 : 1.1);

        // Update 3D model instance if active
        const inst = fish3dMap.get(body.id);
        let anchorScreenX = body.x;
        let anchorScreenY = body.y;

        if (inst && camera) {
          applyAliveMaterialState(inst, meta.alive);

          // Map tank pixel coordinates to 3D world coordinates
          const wx = (body.x / width - 0.5) * visW;
          const wy = (0.5 - body.y / height) * visH;
          const wz = body.z;

          // Subtle floating buoyancy bob in 3D space
          const floatBob = reducedMotion ? 0 : Math.sin(body.phase * 1.6) * 0.045;
          inst.pivot.position.set(wx, wy + floatBob + body.pokeSquash * 0.18, wz);

          // 3D Orientation: natural 3/4-profile swimming yaw that turns smoothly through front (+Z)!
          let targetYaw = body.facingRight ? 0.94 : -0.94;
          if (!meta.alive) {
            targetYaw = body.facingRight ? 0.78 : -0.78;
          } else if (body.eatSmileTimer > 0.4 || body.glanceTimer > 0) {
            // Turn playfully toward the glass so the user sees Flow's cute face & smile!
            targetYaw = body.facingRight ? 0.46 : -0.46;
          } else if (chasedPellet) {
            targetYaw = body.facingRight ? 1.12 : -1.12;
          }

          const yawLambda = chasedPellet ? 6.5 : 3.6;
          body.yaw = damp(body.yaw, targetYaw, yawLambda, dt);

          // Pitch follows vertical swim velocity (up = nose up, down = nose down)
          const targetPitch = !meta.alive
            ? 0.08 + Math.sin(elapsed * 0.9 + body.phase) * 0.05
            : clamp(body.vy * 0.0044, -0.34, 0.34) + (body.eatSmileTimer > 0 ? -0.06 : 0);
          body.pitch = damp(body.pitch, targetPitch, 6.0, dt);

          // Roll banks into turns (or flips belly-up when perished!)
          const yawDelta = targetYaw - body.yaw;
          const targetRoll = !meta.alive
            ? Math.PI + Math.sin(elapsed * 1.1 + body.phase) * 0.14
            : clamp(-yawDelta * 0.14, -0.24, 0.24) +
              (reducedMotion ? 0 : Math.sin(body.swimPhase * 0.5) * 0.035);
          body.roll = damp(body.roll, targetRoll, 5.5, dt);

          // S-curve hydrodynamic body counter-yaw synced with tail propulsion
          const sCurveYaw =
            !meta.alive || reducedMotion
              ? 0
              : Math.sin(body.swimPhase + 0.85) * (0.045 + speedNorm * 0.065);

          inst.pivot.rotation.set(body.pitch, body.yaw + sCurveYaw, body.roll);

          // Wealth-scaled & hunger-shaped 3D body + juicy squash/stretch on chomp/poke
          const breathe = reducedMotion || !meta.alive ? 0 : Math.sin(body.phase * 1.8) * 0.014;
          const squashX = 1 - body.pokeSquash * 0.14 + breathe;
          const squashY = 1 + body.pokeSquash * 0.16 - breathe * 0.5;
          const squashZ = 1 - body.pokeSquash * 0.12 + breathe;
          const sx3d = BASE_FISH_3D_SCALE * meta.scaleX * squashX;
          const sy3d = BASE_FISH_3D_SCALE * meta.scaleY * squashY;
          const sz3d = BASE_FISH_3D_SCALE * ((meta.scaleX + meta.scaleY) * 0.5) * squashZ;
          inst.pivot.scale.set(sx3d, sy3d, sz3d);

          // Animate 3D Rig: Tail, Dorsal Fin, Flippers, Wallet, Eyes, Brows, Mouth, Props!
          const rig = inst.rig;

          // Active hydrodynamic tail beat (faster & wider when chasing food or turning!)
          if (rig.tail) {
            if (!meta.alive) {
              rig.tail.rotation.y = Math.sin(elapsed * 0.9 + body.phase) * 0.08;
            } else {
              const turnBoost = Math.min(0.22, Math.abs(yawDelta) * 0.18);
              const tailAmp = reducedMotion ? 0 : 0.22 + speedNorm * 0.24 + turnBoost;
              rig.tail.rotation.y = Math.sin(body.swimPhase) * tailAmp;
            }
          }

          // Dorsal fin trailing fluid wave
          if (rig.dorsal) {
            const dorsalAmp = !meta.alive || reducedMotion ? 0.02 : 0.09 + speedNorm * 0.12;
            rig.dorsal.rotation.z = Math.sin(body.swimPhase - 1.1) * dorsalAmp;
          }

          // Pectoral flippers rowing / fluttering
          if (rig.flipperL && rig.flipperR) {
            const flap =
              !meta.alive || reducedMotion
                ? 0.06
                : body.eatSmileTimer > 0
                  ? Math.sin(elapsed * 12) * 0.20
                  : Math.sin(body.swimPhase * 0.85) * (0.10 + speedNorm * 0.12);
            rig.flipperL.rotation.z = damp(rig.flipperL.rotation.z, flap, 10, dt);
            rig.flipperR.rotation.z = damp(rig.flipperR.rotation.z, -flap, 10, dt);
          }

          // Buoyant wallet sway
          if (rig.wallet && !reducedMotion) {
            rig.wallet.rotation.z = Math.sin(body.swimPhase * 0.5) * (meta.alive ? 0.05 : 0.015);
          }

          // Autonomous blinking
          body.blinkTimer -= dt;
          if (body.blinkTimer <= 0 && meta.alive && !reducedMotion) {
            body.blinkPhase = 0.001;
            body.blinkTimer = 2.4 + Math.random() * 2.8;
          }
          let blinkAmount = 0;
          if (body.blinkPhase > 0) {
            body.blinkPhase += dt * 7.5;
            if (body.blinkPhase >= Math.PI) {
              body.blinkPhase = 0;
            } else {
              blinkAmount = Math.sin(body.blinkPhase);
            }
          }

          // Live 3D Expression states
          const isHappyArc = meta.alive && body.eatSmileTimer > 0;
          const isExcited = meta.alive && !isHappyArc && chasedPellet !== null;
          const isSad = !meta.alive || meta.moodState === 'skinny' || meta.moodState === 'hungry';
          const isThriving = meta.alive && meta.moodState === 'thriving';

          if (rig.happyArcL) rig.happyArcL.visible = isHappyArc;
          if (rig.happyArcR) rig.happyArcR.visible = isHappyArc;
          if (rig.scleraL) rig.scleraL.visible = !isHappyArc;
          if (rig.scleraR) rig.scleraR.visible = !isHappyArc;
          if (rig.corneaL) rig.corneaL.visible = !isHappyArc;
          if (rig.corneaR) rig.corneaR.visible = !isHappyArc;
          if (rig.pupilL) rig.pupilL.visible = !isHappyArc;
          if (rig.pupilR) rig.pupilR.visible = !isHappyArc;
          if (rig.lidL) rig.lidL.visible = !isHappyArc;
          if (rig.lidR) rig.lidR.visible = !isHappyArc;

          // Mouth shape
          if (rig.mouthSmile) rig.mouthSmile.visible = isHappyArc || (isThriving && !isExcited);
          if (rig.mouthSurprised) {
            rig.mouthSurprised.visible = isExcited;
            rig.mouthSurprised.scale.setScalar(0.92);
          }
          if (rig.mouthSad) rig.mouthSad.visible = isSad && !isHappyArc && !isExcited;
          if (rig.mouthCurious) {
            rig.mouthCurious.visible = !isHappyArc && !isExcited && !isSad && !isThriving;
          }
          if (rig.mouthAngry) rig.mouthAngry.visible = false;

          // Eyelids
          let targetLid = -1.72;
          if (!meta.alive) targetLid = -0.35;
          else if (isSad) targetLid = -0.92;
          else if (isExcited) targetLid = -1.84;
          const blinkTarget = THREE.MathUtils.lerp(targetLid, 0.18, blinkAmount);
          if (rig.lidL) rig.lidL.rotation.x = damp(rig.lidL.rotation.x, blinkTarget, 22, dt);
          if (rig.lidR) rig.lidR.rotation.x = damp(rig.lidR.rotation.x, blinkTarget, 22, dt);

          // Wide excited eyes when chasing food
          const targetEyeScale = isExcited ? 1.09 : 1.0;
          if (rig.eyeGroupL) {
            rig.eyeGroupL.scale.setScalar(damp(rig.eyeGroupL.scale.x, targetEyeScale, 10, dt));
          }
          if (rig.eyeGroupR) {
            rig.eyeGroupR.scale.setScalar(damp(rig.eyeGroupR.scale.x, targetEyeScale, 10, dt));
          }

          // 3D Pupil gaze tracks nearest pellet or forward swimming path
          let gazeX = 0;
          let gazeY = 0;
          if (chasedPellet) {
            const pdx = chasedPellet.x - body.x;
            const pdy = chasedPellet.y - body.y;
            gazeX = clamp((pdx / 120) * (body.facingRight ? 0.14 : -0.14), -0.22, 0.22);
            gazeY = clamp(pdy / 140, -0.22, 0.22);
          } else if (isSad) {
            gazeY = 0.18;
          }
          if (rig.pupilL) {
            rig.pupilL.rotation.y = damp(rig.pupilL.rotation.y, rig.basePupilLY + gazeX, 10, dt);
            rig.pupilL.rotation.x = damp(rig.pupilL.rotation.x, gazeY, 10, dt);
          }
          if (rig.pupilR) {
            rig.pupilR.rotation.y = damp(rig.pupilR.rotation.y, rig.basePupilRY + gazeX, 10, dt);
            rig.pupilR.rotation.x = damp(rig.pupilR.rotation.x, gazeY, 10, dt);
          }

          // Eyebrows
          let browLY = rig.baseBrowLY;
          let browRY = rig.baseBrowRY;
          let browLZ = 0;
          let browRZ = 0;
          if (isHappyArc || isExcited) {
            browLY += 0.10;
            browRY += 0.10;
            browLZ = 0.10;
            browRZ = -0.10;
          } else if (isSad) {
            browLY += 0.03;
            browRY += 0.03;
            browLZ = -0.34;
            browRZ = 0.34;
          }
          if (rig.browL) {
            rig.browL.position.y = damp(rig.browL.position.y, browLY, 12, dt);
            rig.browL.rotation.z = damp(rig.browL.rotation.z, browLZ, 12, dt);
          }
          if (rig.browR) {
            rig.browR.position.y = damp(rig.browR.position.y, browRY, 12, dt);
            rig.browR.rotation.z = damp(rig.browR.rotation.z, browRZ, 12, dt);
          }

          // Rosy cheeks
          const cheekBoost = isHappyArc || isThriving ? 1.24 : isSad ? 0.85 : 1.0;
          if (rig.cheekL) rig.cheekL.scale.x = damp(rig.cheekL.scale.x, 0.175 * cheekBoost, 10, dt);
          if (rig.cheekR) rig.cheekR.scale.x = damp(rig.cheekR.scale.x, 0.175 * cheekBoost, 10, dt);

          // 3D Props: subtle water bubbles when alive, spinning gold coins on eat/thriving!
          const showBubbles = meta.alive && (isHappyArc || isThriving || meta.isLead);
          rig.bubbles.forEach((b, bIdx) => {
            b.visible = showBubbles;
            if (showBubbles && !reducedMotion) {
              const offset = (elapsed * 0.75 + bIdx * 0.37 + body.phase) % 1;
              b.position.y = rig.baseBubbleYs[bIdx] + Math.sin(offset * Math.PI * 2) * 0.08;
              b.scale.setScalar(0.72 + Math.sin(elapsed * 2.8 + bIdx) * 0.14);
            }
          });

          const showCoins = meta.alive && body.eatSmileTimer > 0;
          rig.coins.forEach((coin, cIdx) => {
            coin.visible = showCoins;
            if (showCoins && !reducedMotion) {
              coin.rotation.y = elapsed * (4.2 + cIdx * 0.9);
              coin.position.y = rig.baseCoinYs[cIdx] + Math.sin(elapsed * 5.0 + cIdx * 2.0) * 0.14;
            }
          });

          if (rig.teardrop) {
            rig.teardrop.visible = !meta.alive;
          }

          // Project 3D position back to 2D screen coordinates so name pill & hitbox stay 100% locked!
          projVec.set(wx, wy + floatBob, wz).project(camera);
          anchorScreenX = (projVec.x * 0.5 + 0.5) * width;
          anchorScreenY = (-projVec.y * 0.5 + 0.5) * height;
        }

        // Write imperative DOM transform to fish anchor (upright so name pill never flips)
        const anchorNode = fishNodeRefs.current.get(body.id);
        if (anchorNode) {
          anchorNode.style.transform = `translate3d(${anchorScreenX.toFixed(1)}px, ${anchorScreenY.toFixed(1)}px, 0)`;
        }

        // Fallback 2D sprite transform (only used if WebGL is unavailable)
        const spriteNode = spriteNodeRefs.current.get(body.id);
        if (spriteNode) {
          if (inst) {
            // Keep overlay badges upright & softly scaled to match 3D depth
            const depthScale = clamp(1 + body.z * 0.12, 0.9, 1.12);
            spriteNode.style.transform = `scale(${(meta.scaleX * depthScale).toFixed(3)})`;
          } else {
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
      }

      if (renderer && scene && camera) {
        renderer.render(scene, camera);
      }

      if (pelletsChanged) {
        setPelletIds(pellets.map((p) => p.id));
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      if (scene) {
        for (const inst of fish3dMap.values()) {
          disposeFishInstance(inst, scene);
        }
        fish3dMap.clear();
      }
      envTexture?.dispose();
      pmrem?.dispose();
      renderer?.dispose();
    };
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
      body.pokeVel = 4.2;
      body.glanceTimer = 1.8;
      body.eatSmileTimer = 1.2;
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

  const show2dFallback = webglFailed || !webglReady;

  return (
    <div
      ref={tankRef}
      className={tankClass}
      onClick={handleTankClick}
      role="region"
      aria-label={`Flow Aquarium tank with ${view.fish.length} live 3D fish. ${view.alive ? 'Click water to drop food.' : 'Balance is zero; add income to revive.'}`}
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

      {/* Live 3D WebGL Swimming Fish Stage */}
      {!webglFailed ? (
        <div
          ref={webglHostRef}
          className={[styles.webglHost, webglReady ? styles.webglHostReady : '']
            .filter(Boolean)
            .join(' ')}
          aria-hidden="true"
        />
      ) : null}

      {/* Top HUD Pills */}
      <div className={styles.hudTop}>
        <span className={styles.hudPill}>
          <span className={[styles.hudDot, hudDotClass].filter(Boolean).join(' ')} aria-hidden="true" />
          <span>
            {view.tier.label} · {view.fish.length} fish
          </span>
        </span>
        <span className={styles.hudPill}>
          {view.alive ? `${view.totalFeeds} fed` : 'Tank needs funds'}
        </span>
      </div>

      {/* Entities: Falling Food Pellets + Interactive Hitboxes & Upright Name Pills */}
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
                {isSelected && show2dFallback ? (
                  <span className={styles.fishSelectedRing} aria-hidden="true" />
                ) : null}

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

                {show2dFallback ? (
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
                ) : null}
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
