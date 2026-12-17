import { Capacitor } from '@capacitor/core';

export function isStandaloneOrNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  if (Capacitor.isNativePlatform()) return true;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches
  );
}

/**
 * Native APK / iOS IPA / installed Home Screen PWA mounts Home directly at `/`.
 * Web browser mounts the landing/download page at `/` and the live app at `/home`.
 */
export function getAppHomePath(): string {
  return isStandaloneOrNativeApp() ? '/' : '/home';
}
