import { toPng } from 'html-to-image';
import type { ShareAdapter } from '../interfaces';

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
  async exportNodeToPng(element: HTMLElement, filename: string): Promise<void> {
    const safeName = filename.endsWith('.png') ? filename : `${filename}.png`;
    const dataUrl = await toPng(element, {
      pixelRatio: 2,
      cacheBust: true,
    });
    triggerDownload(dataUrl, safeName);
  },

  downloadTextFile(content: string, filename: string, mimeType: string): void {
    if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    try {
      triggerDownload(url, filename);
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
