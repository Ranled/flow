import type { SuitId } from '../../core/types';
import type { AppIconAdapter } from '../interfaces';

function upsertLink(rel: string, imageUrl: string, type?: string): void {
  if (typeof document === 'undefined') return;
  const selector = `link[rel="${rel}"]`;
  let link = document.head.querySelector<HTMLLinkElement>(selector);
  if (!link) {
    link = document.createElement('link');
    link.rel = rel;
    if (type) link.type = type;
    document.head.appendChild(link);
  }
  link.href = imageUrl;
}

export const webAppIcon: AppIconAdapter = {
  setAppIcon(_suitId: SuitId, imageUrl: string): void {
    upsertLink('icon', imageUrl, 'image/jpeg');
    upsertLink('apple-touch-icon', imageUrl);
  },
};
