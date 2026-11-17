/**
 * Armazena as fotos enviadas no IndexedDB (alta resolução não cabe no localStorage).
 * O produto guarda apenas a referência `idb:<id>`. No backend real: storage de objetos (S3/CDN).
 */
import { uid } from '../lib/ids';

const DB_NAME = 'passoraro-images';
const STORE = 'images';
const urlCache = new Map<string, string>();

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const conn = await open();
  return new Promise((resolve, reject) => {
    const t = conn.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    t.oncomplete = () => conn.close();
  });
}

export const imageStore = {
  async put(blob: Blob): Promise<string> {
    const id = uid('img');
    await tx('readwrite', (s) => s.put(blob, id));
    return `idb:${id}`;
  },

  async remove(ref: string): Promise<void> {
    if (!ref.startsWith('idb:')) return;
    const id = ref.slice(4);
    await tx('readwrite', (s) => s.delete(id));
    const url = urlCache.get(ref);
    if (url) URL.revokeObjectURL(url);
    urlCache.delete(ref);
  },

  /** Resolve uma referência para uma URL exibível. */
  async resolve(src: string): Promise<string | null> {
    if (!src.startsWith('idb:')) return src;
    const cached = urlCache.get(src);
    if (cached) return cached;
    try {
      const blob = await tx<Blob | undefined>('readonly', (s) => s.get(src.slice(4)) as IDBRequest<Blob | undefined>);
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      urlCache.set(src, url);
      return url;
    } catch {
      return null;
    }
  },

  async clear(): Promise<void> {
    await tx('readwrite', (s) => s.clear());
    urlCache.forEach((u) => URL.revokeObjectURL(u));
    urlCache.clear();
  },
};
