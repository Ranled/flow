import { useEffect } from 'react';
import { webAppIcon } from '../../adapters/web/webAppIcon';
import { DEFAULT_SUIT_ID, SUIT_CATALOG } from '../../core/constants';
import { useFlowStore } from '../../state/useFlowStore';

function normalizeThemeValue(raw: string | undefined): 'default' | 'monochrome' {
  return raw === 'monochrome' ? 'monochrome' : 'default';
}

export function AppIconSync() {
  const appIconId = useFlowStore((s) => s.snapshot.mascotPrefs.appIconId);
  const rawTheme = useFlowStore((s) => s.snapshot.preferences.theme) as string | undefined;
  const theme = normalizeThemeValue(rawTheme);

  useEffect(() => {
    if (appIconId === DEFAULT_SUIT_ID) {
      webAppIcon.setAppIcon(appIconId, '/logo.png');
      return;
    }
    const suit = SUIT_CATALOG[appIconId] ?? SUIT_CATALOG[DEFAULT_SUIT_ID];
    if (suit) {
      webAppIcon.setAppIcon(suit.id, suit.imageUrl);
    }
  }, [appIconId]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;

    try {
      window.localStorage.setItem('flow:theme', theme);
    } catch {
      // Ignore storage quota or private-mode restrictions.
    }

    const themeColorMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    if (themeColorMeta) {
      const computedBg = window
        .getComputedStyle(root)
        .getPropertyValue('--bg-page')
        .trim();
      const fallbackBg = theme === 'monochrome' ? '#F9F9FA' : '#FCFBF4';
      themeColorMeta.setAttribute('content', computedBg || fallbackBg);
    }
  }, [theme]);

  return null;
}
