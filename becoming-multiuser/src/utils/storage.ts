import { createSeedStore, relayoutWorld } from '../data/seed';
import type { WorldStore } from '../types';

const DB_NAME = 'becoming_vision_map_db';
const DB_VERSION = 1;
const STORE_NAME = 'state';
const STATE_KEY = 'world_store_v2';
const LS_FALLBACK_KEY = 'becoming_world_store_v2';
const CURRENT_SCHEMA_VERSION = 3;

let memoryStore: WorldStore | null = null;

function isValidStore(candidate: unknown): candidate is WorldStore {
  if (!candidate || typeof candidate !== 'object') return false;
  const s = candidate as Partial<WorldStore>;
  return (
    Array.isArray(s.worlds) &&
    s.worlds.length > 0 &&
    typeof s.activeWorldId === 'string' &&
    s.worlds.every(
      (w) =>
        w &&
        typeof w.id === 'string' &&
        typeof w.year === 'number' &&
        Array.isArray(w.nodes)
    )
  );
}

function migrateStore(store: WorldStore): WorldStore {
  if ((store.schemaVersion ?? 0) >= CURRENT_SCHEMA_VERSION) {
    return store;
  }
  return {
    ...store,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    worlds: store.worlds.map((w) => relayoutWorld(w)),
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function idbGet(): Promise<WorldStore | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(STATE_KEY);
    req.onsuccess = () => resolve(isValidStore(req.result) ? req.result : null);
    req.onerror = () => reject(req.error ?? new Error('Failed to read IndexedDB'));
  });
}

async function idbSet(value: WorldStore): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(value, STATE_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Failed to write IndexedDB'));
  });
}

export async function loadWorldStore(): Promise<{
  store: WorldStore;
  storageMode: 'indexeddb' | 'localstorage' | 'memory';
}> {
  // 1. Try IndexedDB first (ideal for uploaded photos & multiple annual worlds)
  try {
    const fromIdb = await idbGet();
    if (fromIdb) {
      const migrated = migrateStore(fromIdb);
      if (migrated !== fromIdb) await idbSet(migrated);
      memoryStore = migrated;
      return { store: migrated, storageMode: 'indexeddb' };
    }
    const seeded = createSeedStore();
    await idbSet(seeded);
    memoryStore = seeded;
    return { store: seeded, storageMode: 'indexeddb' };
  } catch {
    // Fallback to localStorage
  }

  try {
    const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidStore(parsed)) {
        const migrated = migrateStore(parsed);
        if (migrated !== parsed) {
          window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(migrated));
        }
        memoryStore = migrated;
        return { store: migrated, storageMode: 'localstorage' };
      }
    }
    const seeded = createSeedStore();
    window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(seeded));
    memoryStore = seeded;
    return { store: seeded, storageMode: 'localstorage' };
  } catch {
    const seeded = memoryStore ?? createSeedStore();
    memoryStore = seeded;
    return { store: seeded, storageMode: 'memory' };
  }
}

export async function saveWorldStore(store: WorldStore): Promise<void> {
  memoryStore = store;
  try {
    await idbSet(store);
    return;
  } catch {
    // Fallback
  }
  try {
    window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(store));
  } catch {
    // Keep in memory only if quota/private mode blocks persistence
  }
}

export async function resetWorldStore(): Promise<WorldStore> {
  const seeded = createSeedStore();
  await saveWorldStore(seeded);
  return seeded;
}

/** Read only previously saved browser data; never seed an import. */
export async function readExistingWorldStore(): Promise<WorldStore | null> {
  try { const existing = await idbGet(); if (existing) return migrateStore(existing); } catch { /* fallback */ }
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return isValidStore(parsed) ? migrateStore(parsed) : null;
  } catch { return null; }
}
