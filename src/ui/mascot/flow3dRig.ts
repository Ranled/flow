import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { FishColorId, SuitColorId } from '../../core/types';

export const FLOW_MODEL_URL = '/models/flow-mascot.glb?v=4';

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

/**
 * Helper to upgrade a glTF MeshStandardMaterial into a physical clearcoat/sheen material
 * while preserving all embedded albedo, normal, and roughness maps cleanly.
 */
export function upgradeToPhysical(
  src: THREE.MeshStandardMaterial,
  opts: THREE.MeshPhysicalMaterialParameters,
): THREE.MeshPhysicalMaterial {
  const phys = new THREE.MeshPhysicalMaterial({
    name: src.name,
    color: src.color.clone(),
    map: src.map,
    normalMap: src.normalMap,
    normalScale: src.normalScale ? src.normalScale.clone() : new THREE.Vector2(1, 1),
    roughnessMap: src.roughnessMap,
    metalnessMap: src.metalnessMap,
    aoMap: src.aoMap,
    emissive: src.emissive.clone(),
    emissiveIntensity: src.emissiveIntensity,
    roughness: src.roughness,
    metalness: src.metalness,
    side: src.side,
    ...opts,
  });
  src.dispose();
  return phys;
}

/**
 * Custom negative-fill studio softbox environment for PMREMGenerator:
 * gives Flow's glossy spherical corneas crisp dual circular studio catchlights
 * and translucent peach fins luminous warm rim sheen at 60fps in WebGL.
 */
export function buildStudioSoftboxEnv(pmrem: THREE.PMREMGenerator): THREE.Texture {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x161820);

  const skyGeo = new THREE.SphereGeometry(12, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({
    color: 0x3b3835,
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  // 1. Large circular upper-left main key octabox (primary eye catchlight + golden skin luster)
  const keyGeo = new THREE.CircleGeometry(2.2, 32);
  const keyMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(7.0, 6.6, 5.8),
    side: THREE.DoubleSide,
  });
  const keyMesh = new THREE.Mesh(keyGeo, keyMat);
  keyMesh.position.set(-4.2, 4.4, 5.8);
  keyMesh.lookAt(0, 0, 0);
  envScene.add(keyMesh);

  // 2. Small crisp lower-right sparkle bounce (secondary jewel catchlight)
  const sparkleGeo = new THREE.CircleGeometry(0.65, 24);
  const sparkleMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(5.0, 5.1, 5.3),
    side: THREE.DoubleSide,
  });
  const sparkleMesh = new THREE.Mesh(sparkleGeo, sparkleMat);
  sparkleMesh.position.set(4.6, -1.2, 5.6);
  sparkleMesh.lookAt(0, 0, 0);
  envScene.add(sparkleMesh);

  // 3. Vibrant sunlit golden rim panel behind character
  const rimGeo = new THREE.CircleGeometry(3.8, 32);
  const rimMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(4.6, 3.2, 1.6),
    side: THREE.DoubleSide,
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.position.set(1.6, 3.6, -6.2);
  rimMesh.lookAt(0, 0, 0);
  envScene.add(rimMesh);

  // 4. Crisp cool-sky side fill panel
  const fillGeo = new THREE.PlaneGeometry(5.5, 4.0);
  const fillMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.4, 1.65, 2.0),
    side: THREE.DoubleSide,
  });
  const fillMesh = new THREE.Mesh(fillGeo, fillMat);
  fillMesh.position.set(6.5, 1.8, 1.2);
  fillMesh.lookAt(0, 0, 0);
  envScene.add(fillMesh);

  const tex = pmrem.fromScene(envScene, 0.025).texture;
  skyGeo.dispose();
  skyMat.dispose();
  keyGeo.dispose();
  keyMat.dispose();
  sparkleGeo.dispose();
  sparkleMat.dispose();
  rimGeo.dispose();
  rimMat.dispose();
  fillGeo.dispose();
  fillMat.dispose();
  return tex;
}

/**
 * Sunlit underwater aquarium HDR environment for PMREMGenerator:
 * gives swimming 3D fish luminous sunlit water-surface highlights on their scales,
 * glossy aqua-tinted eye catchlights, and warm golden rim glow through translucent fins.
 */
export function buildAquariumUnderwaterEnv(pmrem: THREE.PMREMGenerator): THREE.Texture {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x1b3346);

  // Soft aquatic water-column dome
  const domeGeo = new THREE.SphereGeometry(12, 24, 16);
  const domeMat = new THREE.MeshBasicMaterial({
    color: 0x3a647a,
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // Overhead sunlit water surface caustic panel
  const surfaceGeo = new THREE.CircleGeometry(4.4, 32);
  const surfaceMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(6.6, 6.9, 6.2),
    side: THREE.DoubleSide,
  });
  const surfaceMesh = new THREE.Mesh(surfaceGeo, surfaceMat);
  surfaceMesh.position.set(-1.2, 6.4, 2.8);
  surfaceMesh.lookAt(0, 0, 0);
  envScene.add(surfaceMesh);

  // Front-left crisp glass reflection (bright eye catchlight)
  const keyGeo = new THREE.CircleGeometry(1.9, 32);
  const keyMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(6.2, 6.0, 5.5),
    side: THREE.DoubleSide,
  });
  const keyMesh = new THREE.Mesh(keyGeo, keyMat);
  keyMesh.position.set(-4.0, 3.2, 6.2);
  keyMesh.lookAt(0, 0, 0);
  envScene.add(keyMesh);

  // Front-right secondary eye sparkle
  const sparkleGeo = new THREE.CircleGeometry(0.75, 24);
  const sparkleMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(4.5, 5.4, 5.8),
    side: THREE.DoubleSide,
  });
  const sparkleMesh = new THREE.Mesh(sparkleGeo, sparkleMat);
  sparkleMesh.position.set(4.4, 1.2, 5.8);
  sparkleMesh.lookAt(0, 0, 0);
  envScene.add(sparkleMesh);

  // Warm sunlit back-rim for glowing translucent fins & orange scales
  const rimGeo = new THREE.CircleGeometry(4.0, 32);
  const rimMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(5.0, 3.8, 2.0),
    side: THREE.DoubleSide,
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.position.set(1.4, 3.8, -5.8);
  rimMesh.lookAt(0, 0, 0);
  envScene.add(rimMesh);

  // Warm sand floor bounce from below
  const floorGeo = new THREE.CircleGeometry(4.8, 24);
  const floorMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.9, 1.75, 1.35),
    side: THREE.DoubleSide,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, -6.2, 1.0);
  floorMesh.lookAt(0, 0, 0);
  envScene.add(floorMesh);

  const tex = pmrem.fromScene(envScene, 0.028).texture;
  domeGeo.dispose();
  domeMat.dispose();
  surfaceGeo.dispose();
  surfaceMat.dispose();
  keyGeo.dispose();
  keyMat.dispose();
  sparkleGeo.dispose();
  sparkleMat.dispose();
  rimGeo.dispose();
  rimMat.dispose();
  floorGeo.dispose();
  floorMat.dispose();
  return tex;
}

// Singleton cached GLTF promise so switching routes (/mascot <-> /chat <-> /aquarium) is instantaneous
let cachedModelPromise: Promise<THREE.Group> | null = null;

export function loadFlowModel(): Promise<THREE.Group> {
  if (!cachedModelPromise) {
    const loader = new GLTFLoader();
    cachedModelPromise = new Promise<THREE.Group>((resolve, reject) => {
      loader.load(
        FLOW_MODEL_URL,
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

/**
 * Clone the cached Flow glTF group with independent materials per mounted instance
 * while sharing BufferGeometries and Textures in GPU memory.
 */
export function cloneFlowModel(template: THREE.Group): THREE.Group {
  const clone = template.clone(true);
  clone.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material) {
      child.material = Array.isArray(child.material)
        ? child.material.map((m) => m.clone())
        : child.material.clone();
    }
  });
  return clone;
}

export interface FlowRigHandles {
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
  corneaL: THREE.Object3D | null;
  corneaR: THREE.Object3D | null;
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
  baseBrowLY: number;
  baseBrowRY: number;
  basePupilLY: number;
  basePupilRY: number;
  baseTeardropY: number;
  baseBubbleYs: number[];
  baseCoinYs: number[];
}

export function bindFlowRig(sceneRoot: THREE.Group): FlowRigHandles {
  const get = (name: string) => sceneRoot.getObjectByName(name) ?? null;

  sceneRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material) {
      const isCornea = obj.name.includes('Eye_Cornea');
      if (isCornea) {
        obj.material = new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.14,
          roughness: 0.015,
          metalness: 0.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.01,
          ior: 1.46,
          reflectivity: 1.0,
          depthWrite: false,
          envMapIntensity: 2.6,
        });
        obj.renderOrder = 2;
        return;
      }

      const enhanceMat = (mat: THREE.Material): THREE.Material => {
        if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
        if (mat.name.includes('Body_Plush') || mat.name.includes('Eyelid_Plush')) {
          return upgradeToPhysical(mat, {
            clearcoat: 0.44,
            clearcoatRoughness: 0.22,
            sheen: 0.35,
            sheenRoughness: 0.48,
            sheenColor: new THREE.Color(0xffe07d),
            normalScale: new THREE.Vector2(1.22, 1.22),
            envMapIntensity: 0.95,
          });
        }
        if (mat.name.includes('Fin_Pearlescent') || mat.name.includes('Flipper_Jelly')) {
          return upgradeToPhysical(mat, {
            transparent: true,
            opacity: 0.92,
            roughness: 0.14,
            clearcoat: 0.88,
            clearcoatRoughness: 0.06,
            sheen: 0.32,
            sheenColor: new THREE.Color(0xffd27a),
            normalScale: new THREE.Vector2(1.1, 1.1),
            envMapIntensity: 1.55,
          });
        }
        if (mat.name.includes('Wallet_Leather') || mat.name.includes('Wallet_Strap')) {
          return upgradeToPhysical(mat, {
            clearcoat: 0.36,
            clearcoatRoughness: 0.20,
            normalScale: new THREE.Vector2(1.25, 1.25),
            envMapIntensity: 1.25,
          });
        }
        if (mat.name.includes('Tie_SlateSilk')) {
          return upgradeToPhysical(mat, {
            roughness: 0.28,
            clearcoat: 0.30,
            clearcoatRoughness: 0.18,
            sheen: 0.55,
            sheenColor: new THREE.Color(0x5d88cf),
            envMapIntensity: 1.15,
          });
        }
        if (mat.name.includes('Blazer_Button')) {
          return upgradeToPhysical(mat, {
            roughness: 0.18,
            clearcoat: 0.85,
            clearcoatRoughness: 0.06,
            envMapIntensity: 1.45,
          });
        }

        mat.envMapIntensity = 0.88;
        if (mat.name.includes('Eye_Espresso') || mat.name.includes('Eye_Obsidian')) {
          mat.roughness = 0.05;
          mat.envMapIntensity = 1.20;
        } else if (mat.name.includes('Eye_Sclera')) {
          mat.roughness = 0.12;
          mat.envMapIntensity = 0.95;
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
        } else if (mat.name.includes('Blazer')) {
          mat.roughness = 0.82;
          mat.envMapIntensity = 0.52;
        } else if (mat.name.includes('Wallet_Snap')) {
          mat.metalness = 0.94;
          mat.roughness = 0.18;
          mat.envMapIntensity = 1.75;
        }
        mat.needsUpdate = true;
        return mat;
      };

      obj.material = Array.isArray(obj.material)
        ? obj.material.map(enhanceMat)
        : enhanceMat(obj.material);

      const finalMats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of finalMats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          m.userData.origMap = m.map;
          m.userData.origColor = m.color.clone();
          m.userData.origSheenColor =
            m instanceof THREE.MeshPhysicalMaterial ? m.sheenColor.clone() : null;
        }
      }
    }
  });

  const browL = get('Brow_Pivot_L');
  const browR = get('Brow_Pivot_R');
  const pupilL = get('Pupil_Pivot_L');
  const pupilR = get('Pupil_Pivot_R');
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
    pupilL,
    pupilR,
    lidL: get('Eyelid_Top_Pivot_L'),
    lidR: get('Eyelid_Top_Pivot_R'),
    scleraL: get('Eye_Sclera_L'),
    scleraR: get('Eye_Sclera_R'),
    corneaL: get('Eye_Cornea_L'),
    corneaR: get('Eye_Cornea_R'),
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
    basePupilLY: pupilL ? pupilL.rotation.y : 0,
    basePupilRY: pupilR ? pupilR.rotation.y : 0,
    baseTeardropY: teardrop ? teardrop.position.y : 0.08,
    baseBubbleYs: bubbles.map((b) => b.position.y),
    baseCoinYs: coins.map((c) => c.position.y),
  };
}

// ============================================================================
// Live 3D Companion Customization — Fish Coat & Tailored Suit Recolor Engine
// ============================================================================

type RGBTuple = [number, number, number];

interface FishColorPalette {
  coat: RGBTuple;
  face: RGBTuple;
  cheekTint: RGBTuple;
  finBase: RGBTuple;
  finTip: RGBTuple;
  flipper: number;
  eyelid: number;
  brow: number;
  sheen: number;
}

interface SuitColorPalette {
  fabric: RGBTuple;
  edge: RGBTuple;
  fabricSheen: number;
  tie: RGBTuple;
  tieSheen: number;
  button: number;
}

const FISH_PALETTES: Record<Exclude<FishColorId, 'orange'>, FishColorPalette> = {
  black: {
    coat: [42, 47, 58],
    face: [224, 218, 210],
    cheekTint: [232, 152, 148],
    finBase: [46, 52, 66],
    finTip: [148, 158, 178],
    flipper: 0x3b4252,
    eyelid: 0x474f60,
    brow: 0x262b36,
    sheen: 0xaab6cc,
  },
  red: {
    coat: [228, 52, 42],
    face: [255, 238, 228],
    cheekTint: [248, 140, 146],
    finBase: [220, 48, 42],
    finTip: [255, 178, 158],
    flipper: 0xe64035,
    eyelid: 0xf46d5b,
    brow: 0xb9221a,
    sheen: 0xffb3a7,
  },
  yellow: {
    coat: [245, 192, 22],
    face: [255, 250, 224],
    cheekTint: [250, 166, 148],
    finBase: [240, 184, 24],
    finTip: [255, 244, 176],
    flipper: 0xf5be18,
    eyelid: 0xfad452,
    brow: 0xc28a06,
    sheen: 0xfff3a8,
  },
  purple: {
    coat: [134, 72, 224],
    face: [244, 236, 255],
    cheekTint: [242, 150, 192],
    finBase: [122, 64, 214],
    finTip: [218, 184, 255],
    flipper: 0x8e52e8,
    eyelid: 0xa876f2,
    brow: 0x622eb8,
    sheen: 0xe0c4ff,
  },
};

const SUIT_PALETTES: Record<SuitColorId, SuitColorPalette> = {
  brown: {
    fabric: [110, 72, 46],
    edge: [76, 48, 30],
    fabricSheen: 0x8f6647,
    tie: [46, 78, 128],
    tieSheen: 0x5c89cc,
    button: 0x3b2416,
  },
  black: {
    fabric: [22, 25, 33],
    edge: [13, 15, 21],
    fabricSheen: 0x2c3240,
    tie: [175, 36, 50],
    tieSheen: 0xd14b5a,
    button: 0x8c7b62,
  },
  purple: {
    fabric: [78, 42, 128],
    edge: [52, 26, 90],
    fabricSheen: 0x6f43ad,
    tie: [158, 120, 232],
    tieSheen: 0xb998ff,
    button: 0x341a52,
  },
  blue: {
    fabric: [30, 64, 126],
    edge: [18, 42, 88],
    fabricSheen: 0x355ea8,
    tie: [86, 152, 240],
    tieSheen: 0x7ab8ff,
    button: 0x162d57,
  },
};

const recolorTexCache = new Map<string, THREE.CanvasTexture>();

function rgbToHue(r: number, g: number, b: number, max: number, delta: number): number {
  if (delta <= 1e-5) return 0;
  let h = 0;
  if (max === r) h = ((g - b) / delta) % 6;
  else if (max === g) h = (b - r) / delta + 2;
  else h = (r - g) / delta + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

function buildRecoloredTexture(
  origMap: THREE.Texture,
  cacheKey: string,
  pixelTransform: (data: Uint8ClampedArray) => void,
): THREE.Texture {
  const fullKey = `${origMap.uuid}:${cacheKey}`;
  const cached = recolorTexCache.get(fullKey);
  if (cached) return cached;

  const img = origMap.image as
    | HTMLImageElement
    | HTMLCanvasElement
    | ImageBitmap
    | { width?: number; height?: number }
    | undefined;
  if (!img || typeof document === 'undefined') return origMap;

  const width = ('naturalWidth' in img && img.naturalWidth) || img.width || 0;
  const height = ('naturalHeight' in img && img.naturalHeight) || img.height || 0;
  if (width === 0 || height === 0) return origMap;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return origMap;

  ctx.drawImage(img as CanvasImageSource, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  pixelTransform(imageData.data);
  ctx.putImageData(imageData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = origMap.flipY;
  tex.colorSpace = origMap.colorSpace;
  tex.wrapS = origMap.wrapS;
  tex.wrapT = origMap.wrapT;
  tex.anisotropy = origMap.anisotropy;
  tex.needsUpdate = true;

  recolorTexCache.set(fullKey, tex);
  return tex;
}

function getFishBodyTexture(origMap: THREE.Texture, fishColor: Exclude<FishColorId, 'orange'>): THREE.Texture {
  const pal = FISH_PALETTES[fishColor];
  return buildRecoloredTexture(origMap, `body:${fishColor}`, (data) => {
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const delta = max - min;
      const sat = max > 0 ? delta / max : 0;
      const hue = rgbToHue(r, g, b, max, delta);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      // Preserve soft rosy cheek blush naturally across all fish coats
      const isCheek = (hue < 16 || hue > 332) && max > 0.62 && sat > 0.10 && sat < 0.44;
      if (isCheek) {
        const blushStrength = THREE.MathUtils.clamp((sat - 0.10) / 0.30, 0, 1);
        const shade = THREE.MathUtils.clamp(lum / 0.80, 0.72, 1.12);
        data[i] = Math.min(255, Math.round(THREE.MathUtils.lerp(pal.face[0], pal.cheekTint[0], blushStrength) * shade));
        data[i + 1] = Math.min(255, Math.round(THREE.MathUtils.lerp(pal.face[1], pal.cheekTint[1], blushStrength) * shade));
        data[i + 2] = Math.min(255, Math.round(THREE.MathUtils.lerp(pal.face[2], pal.cheekTint[2], blushStrength) * shade));
        continue;
      }

      // Smoothly transition from cream face/belly (low sat) to colored crown/dorsal/scales (high sat)
      const coatWeight = THREE.MathUtils.clamp((sat - 0.15) / 0.48, 0, 1);
      // Preserve baked shading & micro-scale detail without darkening bright coats
      const expectedLum = THREE.MathUtils.lerp(0.88, 0.62, coatWeight);
      const detail = THREE.MathUtils.clamp(lum / expectedLum, 0.52, 1.18);

      const tr = THREE.MathUtils.lerp(pal.face[0], pal.coat[0], coatWeight) * detail;
      const tg = THREE.MathUtils.lerp(pal.face[1], pal.coat[1], coatWeight) * detail;
      const tb = THREE.MathUtils.lerp(pal.face[2], pal.coat[2], coatWeight) * detail;

      data[i] = Math.min(255, Math.max(0, Math.round(tr)));
      data[i + 1] = Math.min(255, Math.max(0, Math.round(tg)));
      data[i + 2] = Math.min(255, Math.max(0, Math.round(tb)));
    }
  });
}

function getFishFinTexture(origMap: THREE.Texture, fishColor: Exclude<FishColorId, 'orange'>): THREE.Texture {
  const pal = FISH_PALETTES[fishColor];
  return buildRecoloredTexture(origMap, `fin:${fishColor}`, (data) => {
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const tipMix = THREE.MathUtils.clamp((lum - 0.42) / 0.52, 0, 1);
      const shade = THREE.MathUtils.clamp(lum / 0.72, 0.55, 1.18);

      data[i] = Math.min(255, Math.max(0, Math.round(THREE.MathUtils.lerp(pal.finBase[0], pal.finTip[0], tipMix) * shade)));
      data[i + 1] = Math.min(255, Math.max(0, Math.round(THREE.MathUtils.lerp(pal.finBase[1], pal.finTip[1], tipMix) * shade)));
      data[i + 2] = Math.min(255, Math.max(0, Math.round(THREE.MathUtils.lerp(pal.finBase[2], pal.finTip[2], tipMix) * shade)));
    }
  });
}

function getFabricTexture(
  origMap: THREE.Texture,
  cacheKey: string,
  targetRgb: RGBTuple,
  midLum: number,
): THREE.Texture {
  return buildRecoloredTexture(origMap, cacheKey, (data) => {
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const detail = THREE.MathUtils.clamp(lum / midLum, 0.35, 1.28);

      data[i] = Math.min(255, Math.max(0, Math.round(targetRgb[0] * detail)));
      data[i + 1] = Math.min(255, Math.max(0, Math.round(targetRgb[1] * detail)));
      data[i + 2] = Math.min(255, Math.max(0, Math.round(targetRgb[2] * detail)));
    }
  });
}

/**
 * Dynamically recolors Flow's live 3D fish coat and tailored suit in real time,
 * preserving all baked scale gradients, cheek blush, pearlescent fin veins, and woven wool pinstripes.
 */
export function applyFlowAppearance(
  sceneRoot: THREE.Object3D,
  fishColor: FishColorId = 'orange',
  suitColor: SuitColorId = 'brown',
): void {
  const suitPal = SUIT_PALETTES[suitColor] ?? SUIT_PALETTES.brown;
  const fishPal = fishColor === 'orange' ? null : FISH_PALETTES[fishColor];

  sceneRoot.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];

    for (const mat of mats) {
      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      const origMap = (mat.userData.origMap as THREE.Texture | null | undefined) ?? mat.map;
      const origColor = (mat.userData.origColor as THREE.Color | undefined) ?? mat.color;
      const origSheen = mat.userData.origSheenColor as THREE.Color | null | undefined;
      const name = mat.name;

      // 1. Fish Body & Fins & Facial Skin
      if (name.includes('Body_Plush')) {
        if (!fishPal) {
          mat.map = origMap;
          mat.color.copy(origColor);
          if (mat instanceof THREE.MeshPhysicalMaterial && origSheen) {
            mat.sheenColor.copy(origSheen);
          }
        } else {
          if (origMap) mat.map = getFishBodyTexture(origMap, fishColor as Exclude<FishColorId, 'orange'>);
          mat.color.setHex(0xffffff);
          if (mat instanceof THREE.MeshPhysicalMaterial) {
            mat.sheenColor.setHex(fishPal.sheen);
          }
        }
        mat.needsUpdate = true;
      } else if (name.includes('Fin_Pearlescent')) {
        if (!fishPal) {
          mat.map = origMap;
          mat.color.copy(origColor);
          if (mat instanceof THREE.MeshPhysicalMaterial && origSheen) {
            mat.sheenColor.copy(origSheen);
          }
        } else {
          if (origMap) mat.map = getFishFinTexture(origMap, fishColor as Exclude<FishColorId, 'orange'>);
          mat.color.setHex(0xffffff);
          if (mat instanceof THREE.MeshPhysicalMaterial) {
            mat.sheenColor.setHex(fishPal.sheen);
          }
        }
        mat.needsUpdate = true;
      } else if (name.includes('Flipper_Jelly')) {
        if (!fishPal) {
          mat.color.copy(origColor);
          if (mat instanceof THREE.MeshPhysicalMaterial && origSheen) {
            mat.sheenColor.copy(origSheen);
          }
        } else {
          mat.color.setHex(fishPal.flipper);
          if (mat instanceof THREE.MeshPhysicalMaterial) {
            mat.sheenColor.setHex(fishPal.sheen);
          }
        }
        mat.needsUpdate = true;
      } else if (name.includes('Eyelid_Plush')) {
        if (!fishPal) {
          mat.color.copy(origColor);
          if (mat instanceof THREE.MeshPhysicalMaterial && origSheen) {
            mat.sheenColor.copy(origSheen);
          }
        } else {
          mat.color.setHex(fishPal.eyelid);
          if (mat instanceof THREE.MeshPhysicalMaterial) {
            mat.sheenColor.setHex(fishPal.sheen);
          }
        }
        mat.needsUpdate = true;
      } else if (name.includes('Brow_Apricot')) {
        if (!fishPal) {
          mat.color.copy(origColor);
        } else {
          mat.color.setHex(fishPal.brow);
        }
        mat.needsUpdate = true;
      }

      // 2. Tailored Suit Blazer, Edges, Buttons & Silk Tie
      else if (name.includes('Blazer_Wool')) {
        if (origMap) {
          mat.map = getFabricTexture(origMap, `suit-wool:${suitColor}`, suitPal.fabric, 0.72);
        }
        mat.color.setHex(0xffffff);
        mat.roughness = 0.86;
        mat.envMapIntensity = 0.36;
        if (mat instanceof THREE.MeshPhysicalMaterial) {
          mat.sheen = 0.28;
          mat.sheenColor.setHex(suitPal.fabricSheen);
        }
        mat.needsUpdate = true;
      } else if (name.includes('Blazer_Edge')) {
        if (origMap) {
          mat.map = getFabricTexture(origMap, `suit-edge:${suitColor}`, suitPal.edge, 0.62);
        }
        mat.color.setHex(0xffffff);
        mat.roughness = 0.84;
        mat.envMapIntensity = 0.34;
        if (mat instanceof THREE.MeshPhysicalMaterial) {
          mat.sheen = 0.24;
          mat.sheenColor.setHex(suitPal.fabricSheen);
        }
        mat.needsUpdate = true;
      } else if (name.includes('Blazer_Button')) {
        mat.color.setHex(suitPal.button);
        mat.needsUpdate = true;
      } else if (name.includes('Tie_SlateSilk')) {
        if (origMap) {
          mat.map = getFabricTexture(origMap, `suit-tie:${suitColor}`, suitPal.tie, 0.42);
        }
        mat.color.setHex(0xffffff);
        if (mat instanceof THREE.MeshPhysicalMaterial) {
          mat.sheenColor.setHex(suitPal.tieSheen);
        }
        mat.needsUpdate = true;
      }
    }
  });
}
