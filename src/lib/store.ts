import { useSyncExternalStore } from 'react';

function safeStorage(name: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    const s = (globalThis as unknown as Record<string, Storage>)[name];
    s.setItem('__sado', '1');
    s.removeItem('__sado');
    return s;
  } catch {
    return null; // private mode or blocked storage
  }
}

/** Shared between tabs. */
export const local = safeStorage('localStorage');
/** One per tab: lets two tabs be signed in as two different people. */
export const tab = safeStorage('sessionStorage');

export interface Store<T> {
  /** Resolves after any IndexedDB cache has been read and the legacy key migrated. */
  ready: Promise<void>;
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  subscribe(fn: () => void): () => void;
  use(): T;
  usesIndexedDB(): boolean;
  persistenceError(): string | null;
}

const DB_NAME = 'orbitmc-local-data';
const DB_VERSION = 1;
const DB_STORE = 'state';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(DB_STORE)) request.result.createObjectStore(DB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB could not be opened.'));
    request.onblocked = () => reject(new Error('IndexedDB is blocked by another tab.'));
  });
}

function readValue<T>(database: IDBDatabase, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const request = database.transaction(DB_STORE, 'readonly').objectStore(DB_STORE).get(key);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB could not read the saved data.'));
  });
}

function writeValue<T>(database: IDBDatabase, key: string, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(DB_STORE, 'readwrite');
    transaction.objectStore(DB_STORE).put(value, key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB could not save the data.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB could not save the data.'));
  });
}

/** Observable state. The large application database can use IndexedDB with a localStorage migration/fallback. */
export function createStore<T>(initial: T, key?: string, valid?: (v: unknown) => boolean, options: { indexedDB?: boolean } = {}): Store<T> {
  let value = initial;
  const defaultValue = initial;
  if (key) {
    try {
      const raw = local?.getItem(key);
      if (raw != null) {
        const parsed = JSON.parse(raw) as unknown;
        if (!valid || valid(parsed)) value = parsed as T;
      }
    } catch {
      /* keep the default */
    }
  }
  const subs = new Set<() => void>();
  let database: IDBDatabase | null = null;
  let indexedDBReady = false;
  let persistError: string | null = null;
  let writeQueue = Promise.resolve();
  let channel: BroadcastChannel | null = null;
  let broadcastSubscription = false;

  const ready = (async () => {
    if (!key || !options.indexedDB || typeof indexedDB === 'undefined') return;
    try {
      database = await openDatabase();
      const saved = await readValue<unknown>(database, key);
      if (saved !== undefined && (!valid || valid(saved))) {
        value = saved as T;
      } else {
        const legacy = local?.getItem(key);
        if (legacy != null) {
          const parsed = JSON.parse(legacy) as unknown;
          if (!valid || valid(parsed)) value = parsed as T;
        }
        await writeValue(database, key, value);
      }
      indexedDBReady = true;
      persistError = null;
      try { local?.removeItem(key); } catch { /* IndexedDB is now the source of truth. */ }
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(`${DB_NAME}:${key}`);
        channel.onmessage = () => {
          if (!database) return;
          void readValue<unknown>(database, key).then((next) => {
            if (next !== undefined && (!valid || valid(next))) {
              value = next as T;
              subs.forEach((fn) => fn());
            }
          }).catch(() => undefined);
        };
        broadcastSubscription = true;
      }
    } catch (error) {
      persistError = error instanceof Error ? error.message : 'IndexedDB is unavailable.';
      indexedDBReady = false;
    }
  })();

  if (key && typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
      if (event.key !== key || indexedDBReady) return;
      try {
        if (event.newValue == null) value = defaultValue;
        else {
          const parsed = JSON.parse(event.newValue) as unknown;
          if (!valid || valid(parsed)) value = parsed as T;
        }
        subs.forEach((fn) => fn());
      } catch {
        /* keep the last valid value */
      }
    });
  }
  const get = () => value;
  const subscribe = (fn: () => void) => {
    subs.add(fn);
    return () => {
      subs.delete(fn);
    };
  };
  return {
    ready,
    get,
    subscribe,
    set(next) {
      value = typeof next === 'function' ? (next as (prev: T) => T)(value) : next;
      if (key) {
        if (indexedDBReady && database) {
          const snapshot = value;
          writeQueue = writeQueue.then(() => writeValue(database!, key, snapshot)).then(() => {
            persistError = null;
            if (broadcastSubscription) channel?.postMessage('changed');
            subs.forEach((fn) => fn());
          }).catch((error: unknown) => {
            persistError = error instanceof Error ? error.message : 'Browser storage is full.';
            subs.forEach((fn) => fn());
          });
        } else {
          try {
            local?.setItem(key, JSON.stringify(value));
            persistError = null;
          } catch (error) {
            persistError = error instanceof Error ? error.message : 'Browser storage is full.';
          }
        }
      }
      subs.forEach((fn) => fn());
    },
    usesIndexedDB: () => indexedDBReady,
    persistenceError: () => persistError,
    use: () => useSyncExternalStore(subscribe, get, get),
  };
}
