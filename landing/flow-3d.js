import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODEL_URL = './assets/flow-mascot.glb';

function damp(current, target, lambda, dt) {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

function upgradeToPhysical(src, opts) {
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

function buildStudioSoftboxEnv(pmrem) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x1b1918);

  const skyGeo = new THREE.SphereGeometry(12, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({ color: 0x453b35, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  const keyGeo = new THREE.CircleGeometry(2.3, 32);
  const keyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(7.2, 6.7, 5.9), side: THREE.DoubleSide });
  const keyMesh = new THREE.Mesh(keyGeo, keyMat);
  keyMesh.position.set(-4.2, 4.4, 5.8);
  keyMesh.lookAt(0, 0, 0);
  envScene.add(keyMesh);

  const sparkleGeo = new THREE.CircleGeometry(0.68, 24);
  const sparkleMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 5.2, 5.4), side: THREE.DoubleSide });
  const sparkleMesh = new THREE.Mesh(sparkleGeo, sparkleMat);
  sparkleMesh.position.set(4.6, -1.2, 5.6);
  sparkleMesh.lookAt(0, 0, 0);
  envScene.add(sparkleMesh);

  const rimGeo = new THREE.CircleGeometry(3.9, 32);
  const rimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 3.3, 1.5), side: THREE.DoubleSide });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.position.set(1.6, 3.6, -6.2);
  rimMesh.lookAt(0, 0, 0);
  envScene.add(rimMesh);

  const fillGeo = new THREE.PlaneGeometry(5.5, 4.0);
  const fillMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.7, 2.0), side: THREE.DoubleSide });
  const fillMesh = new THREE.Mesh(fillGeo, fillMat);
  fillMesh.position.set(6.5, 1.8, 1.2);
  fillMesh.lookAt(0, 0, 0);
  envScene.add(fillMesh);

  const tex = pmrem.fromScene(envScene, 0.025).texture;
  [skyGeo, keyGeo, sparkleGeo, rimGeo, fillGeo].forEach((g) => g.dispose());
  [skyMat, keyMat, sparkleMat, rimMat, fillMat].forEach((m) => m.dispose());
  return tex;
}

const FISH_PALETTES = {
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

const SUIT_PALETTES = {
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

const recolorTexCache = new Map();

function rgbToHue(r, g, b, max, delta) {
  if (delta <= 1e-5) return 0;
  let h = 0;
  if (max === r) h = ((g - b) / delta) % 6;
  else if (max === g) h = (b - r) / delta + 2;
  else h = (r - g) / delta + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

function buildRecoloredTexture(origMap, cacheKey, pixelTransform) {
  const fullKey = `${origMap.uuid}:${cacheKey}`;
  const cached = recolorTexCache.get(fullKey);
  if (cached) return cached;

  const img = origMap.image;
  if (!img) return origMap;
  const width = img.naturalWidth || img.width || 0;
  const height = img.naturalHeight || img.height || 0;
  if (width === 0 || height === 0) return origMap;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return origMap;

  ctx.drawImage(img, 0, 0, width, height);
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

function getFishBodyTexture(origMap, fishColor) {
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

      const isCheek = (hue < 16 || hue > 332) && max > 0.62 && sat > 0.10 && sat < 0.44;
      if (isCheek) {
        const blushStrength = THREE.MathUtils.clamp((sat - 0.10) / 0.30, 0, 1);
        const shade = THREE.MathUtils.clamp(lum / 0.80, 0.72, 1.12);
        data[i] = Math.min(255, Math.round(THREE.MathUtils.lerp(pal.face[0], pal.cheekTint[0], blushStrength) * shade));
        data[i + 1] = Math.min(255, Math.round(THREE.MathUtils.lerp(pal.face[1], pal.cheekTint[1], blushStrength) * shade));
        data[i + 2] = Math.min(255, Math.round(THREE.MathUtils.lerp(pal.face[2], pal.cheekTint[2], blushStrength) * shade));
        continue;
      }

      const coatWeight = THREE.MathUtils.clamp((sat - 0.15) / 0.48, 0, 1);
      const expectedLum = THREE.MathUtils.lerp(0.88, 0.62, coatWeight);
      const detail = THREE.MathUtils.clamp(lum / expectedLum, 0.52, 1.18);

      data[i] = Math.min(255, Math.max(0, Math.round(THREE.MathUtils.lerp(pal.face[0], pal.coat[0], coatWeight) * detail)));
      data[i + 1] = Math.min(255, Math.max(0, Math.round(THREE.MathUtils.lerp(pal.face[1], pal.coat[1], coatWeight) * detail)));
      data[i + 2] = Math.min(255, Math.max(0, Math.round(THREE.MathUtils.lerp(pal.face[2], pal.coat[2], coatWeight) * detail)));
    }
  });
}

function getFishFinTexture(origMap, fishColor) {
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

function getFabricTexture(origMap, cacheKey, targetRgb, midLum) {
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

function bindFlowRig(sceneRoot) {
  const get = (name) => sceneRoot.getObjectByName(name) ?? null;

  sceneRoot.traverse((obj) => {
    if (obj.isMesh && obj.material) {
      if (obj.name.includes('Eye_Cornea')) {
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

      const enhanceMat = (mat) => {
        if (!mat.isMeshStandardMaterial) return mat;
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
            clearcoatRoughness: 0.2,
            normalScale: new THREE.Vector2(1.25, 1.25),
            envMapIntensity: 1.25,
          });
        }
        if (mat.name.includes('Tie_SlateSilk')) {
          return upgradeToPhysical(mat, {
            roughness: 0.28,
            clearcoat: 0.3,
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
          mat.envMapIntensity = 1.2;
        } else if (mat.name.includes('Eye_Sclera')) {
          mat.roughness = 0.12;
          mat.envMapIntensity = 0.95;
        } else if (mat.name.includes('Water_Bubble')) {
          mat.transparent = true;
          mat.opacity = 0.56;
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
        if (m.isMeshStandardMaterial) {
          m.userData.origMap = m.map;
          m.userData.origColor = m.color.clone();
          m.userData.origSheenColor = m.isMeshPhysicalMaterial ? m.sheenColor.clone() : null;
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
  ].filter(Boolean);
  const coins = [get('Prop_Coin_1'), get('Prop_Coin_2')].filter(Boolean);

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

function applyFlowAppearance(sceneRoot, fishColor = 'orange', suitColor = 'brown') {
  const suitPal = SUIT_PALETTES[suitColor] ?? SUIT_PALETTES.brown;
  const fishPal = fishColor === 'orange' ? null : FISH_PALETTES[fishColor];

  sceneRoot.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];

    for (const mat of mats) {
      if (!mat.isMeshStandardMaterial) continue;
      const origMap = mat.userData.origMap ?? mat.map;
      const origColor = mat.userData.origColor ?? mat.color;
      const origSheen = mat.userData.origSheenColor;
      const name = mat.name;

      if (name.includes('Body_Plush')) {
        if (!fishPal) {
          mat.map = origMap;
          mat.color.copy(origColor);
          if (mat.isMeshPhysicalMaterial && origSheen) mat.sheenColor.copy(origSheen);
        } else {
          if (origMap) mat.map = getFishBodyTexture(origMap, fishColor);
          mat.color.setHex(0xffffff);
          if (mat.isMeshPhysicalMaterial) mat.sheenColor.setHex(fishPal.sheen);
        }
        mat.needsUpdate = true;
      } else if (name.includes('Fin_Pearlescent')) {
        if (!fishPal) {
          mat.map = origMap;
          mat.color.copy(origColor);
          if (mat.isMeshPhysicalMaterial && origSheen) mat.sheenColor.copy(origSheen);
        } else {
          if (origMap) mat.map = getFishFinTexture(origMap, fishColor);
          mat.color.setHex(0xffffff);
          if (mat.isMeshPhysicalMaterial) mat.sheenColor.setHex(fishPal.sheen);
        }
        mat.needsUpdate = true;
      } else if (name.includes('Flipper_Jelly')) {
        if (!fishPal) {
          mat.color.copy(origColor);
          if (mat.isMeshPhysicalMaterial && origSheen) mat.sheenColor.copy(origSheen);
        } else {
          mat.color.setHex(fishPal.flipper);
          if (mat.isMeshPhysicalMaterial) mat.sheenColor.setHex(fishPal.sheen);
        }
        mat.needsUpdate = true;
      } else if (name.includes('Eyelid_Plush')) {
        if (!fishPal) {
          mat.color.copy(origColor);
          if (mat.isMeshPhysicalMaterial && origSheen) mat.sheenColor.copy(origSheen);
        } else {
          mat.color.setHex(fishPal.eyelid);
          if (mat.isMeshPhysicalMaterial) mat.sheenColor.setHex(fishPal.sheen);
        }
        mat.needsUpdate = true;
      } else if (name.includes('Brow_Apricot')) {
        if (!fishPal) mat.color.copy(origColor);
        else mat.color.setHex(fishPal.brow);
        mat.needsUpdate = true;
      } else if (name.includes('Blazer_Wool')) {
        if (origMap) mat.map = getFabricTexture(origMap, `suit-wool:${suitColor}`, suitPal.fabric, 0.72);
        mat.color.setHex(0xffffff);
        mat.roughness = 0.86;
        mat.envMapIntensity = 0.36;
        if (mat.isMeshPhysicalMaterial) {
          mat.sheen = 0.28;
          mat.sheenColor.setHex(suitPal.fabricSheen);
        }
        mat.needsUpdate = true;
      } else if (name.includes('Blazer_Edge')) {
        if (origMap) mat.map = getFabricTexture(origMap, `suit-edge:${suitColor}`, suitPal.edge, 0.62);
        mat.color.setHex(0xffffff);
        mat.roughness = 0.84;
        mat.envMapIntensity = 0.34;
        if (mat.isMeshPhysicalMaterial) {
          mat.sheen = 0.24;
          mat.sheenColor.setHex(suitPal.fabricSheen);
        }
        mat.needsUpdate = true;
      } else if (name.includes('Blazer_Button')) {
        mat.color.setHex(suitPal.button);
        mat.needsUpdate = true;
      } else if (name.includes('Tie_SlateSilk')) {
        if (origMap) mat.map = getFabricTexture(origMap, `suit-tie:${suitColor}`, suitPal.tie, 0.42);
        mat.color.setHex(0xffffff);
        if (mat.isMeshPhysicalMaterial) mat.sheenColor.setHex(suitPal.tieSheen);
        mat.needsUpdate = true;
      }
    }
  });
}

export function initFlow3DStage(container) {
  if (!container) return null;

  const skeletonEl = container.querySelector('[data-flow-skeleton]');
  const progressTextEl = container.querySelector('[data-flow-progress]');
  const statusEl = container.querySelector('[data-flow-status]');

  const state = {
    fishColor: 'orange',
    suitColor: 'brown',
    expression: 'curious',
    flowyBoost: 1.0,
    lookX: 0,
    lookY: 0,
    dragActive: false,
    dragStartX: 0,
    dragYaw: 0,
    dragTargetYaw: 0,
    pokeVelocity: 0,
    pokeSquash: 0,
  };

  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    if (statusEl) statusEl.textContent = '3D Preview';
    return createFallbackController(state);
  }

  // Cap DPR at 1.5 for crisp visuals with ~44% lower GPU fragment load on HiDPI screens
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const canvas = renderer.domElement;
  canvas.className = 'flow-3d-canvas';
  canvas.setAttribute('aria-label', 'Interactive live 3D Flow mascot — drag to rotate or click to poke');
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = buildStudioSoftboxEnv(pmrem);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
  camera.position.set(0.28, 0.12, 5.25);
  camera.lookAt(0.18, -0.02, 0);

  const hemi = new THREE.HemisphereLight(0xfff8e6, 0xcadbf0, 1.2);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff4da, 2.0);
  keyLight.position.set(-2.5, 3.4, 4.6);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xd4e6ff, 0.95);
  fillLight.position.set(3.2, 1.4, 2.8);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffa742, 1.95);
  rimLight.position.set(0.8, 2.7, -3.7);
  scene.add(rimLight);

  const pivotGroup = new THREE.Group();
  scene.add(pivotGroup);

  let cachedRect = container.getBoundingClientRect();
  let resizeRaf = 0;
  const updateRect = () => {
    cachedRect = container.getBoundingClientRect();
  };
  const resize = () => {
    cachedRect = container.getBoundingClientRect();
    const w = Math.max(200, Math.round(cachedRect.width));
    const h = Math.max(200, Math.round(cachedRect.height));
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    // Pull back gently on narrow portrait/tablet columns so Flow's full tail & fins stay in frame
    const dist = aspect < 1.05 ? 5.85 / Math.max(aspect, 0.68) : 5.85;
    camera.position.set(0.24, 0.12, Math.min(dist, 8.2));
    camera.lookAt(0.16, -0.02, 0);
    camera.updateProjectionMatrix();
  };
  resize();

  const ro = new ResizeObserver(() => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(resize);
  });
  ro.observe(container);
  window.addEventListener('scroll', updateRect, { passive: true });

  // Pointer gaze tracking using cached rect (zero layout reflow on mouse move)
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!isVisible) return;
      const cx = cachedRect.left + cachedRect.width / 2;
      const cy = cachedRect.top + cachedRect.height / 2;
      state.lookX = THREE.MathUtils.clamp((e.clientX - cx) / 300, -1, 1);
      state.lookY = THREE.MathUtils.clamp((e.clientY - cy) / 300, -1, 1);
    },
    { passive: true },
  );

  // Drag to orbit + click to poke
  let pointerMoved = 0;
  canvas.addEventListener('pointerdown', (e) => {
    state.dragActive = true;
    state.dragStartX = e.clientX;
    pointerMoved = 0;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!state.dragActive) return;
    const dx = e.clientX - state.dragStartX;
    pointerMoved += Math.abs(dx);
    state.dragStartX = e.clientX;
    state.dragTargetYaw = THREE.MathUtils.clamp(state.dragTargetYaw + dx * 0.012, -1.65, 1.65);
  });

  const endDrag = () => {
    if (state.dragActive && pointerMoved < 8) {
      state.pokeVelocity = 4.6;
    }
    state.dragActive = false;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  let rig = null;
  let modelRoot = null;
  let isVisible = true;
  let rafId = 0;

  const loader = new GLTFLoader();
  loader.load(
    MODEL_URL,
    (gltf) => {
      modelRoot = gltf.scene;
      pivotGroup.add(modelRoot);
      rig = bindFlowRig(modelRoot);
      applyFlowAppearance(modelRoot, state.fishColor, state.suitColor);
      renderer.render(scene, camera);
      container.classList.add('is-3d-ready');
      if (skeletonEl) skeletonEl.setAttribute('aria-hidden', 'true');
      if (statusEl) statusEl.textContent = 'Live 3D · Drag or tap';
    },
    (xhr) => {
      if (progressTextEl && xhr.total > 0) {
        const pct = Math.min(99, Math.round((xhr.loaded / xhr.total) * 100));
        progressTextEl.textContent = `Loading 3D Flow... ${pct}%`;
      }
    },
    () => {
      if (progressTextEl) progressTextEl.textContent = '3D Preview Unavailable';
    },
  );

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = new THREE.Clock();
  let blinkTimer = 1.6;
  let blinkPhase = 0;

  // Pause rendering automatically when scrolled off-screen or tab is hidden
  const syncLoop = () => {
    const shouldRun = isVisible && !document.hidden;
    if (shouldRun && !rafId) {
      clock.getDelta();
      rafId = requestAnimationFrame(animate);
    } else if (!shouldRun && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        syncLoop();
      },
      { rootMargin: '120px' },
    );
    io.observe(container);
  }
  document.addEventListener('visibilitychange', syncLoop);

  const animate = () => {
    rafId = 0;
    if (!isVisible || document.hidden) return;
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (rig) {
      // Bouncy spring poke squash & stretch
      const springK = 148;
      const damping = 11.5;
      const accel = -springK * state.pokeSquash - damping * state.pokeVelocity;
      state.pokeVelocity += accel * dt;
      state.pokeSquash += state.pokeVelocity * dt;

      if (!state.dragActive) {
        state.dragTargetYaw = damp(state.dragTargetYaw, 0, 2.8, dt);
      }
      state.dragYaw = damp(state.dragYaw, state.dragTargetYaw, 9.5, dt);

      // Autonomous eye blink
      blinkTimer -= dt;
      if (blinkTimer <= 0 && !reducedMotion) {
        blinkPhase = 0.001;
        blinkTimer = 2.5 + Math.random() * 2.4;
      }
      let blinkAmount = 0;
      if (blinkPhase > 0) {
        blinkPhase += dt * 7.2;
        if (blinkPhase >= Math.PI) blinkPhase = 0;
        else blinkAmount = Math.sin(blinkPhase);
      }

      const expr = state.expression;
      const isSmile = expr === 'smile';
      const isThinking = expr === 'thinking';
      const isSad = expr === 'sad';
      const isAngry = expr === 'angry';
      const isSurprised = expr === 'surprised';
      const isCurious = expr === 'curious';

      if (rig.mouthCurious) rig.mouthCurious.visible = isCurious;
      if (rig.mouthSmile) rig.mouthSmile.visible = isSmile;
      if (rig.mouthSad) rig.mouthSad.visible = isSad;
      if (rig.mouthAngry) rig.mouthAngry.visible = isAngry;
      if (rig.mouthSurprised) {
        rig.mouthSurprised.visible = isSurprised || isThinking;
        rig.mouthSurprised.scale.setScalar(isThinking ? 0.68 : 1.06);
      }

      const showHappyEyes = isSmile;
      if (rig.happyArcL) rig.happyArcL.visible = showHappyEyes;
      if (rig.happyArcR) rig.happyArcR.visible = showHappyEyes;
      if (rig.scleraL) rig.scleraL.visible = !showHappyEyes;
      if (rig.scleraR) rig.scleraR.visible = !showHappyEyes;
      if (rig.corneaL) rig.corneaL.visible = !showHappyEyes;
      if (rig.corneaR) rig.corneaR.visible = !showHappyEyes;
      if (rig.pupilL) rig.pupilL.visible = !showHappyEyes;
      if (rig.pupilR) rig.pupilR.visible = !showHappyEyes;
      if (rig.lidL) rig.lidL.visible = !showHappyEyes;
      if (rig.lidR) rig.lidR.visible = !showHappyEyes;

      let targetLid = -1.72;
      if (isSad) targetLid = -0.84;
      else if (isAngry) targetLid = -0.70;
      else if (isSurprised) targetLid = -1.82;
      const blinkTarget = THREE.MathUtils.lerp(targetLid, 0.18, blinkAmount);
      if (rig.lidL) rig.lidL.rotation.x = damp(rig.lidL.rotation.x, blinkTarget, 22, dt);
      if (rig.lidR) rig.lidR.rotation.x = damp(rig.lidR.rotation.x, blinkTarget, 22, dt);

      const targetEyeScale = isSurprised ? 1.1 : 1.0;
      if (rig.eyeGroupL) rig.eyeGroupL.scale.setScalar(damp(rig.eyeGroupL.scale.x, targetEyeScale, 12, dt));
      if (rig.eyeGroupR) rig.eyeGroupR.scale.setScalar(damp(rig.eyeGroupR.scale.x, targetEyeScale, 12, dt));

      let gazeX = state.lookX * 0.24;
      let gazeY = state.lookY * 0.20;
      if (isThinking) {
        gazeX = 0.24;
        gazeY = -0.22;
      } else if (isSad) {
        gazeX = 0;
        gazeY = 0.22;
      }
      if (rig.pupilL) {
        rig.pupilL.rotation.y = damp(rig.pupilL.rotation.y, rig.basePupilLY + gazeX, 10, dt);
        rig.pupilL.rotation.x = damp(rig.pupilL.rotation.x, gazeY, 10, dt);
      }
      if (rig.pupilR) {
        rig.pupilR.rotation.y = damp(rig.pupilR.rotation.y, rig.basePupilRY + gazeX, 10, dt);
        rig.pupilR.rotation.x = damp(rig.pupilR.rotation.x, gazeY, 10, dt);
      }

      let browLY = rig.baseBrowLY;
      let browRY = rig.baseBrowRY;
      let browLZ = 0;
      let browRZ = 0;
      if (isSmile) {
        browLY += 0.08; browRY += 0.08; browLZ = 0.08; browRZ = -0.08;
      } else if (isThinking) {
        browLY += 0.11; browRY -= 0.02; browLZ = 0.12; browRZ = 0.06;
      } else if (isSad) {
        browLY += 0.04; browRY += 0.04; browLZ = -0.36; browRZ = 0.36;
      } else if (isAngry) {
        browLY -= 0.08; browRY -= 0.08; browLZ = 0.44; browRZ = -0.44;
      } else if (isSurprised) {
        browLY += 0.13; browRY += 0.13; browLZ = 0.12; browRZ = -0.12;
      }
      if (rig.browL) {
        rig.browL.position.y = damp(rig.browL.position.y, browLY, 12, dt);
        rig.browL.rotation.z = damp(rig.browL.rotation.z, browLZ, 12, dt);
      }
      if (rig.browR) {
        rig.browR.position.y = damp(rig.browR.position.y, browRY, 12, dt);
        rig.browR.rotation.z = damp(rig.browR.rotation.z, browRZ, 12, dt);
      }

      const cheekBoost = isSmile || isAngry ? 1.24 : isSad ? 0.86 : 1.0;
      if (rig.cheekL) rig.cheekL.scale.x = damp(rig.cheekL.scale.x, 0.175 * cheekBoost, 10, dt);
      if (rig.cheekR) rig.cheekR.scale.x = damp(rig.cheekR.scale.x, 0.175 * cheekBoost, 10, dt);

      // Extra-flowy swimming & figure-8 floating motion just like the web app
      const swimSpeed = (isAngry ? 6.2 : isSmile ? 4.0 : isSad ? 1.7 : 2.6) * state.flowyBoost;
      const bobY = reducedMotion ? 0 : Math.sin(t * swimSpeed) * (isSmile ? 0.11 : 0.085);
      const glideX = reducedMotion ? 0 : Math.cos(t * (swimSpeed * 0.52)) * 0.09;
      const angryShake = isAngry && !reducedMotion ? Math.sin(t * 36) * 0.024 : 0;

      let targetPitch = state.lookY * 0.11 + (reducedMotion ? 0 : Math.sin(t * 1.6) * 0.045);
      let targetYaw =
        -0.62 +
        state.lookX * 0.28 +
        state.dragYaw +
        (reducedMotion ? 0 : Math.sin(t * 1.15) * 0.11);
      let targetRoll = reducedMotion ? 0.03 : 0.04 + Math.sin(t * 1.8) * 0.055;

      if (isThinking) {
        targetRoll = 0.12;
        targetYaw += 0.22;
        targetPitch -= 0.08;
      } else if (isSad) {
        targetPitch += 0.14;
        targetRoll = -0.05;
      } else if (isAngry) {
        targetPitch += 0.07;
        targetRoll = Math.sin(t * 28) * 0.035;
      } else if (isSmile) {
        targetRoll = 0.04 + Math.sin(t * 3.8) * 0.075;
      } else if (isSurprised) {
        targetPitch -= 0.08;
      }

      pivotGroup.position.y = damp(pivotGroup.position.y, bobY + state.pokeSquash * 0.25, 9, dt);
      pivotGroup.position.x = damp(pivotGroup.position.x, -0.04 + glideX + angryShake, 12, dt);
      pivotGroup.rotation.x = damp(pivotGroup.rotation.x, targetPitch, 7, dt);
      pivotGroup.rotation.y = damp(pivotGroup.rotation.y, targetYaw, 7, dt);
      pivotGroup.rotation.z = damp(pivotGroup.rotation.z, targetRoll, 7, dt);

      const breathe = reducedMotion ? 0 : Math.sin(t * 2.4) * 0.018;
      pivotGroup.scale.set(
        1 - state.pokeSquash * 0.18 + breathe,
        1 + state.pokeSquash * 0.20 - breathe * 0.6,
        1 - state.pokeSquash * 0.16 + breathe,
      );

      // Graceful flowy tail & fin swish
      if (rig.tail) {
        const tailAmp = reducedMotion ? 0 : isSmile ? 0.34 : isAngry ? 0.26 : 0.22;
        rig.tail.rotation.y = 0.40 + Math.sin(t * (swimSpeed * 1.45)) * tailAmp;
      }
      if (rig.dorsal && !reducedMotion) {
        rig.dorsal.rotation.z = Math.sin(t * (swimSpeed * 1.15) - 0.6) * 0.14;
      }
      if (rig.flipperL && rig.flipperR) {
        const flap = reducedMotion
          ? 0
          : isSmile
            ? Math.sin(t * 6.0) * 0.16
            : isSurprised
              ? 0.22
              : Math.sin(t * 2.8) * 0.085;
        rig.flipperL.rotation.z = damp(rig.flipperL.rotation.z, flap, 10, dt);
        rig.flipperR.rotation.z = damp(rig.flipperR.rotation.z, -flap, 10, dt);
      }
      if (rig.wallet && !reducedMotion) {
        rig.wallet.rotation.z = Math.sin(t * 2.6) * 0.055;
      }

      if (rig.teardrop) {
        rig.teardrop.visible = isSad;
        if (isSad && !reducedMotion) {
          const dropCycle = (t * 0.65) % 1;
          rig.teardrop.position.y = rig.baseTeardropY - dropCycle * 0.36;
          const s = Math.sin(dropCycle * Math.PI);
          rig.teardrop.scale.set(0.78 * s, 1.38 * s, 0.72 * s);
        }
      }

      const showBubbles = isCurious || isSmile || isThinking;
      rig.bubbles.forEach((b, idx) => {
        b.visible = showBubbles;
        if (showBubbles && !reducedMotion) {
          const speed = isThinking ? 1.4 : 0.95;
          const offset = (t * speed + idx * 0.37) % 1;
          b.position.y = rig.baseBubbleYs[idx] + Math.sin(offset * Math.PI * 2) * 0.1 + (isThinking ? offset * 0.22 : 0);
        }
      });

      if (rig.anger) rig.anger.visible = isAngry;
      rig.coins.forEach((c, idx) => {
        c.visible = isSmile;
        if (isSmile && !reducedMotion) {
          c.rotation.y = t * 3.2 + idx * 1.5;
          c.position.y = rig.baseCoinYs[idx] + Math.sin(t * 4.0 + idx) * 0.08;
        }
      });
    }

    renderer.render(scene, camera);
  };

  syncLoop();

  return {
    setFishColor(color) {
      state.fishColor = color;
      if (modelRoot) applyFlowAppearance(modelRoot, state.fishColor, state.suitColor);
      state.pokeVelocity = 2.6;
    },
    setSuitColor(color) {
      state.suitColor = color;
      if (modelRoot) applyFlowAppearance(modelRoot, state.fishColor, state.suitColor);
      state.pokeVelocity = 2.2;
    },
    setExpression(expr) {
      state.expression = expr;
      state.pokeVelocity = 2.4;
    },
    poke() {
      state.pokeVelocity = 5.0;
    },
  };
}

function createFallbackController(state) {
  return {
    setFishColor(c) { state.fishColor = c; },
    setSuitColor(c) { state.suitColor = c; },
    setExpression(e) { state.expression = e; },
    poke() {},
  };
}
