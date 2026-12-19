import { Capacitor, registerPlugin } from '@capacitor/core';
import { toPng } from 'html-to-image';
import type { ShareAdapter } from '../interfaces';

interface FileSaverSaveOptions {
  filename: string;
  mimeType: string;
  content?: string;
  base64Data?: string;
}

interface FileSaverSaveResult {
  saved: boolean;
  cancelled?: boolean;
  uri?: string;
  displayName?: string;
}

interface FileSaverPlugin {
  saveFile(options: FileSaverSaveOptions): Promise<FileSaverSaveResult>;
}

const FileSaver = registerPlugin<FileSaverPlugin>('FileSaver');

function isAndroidNative(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

function triggerDownload(href: string, filename: string): void {
  if (typeof document === 'undefined') return;
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export const webShare: ShareAdapter = {
  async exportNodeToPng(element: HTMLElement, filename: string): Promise<boolean> {
    const safeName = filename.endsWith('.png') ? filename : `${filename}.png`;
    const dataUrl = await toPng(element, {
      pixelRatio: 2,
      cacheBust: true,
    });

    if (isAndroidNative()) {
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const result = await FileSaver.saveFile({
        filename: safeName,
        mimeType: 'image/png',
        base64Data,
      });
      return Boolean(result.saved);
    }

    triggerDownload(dataUrl, safeName);
    return true;
  },

  async downloadTextFile(
    content: string,
    filename: string,
    mimeType: string,
  ): Promise<boolean> {
    if (isAndroidNative()) {
      const result = await FileSaver.saveFile({
        filename,
        mimeType,
        content,
      });
      return Boolean(result.saved);
    }

    if (typeof window === 'undefined' || typeof Blob === 'undefined') return false;
    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    try {
      triggerDownload(url, filename);
      return true;
    } finally {
      window.setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 1000);
    }
  },

  async copyText(text: string): Promise<boolean> {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to legacy fallback.
      }
    }

    if (typeof document === 'undefined') return false;
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  },
};
