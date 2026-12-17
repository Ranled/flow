import type { HapticsAdapter } from '../interfaces';

function vibrate(pattern: number): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported browser environments safely.
  }
}

export const webHaptics: HapticsAdapter = {
  light(): void {
    vibrate(10);
  },
  medium(): void {
    vibrate(20);
  },
};
