/**
 * Offline image utilities for resizing and compressing business logos so they stay
 * crisp on high-DPI displays while remaining lightweight in localStorage & IndexedDB.
 */

const DEFAULT_LOGO_SIZE = 160;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read image file'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unsupported or corrupted image file'));
    img.src = src;
  });
}

/**
 * Center-crops and scales any uploaded image file into a square data URL (max 160x160).
 * Keeps transparency when WebP/PNG is available and keeps payload size small (~8–25 KB).
 */
export async function resizeBusinessLogoFile(
  file: File,
  targetSize: number = DEFAULT_LOGO_SIZE,
): Promise<string> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Choose an image file (PNG, JPG, or WebP).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Could not determine image dimensions.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is unavailable in this browser.');
  }

  ctx.clearRect(0, 0, targetSize, targetSize);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Center-crop square so logos fill circular/squircle avatars cleanly without stretching.
  const cropSize = Math.min(srcW, srcH);
  const sx = Math.round((srcW - cropSize) / 2);
  const sy = Math.round((srcH - cropSize) / 2);
  ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, targetSize, targetSize);

  const webp = canvas.toDataURL('image/webp', 0.86);
  if (webp.startsWith('data:image/webp;base64,') && webp.length < 180_000) {
    return webp;
  }

  const png = canvas.toDataURL('image/png');
  if (png.length < 180_000) {
    return png;
  }

  return canvas.toDataURL('image/jpeg', 0.82);
}

export type GoalPhotoFitMode = 'contain' | 'cover';

export interface GoalPhotoCropOptions {
  fitMode: GoalPhotoFitMode;
  /** Zoom multiplier >= 1 (1 = base fit/cover scale) */
  zoom: number;
  /** Normalized pan offset in [-1, 1] relative to the preview box */
  offsetX: number;
  offsetY: number;
  /** Output square resolution in pixels (default 800 for crisp Retina display) */
  outputSize?: number;
}

/**
 * Reads an uploaded image File into a raw data URL + natural dimensions
 * so the interactive cropper can display it before final export.
 */
export async function readGoalImageFile(
  file: File,
): Promise<{ dataUrl: string; width: number; height: number }> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Choose an image file (PNG, JPG, or WebP).');
  }

  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(dataUrl);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) {
    throw new Error('Could not determine image dimensions.');
  }

  return { dataUrl, width, height };
}

/**
 * Renders the user's exact framed/zoomed/panned square selection at crisp Retina
 * resolution (800x800). In 'contain' mode, draws a soft blurred ambient backdrop
 * behind the full uncropped photo so A4/portrait/wide images show 100% cleanly.
 */
export async function renderCroppedGoalPhoto(
  sourceDataUrl: string,
  options: GoalPhotoCropOptions,
): Promise<string> {
  const img = await loadImage(sourceDataUrl);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Could not determine image dimensions.');
  }

  const size = options.outputSize ?? 800;
  const zoom = Math.max(1, Math.min(3, options.zoom || 1));

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is unavailable in this browser.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Soft ambient blurred backdrop so 'contain' (e.g. A4 portrait) or edge pans never show harsh gaps
  const coverScale = Math.max(size / srcW, size / srcH);
  const bgW = srcW * coverScale * 1.12;
  const bgH = srcH * coverScale * 1.12;
  ctx.save();
  ctx.filter = 'blur(26px) saturate(1.12) brightness(0.94)';
  ctx.drawImage(img, (size - bgW) / 2, (size - bgH) / 2, bgW, bgH);
  ctx.restore();

  // Subtle translucent veil to keep the foreground item crisp
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(0, 0, size, size);

  // Foreground image positioned identically to the interactive preview
  const baseScale =
    options.fitMode === 'contain'
      ? Math.min(size / srcW, size / srcH)
      : Math.max(size / srcW, size / srcH);

  const drawW = srcW * baseScale * zoom;
  const drawH = srcH * baseScale * zoom;
  const dx = (size - drawW) / 2 + options.offsetX * size;
  const dy = (size - drawH) / 2 + options.offsetY * size;

  ctx.drawImage(img, dx, dy, drawW, drawH);

  const webp = canvas.toDataURL('image/webp', 0.88);
  if (webp.startsWith('data:image/webp;base64,') && webp.length < 340_000) {
    return webp;
  }

  return canvas.toDataURL('image/jpeg', 0.86);
}

/**
 * Convenience default compressor for goal photos (defaults to high-res square 'contain'
 * so tall/A4 images never lose content if used directly).
 */
export async function resizeGoalPhotoFile(
  file: File,
  outputSize = 800,
): Promise<string> {
  const { dataUrl } = await readGoalImageFile(file);
  return renderCroppedGoalPhoto(dataUrl, {
    fitMode: 'contain',
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    outputSize,
  });
}
