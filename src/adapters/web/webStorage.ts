import { parseBackupJson, serializeBackupJson } from '../../core/exportData';
import type { FlowSnapshot } from '../../core/types';
import type { StorageAdapter } from '../interfaces';

const SNAPSHOT_KEY = 'flow:snapshot:v1';
const THEME_KEY = 'flow:theme';
const IDB_NAME = 'flow-ledger-storage';
const IDB_STORE = 'kv';
const IDB_KEY = 'snapshot:v1';

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function hasIndexedDB(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
  } catch {
    return false;
  }
}

function openIdb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDB()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet(): Promise<string | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        db.close();
        resolve(typeof req.result === 'string' ? req.result : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function idbSet(serialized: string): Promise<boolean> {
  const db = await openIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(serialized, IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function idbDelete(): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export const webStorage: StorageAdapter = {
  async load(): Promise<FlowSnapshot | null> {
    // 1. Primary fast path: localStorage
    if (hasLocalStorage()) {
      try {
        const raw = window.localStorage.getItem(SNAPSHOT_KEY);
        if (raw) {
          const parsed = parseBackupJson(raw);
          if (parsed) return parsed;
        }
      } catch {
        // Fall through to IndexedDB mirror
      }
    }

    // 2. Durable fallback: IndexedDB mirror (protects against WebView localStorage eviction)
    try {
      const mirrored = await idbGet();
      if (mirrored) {
        const parsed = parseBackupJson(mirrored);
        if (parsed) {
          if (hasLocalStorage()) {
            try {
              window.localStorage.setItem(SNAPSHOT_KEY, mirrored);
              window.localStorage.setItem(THEME_KEY, parsed.preferences.theme);
            } catch {
              // Ignore localStorage quota errors
            }
          }
          return parsed;
        }
      }
    } catch {
      // Ignore IndexedDB errors
    }

    return null;
  },

  async save(snapshot: FlowSnapshot): Promise<void> {
    const serialized = serializeBackupJson(snapshot);
    let localStorageSaved = false;
    if (hasLocalStorage()) {
      try {
        window.localStorage.setItem(SNAPSHOT_KEY, serialized);
        window.localStorage.setItem(THEME_KEY, snapshot.preferences.theme);
        localStorageSaved = true;
      } catch {
        // Quota or private-mode error; IndexedDB mirror below will hold the full snapshot.
      }
    }
    const idbSaved = await idbSet(serialized);
    // If localStorage couldn't fit the updated snapshot (e.g. quota) but IndexedDB succeeded,
    // remove any stale localStorage copy so load() never shadows newer IndexedDB data.
    if (!localStorageSaved && idbSaved && hasLocalStorage()) {
      try {
        window.localStorage.removeItem(SNAPSHOT_KEY);
        window.localStorage.setItem(THEME_KEY, snapshot.preferences.theme);
      } catch {
        // Ignore storage errors safely.
      }
    }
  },

  async clear(): Promise<void> {
    if (hasLocalStorage()) {
      try {
        window.localStorage.removeItem(SNAPSHOT_KEY);
      } catch {
        // Ignore storage errors safely.
      }
    }
    await idbDelete();
  },
};
