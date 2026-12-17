import { parseBackupJson, serializeBackupJson } from '../../core/exportData';
import type { FlowSnapshot } from '../../core/types';
import type { StorageAdapter } from '../interfaces';

const SNAPSHOT_KEY = 'flow:snapshot:v1';
const THEME_KEY = 'flow:theme';

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export const webStorage: StorageAdapter = {
  async load(): Promise<FlowSnapshot | null> {
    if (!hasLocalStorage()) return null;
    try {
      const raw = window.localStorage.getItem(SNAPSHOT_KEY);
      if (!raw) return null;
      return parseBackupJson(raw);
    } catch {
      return null;
    }
  },

  async save(snapshot: FlowSnapshot): Promise<void> {
    if (!hasLocalStorage()) return;
    try {
      window.localStorage.setItem(SNAPSHOT_KEY, serializeBackupJson(snapshot));
      window.localStorage.setItem(THEME_KEY, snapshot.preferences.theme);
    } catch {
      // Ignore storage quota or private-mode errors safely.
    }
  },

  async clear(): Promise<void> {
    if (!hasLocalStorage()) return;
    try {
      window.localStorage.removeItem(SNAPSHOT_KEY);
    } catch {
      // Ignore storage errors safely.
    }
  },
};
