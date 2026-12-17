import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import styles from './FlowLiveCharacter.module.css';

export type FlowExpression =
  | 'smile'
  | 'curious'
  | 'thinking'
  | 'sad'
  | 'angry'
  | 'surprised';

export interface FlowLiveCharacterProps {
  expression?: FlowExpression;
  size?: number;
  interactive?: boolean;
  lookOffset?: { x: number; y: number };
  pokeSignal?: number;
  onPoke?: () => void;
  className?: string;
}

const MODEL_URL = '/models/flow-mascot.glb?v=2';

// Singleton cached GLTF promise so switching routes (/mascot <-> /chat) is instantaneous
let cachedModelPromise: Promise<THREE.Group> | null = null;

function loadFlowModel(): Promise<THREE.Group> {
  if (!cachedModelPromise) {
    const loader = new GLTFLoader();
    cachedModelPromise = new Promise<THREE.Group>((resolve, reject) => {
      loader.load(
        MODEL_URL,
        (gltf) => resolve(gltf.scene),
        undefined,
        (err) => {
          cachedModelPromise = null;
          reject(err);
        },
      );
    });
  }
  return cachedModelPromise;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

interface RigHandles {
  root: THREE.Object3D;
  dorsal: THREE.Object3D | null;
  tail: THREE.Object3D | null;
  flipperL: THREE.Object3D | null;
  flipperR: THREE.Object3D | null;
  wallet: THREE.Object3D | null;
  eyeGroupL: THREE.Object3D | null;
  eyeGroupR: THREE.Object3D | null;
  pupilL: THREE.Object3D | null;
  pupilR: THREE.Object3D | null;
  lidL: THREE.Object3D | null;
  lidR: THREE.Object3D | null;
  scleraL: THREE.Object3D | null;
  scleraR: THREE.Object3D | null;
  happyArcL: THREE.Object3D | null;
  happyArcR: THREE.Object3D | null;
  browL: THREE.Object3D | null;
  browR: THREE.Object3D | null;
  cheekL: THREE.Object3D | null;
  cheekR: THREE.Object3D | null;
  mouthCurious: THREE.Object3D | null;
  mouthSmile: THREE.Object3D | null;
  mouthSad: THREE.Object3D | null;
  mouthAngry: THREE.Object3D | null;
  mouthSurprised: THREE.Object3D | null;
  teardrop: THREE.Object3D | null;
  bubbles: THREE.Object3D[];
  anger: THREE.Object3D | null;
  coins: THREE.Object3D[];
  // Captured rest transforms so expressions stay relative to Blender rest pose
  baseBrowLY: number;
  baseBrowRY: number;
  baseTeardropY: number;
  baseBubbleYs: number[];
  baseCoinYs: number[];
}

function bindRig(sceneRoot: THREE.Group): RigHandles {
  const get = (name: string) => sceneRoot.getObjectByName(name) ?? null;

  // Enhance PBR material gloss, normal maps & translucency for 1:1 Pixar/Hushroom studio look in Three.js
  sceneRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.envMapIntensity = 0.92;
          if (mat.name.includes('Fin_Pearlescent') || mat.name.includes('Flipper_Jelly')) {
            mat.transparent = true;
            mat.opacity = 0.92;
            mat.roughness = 0.12;
            mat.envMapIntensity = 1.25;
          } else if (mat.name.includes('Eye_Espresso') || mat.name.includes('Eye_Obsidian') || mat.name.includes('Eye_MahoganyRim')) {
            mat.roughness = 0.03;
            mat.envMapIntensity = 1.55;
          } else if (mat.name.includes('Water_Bubble')) {
            mat.transparent = true;
            mat.opacity = 0.54;
            mat.roughness = 0.03;
            mat.metalness = 0.14;
            mat.envMapIntensity = 1.45;
          } else if (mat.name.includes('Teardrop')) {
            mat.transparent = true;
            mat.opacity = 0.88;
            mat.roughness = 0.03;
          } else if (mat.name.includes('Body_Plush')) {
            mat.roughness = 0.86;
            mat.envMapIntensity = 0.58;
          } else if (mat.name.includes('Blazer')) {
            mat.roughness = 0.90;
            mat.envMapIntensity = 0.52;
          } else if (mat.name.includes('Wallet_Leather')) {
            mat.roughness = 0.40;
            mat.envMapIntensity = 0.95;
          }
          mat.needsUpdate = true;
        }
      }
    }
  });

  const browL = get('Brow_Pivot_L');
  const browR = get('Brow_Pivot_R');
  const teardrop = get('Prop_Teardrop');
  const bubbles = [
    get('Prop_Bubble_1'),
    get('Prop_Bubble_2'),
    get('Prop_Bubble_3'),
    get('Prop_Bubble_4'),
  ].filter((b): b is THREE.Object3D => b !== null);
  const coins = [get('Prop_Coin_1'), get('Prop_Coin_2')].filter(
    (c): c is THREE.Object3D => c !== null,
  );

  return {
    root: get('Flow_Root') ?? sceneRoot,
    dorsal: get('Fin_Dorsal_Pivot'),
    tail: get('Fin_Tail_Pivot'),
    flipperL: get('Flipper_Pivot_L'),
    flipperR: get('Flipper_Pivot_R'),
    wallet: get('Wallet_Pivot'),
    eyeGroupL: get('Eye_Group_L'),
    eyeGroupR: get('Eye_Group_R'),
    pupilL: get('Pupil_Pivot_L'),
    pupilR: get('Pupil_Pivot_R'),
    lidL: get('Eyelid_Top_Pivot_L'),
    lidR: get('Eyelid_Top_Pivot_R'),
    scleraL: get('Eye_Sclera_L'),
    scleraR: get('Eye_Sclera_R'),
    happyArcL: get('Eye_HappyArc_L'),
    happyArcR: get('Eye_HappyArc_R'),
    browL,
    browR,
    cheekL: get('Cheek_L'),
    cheekR: get('Cheek_R'),
    mouthCurious: get('Mouth_Curious'),
    mouthSmile: get('Mouth_Smile'),
    mouthSad: get('Mouth_Sad'),
    mouthAngry: get('Mouth_Angry'),
    mouthSurprised: get('Mouth_Surprised'),
    teardrop,
    bubbles,
    anger: get('Prop_Anger'),
    coins,
    baseBrowLY: browL ? browL.position.y : 0.65,
    baseBrowRY: browR ? browR.position.y : 0.65,
    baseTeardropY: teardrop ? teardrop.position.y : 0.08,
    baseBubbleYs: bubbles.map((b) => b.position.y),
    baseCoinYs: coins.map((c) => c.position.y),
  };
}

export function FlowLiveCharacter({
  expression = 'curious',
  size = 116,
  interactive = true,
  lookOffset,
  pokeSignal,
  onPoke,
  className,
}: FlowLiveCharacterProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const expressionRef = useRef<FlowExpression>(expression);
  const lookRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragOrbitRef = useRef<{ active: boolean; startX: number; yaw: number; targetYaw: number }>({
    active: false,
    startX: 0,
    yaw: 0,
    targetYaw: 0,
  });
  const pokeVelocityRef = useRef<number>(0);
  const pokeSquashRef = useRef<number>(0);
  const [loaded, setLoaded] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  expressionRef.current = expression;

  useEffect(() => {
    if (pokeSignal !== undefined && pokeSignal > 0) {
      pokeVelocityRef.current = 4.2;
    }
  }, [pokeSignal]);

  useEffect(() => {
    if (lookOffset) {
      lookRef.current = {
        x: THREE.MathUtils.clamp(lookOffset.x, -1, 1),
        y: THREE.MathUtils.clamp(lookOffset.y, -1, 1),
      };
    }
  }, [lookOffset]);

  // Global gentle pointer tracking so Flow's 3D eyes & head follow naturally
  useEffect(() => {
    if (!interactive || lookOffset) return undefined;
    const handlePointerMove = (e: PointerEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nx = THREE.MathUtils.clamp((e.clientX - cx) / 260, -1, 1);
      const ny = THREE.MathUtils.clamp((e.clientY - cy) / 260, -1, 1);
      lookRef.current = { x: nx, y: ny };
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, [interactive, lookOffset]);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return undefined;

    let disposed = false;
    let rafId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envTexture: THREE.Texture | null = null;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(size, size);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.className = styles.canvas;
    mount.innerHTML = '';
    mount.appendChild(canvas);

    const scene = new THREE.Scene();

    // Soft studio HDR environment reflections (gives glossy eyes & translucent fins true 3D depth!)
    pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTexture;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0.28, 0.14, 5.25);
    camera.lookAt(0.22, 0.0, 0);

    // Warm 1:1 Pixar/Hushroom 3-Point Studio Lighting
    const hemi = new THREE.HemisphereLight(0xfffaf0, 0xc9d7e8, 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7e8, 1.55);
    keyLight.position.set(-2.6, 3.4, 4.4);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbe8f7, 0.78);
    fillLight.position.set(3.2, 1.4, 2.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffdfaa, 1.35);
    rimLight.position.set(0.6, 2.6, -3.6);
    scene.add(rimLight);

    const pivotGroup = new THREE.Group();
    scene.add(pivotGroup);

    let rig: RigHandles | null = null;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    loadFlowModel()
      .then((template) => {
        if (disposed) return;
        const clone = template.clone(true);
        // Clone materials so tint/opacity tweaks stay isolated per mounted Flow instance
        clone.traverse((child) => {
          if (child instanceof THREE.Mesh && child.material) {
            child.material = Array.isArray(child.material)
              ? child.material.map((m) => m.clone())
              : child.material.clone();
          }
        });
        pivotGroup.add(clone);
        rig = bindRig(clone);
        setLoaded(true);
      })
      .catch(() => {
        if (!disposed) setWebglFailed(true);
      });

    const clock = new THREE.Clock();
    let blinkTimer = 1.6;
    let blinkPhase = 0; // 0 = open, >0 = blinking progress

    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);

      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const expr = expressionRef.current;

      const activeRig = rig;
      if (activeRig) {
        // Spring poke squash & stretch physics
        const springK = 150;
        const damping = 12;
        const accel = -springK * pokeSquashRef.current - damping * pokeVelocityRef.current;
        pokeVelocityRef.current += accel * dt;
        pokeSquashRef.current += pokeVelocityRef.current * dt;

        // Release drag orbit smoothly back to gentle 3/4 facing angle
        if (!dragOrbitRef.current.active) {
          dragOrbitRef.current.targetYaw = damp(dragOrbitRef.current.targetYaw, 0, 3.5, dt);
        }
        dragOrbitRef.current.yaw = damp(
          dragOrbitRef.current.yaw,
          dragOrbitRef.current.targetYaw,
          10,
          dt,
        );

        // Autonomous blink timer
        blinkTimer -= dt;
        if (blinkTimer <= 0 && !reducedMotion) {
          blinkPhase = 0.001;
          blinkTimer = 2.6 + Math.random() * 2.4;
        }
        let blinkAmount = 0;
        if (blinkPhase > 0) {
          blinkPhase += dt * 7.2;
          if (blinkPhase >= Math.PI) {
            blinkPhase = 0;
          } else {
            blinkAmount = Math.sin(blinkPhase);
          }
        }

        // 1. EXPRESSION TARGETS (Smoothly damped in real 3D space!)
        const isSmile = expr === 'smile';
        const isThinking = expr === 'thinking';
        const isSad = expr === 'sad';
        const isAngry = expr === 'angry';
        const isSurprised = expr === 'surprised';
        const isCurious = expr === 'curious';

        // Toggle 3D mouth shapes cleanly
        if (activeRig.mouthCurious) activeRig.mouthCurious.visible = isCurious;
        if (activeRig.mouthSmile) activeRig.mouthSmile.visible = isSmile;
        if (activeRig.mouthSad) activeRig.mouthSad.visible = isSad;
        if (activeRig.mouthAngry) activeRig.mouthAngry.visible = isAngry;
        if (activeRig.mouthSurprised) activeRig.mouthSurprised.visible = isSurprised || isThinking;
        if (activeRig.mouthSurprised && isThinking) {
          activeRig.mouthSurprised.scale.setScalar(0.68);
        } else if (activeRig.mouthSurprised) {
          activeRig.mouthSurprised.scale.setScalar(1.06);
        }

        // Toggle closed happy eye arcs vs open glossy 3D eyes
        const showHappyEyes = isSmile;
        if (activeRig.happyArcL) activeRig.happyArcL.visible = showHappyEyes;
        if (activeRig.happyArcR) activeRig.happyArcR.visible = showHappyEyes;
        if (activeRig.scleraL) activeRig.scleraL.visible = !showHappyEyes;
        if (activeRig.scleraR) activeRig.scleraR.visible = !showHappyEyes;
        if (activeRig.pupilL) activeRig.pupilL.visible = !showHappyEyes;
        if (activeRig.pupilR) activeRig.pupilR.visible = !showHappyEyes;
        if (activeRig.lidL) activeRig.lidL.visible = !showHappyEyes;
        if (activeRig.lidR) activeRig.lidR.visible = !showHappyEyes;

        // Eyelid closure (Blender open = -1.72, closed = +0.18)
        let targetLid = -1.72;
        if (isSad) targetLid = -0.84;
        else if (isAngry) targetLid = -0.70;
        else if (isSurprised) targetLid = -1.82;
        const blinkTarget = THREE.MathUtils.lerp(targetLid, 0.18, blinkAmount);
        if (activeRig.lidL) activeRig.lidL.rotation.x = damp(activeRig.lidL.rotation.x, blinkTarget, 22, dt);
        if (activeRig.lidR) activeRig.lidR.rotation.x = damp(activeRig.lidR.rotation.x, blinkTarget, 22, dt);

        // Surprised wide eye pop
        const targetEyeScale = isSurprised ? 1.10 : 1.0;
        if (activeRig.eyeGroupL) {
          const s = damp(activeRig.eyeGroupL.scale.x, targetEyeScale, 12, dt);
          activeRig.eyeGroupL.scale.setScalar(s);
        }
        if (activeRig.eyeGroupR) {
          const s = damp(activeRig.eyeGroupR.scale.x, targetEyeScale, 12, dt);
          activeRig.eyeGroupR.scale.setScalar(s);
        }

        // 3D Pupil Gaze Tracking (Thinking glances up-right, Sad glances down!)
        let gazeX = lookRef.current.x * 0.24;
        let gazeY = lookRef.current.y * 0.20;
        if (isThinking) {
          gazeX = 0.24;
          gazeY = -0.22;
        } else if (isSad) {
          gazeX = 0;
          gazeY = 0.22;
        }
        if (activeRig.pupilL) {
          activeRig.pupilL.rotation.y = damp(activeRig.pupilL.rotation.y, gazeX, 10, dt);
          activeRig.pupilL.rotation.x = damp(activeRig.pupilL.rotation.x, gazeY, 10, dt);
        }
        if (activeRig.pupilR) {
          activeRig.pupilR.rotation.y = damp(activeRig.pupilR.rotation.y, gazeX, 10, dt);
          activeRig.pupilR.rotation.x = damp(activeRig.pupilR.rotation.x, gazeY, 10, dt);
        }

        // Expressive 3D Eyebrow positions & tilts
        let browLY = activeRig.baseBrowLY;
        let browRY = activeRig.baseBrowRY;
        let browLZ = 0;
        let browRZ = 0;
        if (isSmile) {
          browLY += 0.08;
          browRY += 0.08;
          browLZ = 0.08;
          browRZ = -0.08;
        } else if (isThinking) {
          browLY += 0.11;
          browRY -= 0.02;
          browLZ = 0.12;
          browRZ = 0.06;
        } else if (isSad) {
          browLY += 0.04;
          browRY += 0.04;
          browLZ = -0.36;
          browRZ = 0.36;
        } else if (isAngry) {
          browLY -= 0.08;
          browRY -= 0.08;
          browLZ = 0.44;
          browRZ = -0.44;
        } else if (isSurprised) {
          browLY += 0.13;
          browRY += 0.13;
          browLZ = 0.12;
          browRZ = -0.12;
        }
        if (activeRig.browL) {
          activeRig.browL.position.y = damp(activeRig.browL.position.y, browLY, 12, dt);
          activeRig.browL.rotation.z = damp(activeRig.browL.rotation.z, browLZ, 12, dt);
        }
        if (activeRig.browR) {
          activeRig.browR.position.y = damp(activeRig.browR.position.y, browRY, 12, dt);
          activeRig.browR.rotation.z = damp(activeRig.browR.rotation.z, browRZ, 12, dt);
        }

        // Rosy cheek puff scale
        const cheekBoost = isSmile || isAngry ? 1.24 : isSad ? 0.86 : 1.0;
        if (activeRig.cheekL) {
          activeRig.cheekL.scale.x = damp(activeRig.cheekL.scale.x, 0.175 * cheekBoost, 10, dt);
        }
        if (activeRig.cheekR) {
          activeRig.cheekR.scale.x = damp(activeRig.cheekR.scale.x, 0.175 * cheekBoost, 10, dt);
        }

        // 2. LIVE BODY SWIM, BREATHING, FIN WAG & HEAD POSE
        const swimSpeed = isAngry ? 6.5 : isSmile ? 4.2 : isSad ? 1.6 : 2.6;
        const bobAmp = reducedMotion ? 0 : isSmile ? 0.085 : isSad ? 0.03 : 0.055;
        const bobY = Math.sin(t * swimSpeed) * bobAmp;
        const angryShake = isAngry && !reducedMotion ? Math.sin(t * 36) * 0.025 : 0;

        // Iconic 1:1 3/4 hero rest angle (-0.42 rad) matching flow-3d-coach.png so orange scales & sweeping tail shine!
        let targetPitch = lookRef.current.y * 0.12;
        let targetYaw = -0.54 + lookRef.current.x * 0.28 + dragOrbitRef.current.yaw;
        let targetRoll = 0.03;

        if (isCurious) {
          targetRoll = 0.05 + Math.sin(t * 1.4) * 0.025;
        } else if (isThinking) {
          targetRoll = 0.12;
          targetYaw += 0.22;
          targetPitch -= 0.08;
        } else if (isSad) {
          targetPitch += 0.15;
          targetRoll = -0.05;
        } else if (isAngry) {
          targetPitch += 0.07;
          targetRoll = Math.sin(t * 28) * 0.032;
        } else if (isSmile) {
          targetRoll = 0.04 + Math.sin(t * 3.8) * 0.065;
        } else if (isSurprised) {
          targetPitch -= 0.08;
        }

        pivotGroup.position.y = damp(pivotGroup.position.y, bobY + pokeSquashRef.current * 0.25, 10, dt);
        pivotGroup.position.x = damp(pivotGroup.position.x, -0.06 + angryShake, 24, dt);
        pivotGroup.rotation.x = damp(pivotGroup.rotation.x, targetPitch, 8, dt);
        pivotGroup.rotation.y = damp(pivotGroup.rotation.y, targetYaw, 8, dt);
        pivotGroup.rotation.z = damp(pivotGroup.rotation.z, targetRoll, 8, dt);

        // Squash & stretch on poke + subtle breathing
        const breathe = reducedMotion ? 0 : Math.sin(t * 2.4) * 0.015;
        const sx = 1 - pokeSquashRef.current * 0.18 + breathe;
        const sy = 1 + pokeSquashRef.current * 0.20 - breathe * 0.6;
        const sz = 1 - pokeSquashRef.current * 0.16 + breathe;
        pivotGroup.scale.set(sx, sy, sz);

        // Tail swish curved gracefully outward (+0.34 rest curve) just like flow-3d-coach.png!
        if (activeRig.tail) {
          const tailAmp = reducedMotion ? 0 : isSmile ? 0.30 : isAngry ? 0.24 : isSad ? 0.07 : 0.16;
          activeRig.tail.rotation.y = 0.34 + Math.sin(t * (swimSpeed * 1.5)) * tailAmp;
        }
        if (activeRig.dorsal && !reducedMotion) {
          activeRig.dorsal.rotation.z = Math.sin(t * (swimSpeed * 1.1) - 0.6) * 0.10;
        }
        if (activeRig.flipperL && activeRig.flipperR) {
          const flap = reducedMotion
            ? 0
            : isSmile
              ? Math.sin(t * 6.0) * 0.14
              : isSurprised
                ? 0.22
                : Math.sin(t * 2.5) * 0.04;
          activeRig.flipperL.rotation.z = damp(activeRig.flipperL.rotation.z, flap, 10, dt);
          activeRig.flipperR.rotation.z = damp(activeRig.flipperR.rotation.z, -flap, 10, dt);
        }
        if (activeRig.wallet && !reducedMotion) {
          activeRig.wallet.rotation.z = Math.sin(t * 2.6) * 0.04;
        }

        // 3. EMOTIONAL 3D PROPS (Teardrop, Glass Bubbles, Anger Swirl, Spinning Gold Coins!)
        if (activeRig.teardrop) {
          activeRig.teardrop.visible = isSad;
          if (isSad && !reducedMotion) {
            const dropCycle = (t * 0.65) % 1;
            activeRig.teardrop.position.y = activeRig.baseTeardropY - dropCycle * 0.36;
            const s = Math.sin(dropCycle * Math.PI);
            activeRig.teardrop.scale.set(0.78 * s, 1.38 * s, 0.72 * s);
          }
        }

        const showBubbles = isCurious || isSmile || isThinking;
        activeRig.bubbles.forEach((b, idx) => {
          b.visible = showBubbles;
          if (showBubbles && !reducedMotion) {
            const speed = isThinking ? 1.4 : 0.9;
            const offset = ((t * speed + idx * 0.37) % 1);
            b.position.y = activeRig.baseBubbleYs[idx] + Math.sin(offset * Math.PI * 2) * 0.09 + (isThinking ? offset * 0.22 : 0);
            const pulse = 0.88 + Math.sin(t * 3 + idx * 1.4) * 0.14;
            b.scale.setScalar(pulse);
          }
        });

        if (activeRig.anger) {
          activeRig.anger.visible = isAngry;
          if (isAngry && !reducedMotion) {
            const pulse = 1.0 + Math.sin(t * 14) * 0.16;
            activeRig.anger.scale.setScalar(pulse);
            activeRig.anger.rotation.z = Math.sin(t * 12) * 0.12;
          }
        }

        activeRig.coins.forEach((coin, idx) => {
          coin.visible = isSmile;
          if (isSmile && !reducedMotion) {
            coin.rotation.y = t * (3.2 + idx * 0.7);
            coin.position.y = activeRig.baseCoinYs[idx] + Math.sin(t * 3.8 + idx * 2.1) * 0.12;
          }
        });
      }

      renderer?.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      envTexture?.dispose();
      pmrem?.dispose();
      renderer?.dispose();
    };
  }, [size]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    dragOrbitRef.current.active = true;
    dragOrbitRef.current.startX = e.clientX;
  };

  const handlePointerMoveLocal = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !dragOrbitRef.current.active) return;
    const dx = e.clientX - dragOrbitRef.current.startX;
    dragOrbitRef.current.targetYaw = THREE.MathUtils.clamp(dx * 0.012, -0.85, 0.85);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const moved = Math.abs(e.clientX - dragOrbitRef.current.startX);
    dragOrbitRef.current.active = false;
    if (moved < 8) {
      pokeVelocityRef.current = 4.2;
      onPoke?.();
    }
  };

  if (webglFailed) {
    return (
      <button
        type="button"
        className={[styles.fallbackWrap, className].filter(Boolean).join(' ')}
        style={{ width: size, height: size }}
        onClick={onPoke}
        aria-label={`Flow mascot (${expression})`}
      >
        <img
          src="/mascots/flow-3d-coach.png"
          alt="Flow 3D mascot"
          className={styles.fallbackImg}
        />
      </button>
    );
  }

  return (
    <div
      className={[
        styles.stageWrap,
        interactive ? styles.interactive : '',
        loaded ? styles.loaded : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ width: size, height: size }}
      role={interactive ? 'button' : 'img'}
      tabIndex={interactive ? 0 : undefined}
      aria-label={`Live 3D Flow mascot — ${expression} expression. Drag to turn or tap to poke.`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMoveLocal}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        dragOrbitRef.current.active = false;
      }}
      onKeyDown={(e) => {
        if (interactive && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          pokeVelocityRef.current = 4.2;
          onPoke?.();
        }
      }}
    >
      <div ref={containerRef} className={styles.canvasHost} />
    </div>
  );
}
