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
