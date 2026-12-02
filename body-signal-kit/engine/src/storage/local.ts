/**
 * Local-only storage. Sessions (JSON) and blobs (audio clips) live in IndexedDB
 * on the device. There is no sync and no network code. If IndexedDB is not
 * available (some private modes), a memory store is used and `persistent` is false.
 */
export interface StoredSession<S = unknown> {
  id: string;
  app: string;
  startedAt: number;
  endedAt: number;
  mode: 'live' | 'demo';
  summary: S;
}

export interface LocalStore {
  readonly persistent: boolean;
  putSession<S>(s: StoredSession<S>): Promise<void>;
  getSession<S>(id: string): Promise<StoredSession<S> | undefined>;
  listSessions<S>(app?: string): Promise<StoredSession<S>[]>;
  deleteSession(id: string): Promise<void>;
  putBlob(key: string, blob: Blob): Promise<void>;
  getBlob(key: string): Promise<Blob | undefined>;
  deleteBlobs(prefix: string): Promise<void>;
  /** Remove everything this app stored on the device. */
  clear(): Promise<void>;
}

export async function openLocalStore(name: string): Promise<LocalStore> {
  if (typeof indexedDB === 'undefined') return memoryStore();
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('sessions')) d.createObjectStore('sessions', { keyPath: 'id' }).createIndex('app', 'app');
        if (!d.objectStoreNames.contains('blobs')) d.createObjectStore('blobs');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return idbStore(db);
  } catch {
    return memoryStore();
  }
}

function p<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
}

function idbStore(db: IDBDatabase): LocalStore {
  const tx = (store: string, mode: IDBTransactionMode = 'readonly') => db.transaction(store, mode).objectStore(store);
  return {
    persistent: true,
    async putSession(s) { await p(tx('sessions', 'readwrite').put(s)); },
    async getSession(id) { return p(tx('sessions').get(id)); },
    async listSessions(app) {
      const all = (await p(app ? tx('sessions').index('app').getAll(app) : tx('sessions').getAll())) as StoredSession<never>[];
      return all.sort((a, b) => b.startedAt - a.startedAt);
    },
    async deleteSession(id) { await p(tx('sessions', 'readwrite').delete(id)); },
    async putBlob(key, blob) { await p(tx('blobs', 'readwrite').put(blob, key)); },
    async getBlob(key) { return p(tx('blobs').get(key)); },
    async deleteBlobs(prefix) {
      await p(tx('blobs', 'readwrite').delete(IDBKeyRange.bound(prefix, prefix + '￿')));
    },
    async clear() { await p(tx('sessions', 'readwrite').clear()); await p(tx('blobs', 'readwrite').clear()); },
  };
}

export function memoryStore(): LocalStore {
  const sessions = new Map<string, StoredSession<unknown>>();
  const blobs = new Map<string, Blob>();
  return {
    persistent: false,
    async putSession(s) { sessions.set(s.id, s); },
    async getSession<S>(id: string) { return sessions.get(id) as StoredSession<S> | undefined; },
    async listSessions<S>(app?: string) {
      return [...sessions.values()].filter((s) => !app || s.app === app).sort((a, b) => b.startedAt - a.startedAt) as StoredSession<S>[];
    },
    async deleteSession(id) { sessions.delete(id); },
    async putBlob(k, b) { blobs.set(k, b); },
    async getBlob(k) { return blobs.get(k); },
    async deleteBlobs(prefix) { for (const k of [...blobs.keys()]) if (k.startsWith(prefix)) blobs.delete(k); },
    async clear() { sessions.clear(); blobs.clear(); },
  };
}

export function newId(prefix = ''): string {
  const r = Math.random().toString(36).slice(2, 8);
  return `${prefix}${Date.now().toString(36)}-${r}`;
}
