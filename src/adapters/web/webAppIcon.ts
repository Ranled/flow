import type { SuitId } from '../../core/types';
import type { AppIconAdapter } from '../interfaces';

function upsertLink(rel: string, imageUrl: string, type?: string): void {
  if (typeof document === 'undefined') return;
  const selector = `link[rel="${rel}"]`;
  let link = document.head.querySelector<HTMLLinkElement>(selector);
  if (!link) {
    link = document.createElement('link');
    link.rel = rel;
    document.head.appendChild(link);
  }
  if (type) link.type = type;
  link.href = imageUrl;
}

export const webAppIcon: AppIconAdapter = {
  setAppIcon(_suitId: SuitId, imageUrl: string): void {
    const mime = imageUrl.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    upsertLink('icon', imageUrl, mime);
    const appleUrl = imageUrl === '/logo.png' ? '/icons/apple-touch-icon.png' : imageUrl;
    upsertLink('apple-touch-icon', appleUrl);
  },
};
