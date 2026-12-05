// Lớp lưu trữ: IndexedDB, tự chuyển sang bộ nhớ tạm nếu trình duyệt chặn IndexedDB
// (vd. một số chế độ riêng tư). Cả hai cùng một giao diện nên phần còn lại không cần biết.

export const DB_NAME = 'finnish-vocab';
export const DB_VERSION = 1;
export const KEYS = { progress: 'id', favorites: 'id', daily: 'date', meta: 'key', userWords: 'id' };
const STORES = Object.keys(KEYS);

export function memoryBackend() {
  const data = Object.fromEntries(STORES.map((s) => [s, new Map()]));
  return {
    persistent: false,
    async getAll(s) {
      return [...data[s].values()].map((v) => structuredClone(v));
    },
    async putMany(s, items) {
      for (const it of items) data[s].set(it[KEYS[s]], structuredClone(it));
    },
    async delete(s, key) {
      data[s].delete(key);
    },
    async clear(s) {
      data[s].clear();
    },
    async replaceAll(s, items) {
      data[s].clear();
      for (const it of items) data[s].set(it[KEYS[s]], structuredClone(it));
    },
  };
}

function openIdb(factory) {
  return new Promise((resolve, reject) => {
    const req = factory.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: KEYS[s] });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không mở được IndexedDB'));
    req.onblocked = () => reject(new Error('IndexedDB bị chặn'));
  });
}

function writeTx(db, s, fn) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(s, 'readwrite');
    fn(t.objectStore(s));
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Giao dịch bị hủy'));
  });
}

export async function idbBackend(factory = globalThis.indexedDB) {
  if (!factory) throw new Error('Không có IndexedDB');
  const db = await openIdb(factory);
  return {
    persistent: true,
    getAll(s) {
      return new Promise((resolve, reject) => {
        const r = db.transaction(s).objectStore(s).getAll();
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    },
    putMany: (s, items) => writeTx(db, s, (os) => items.forEach((it) => os.put(it))),
    delete: (s, key) => writeTx(db, s, (os) => os.delete(key)),
    clear: (s) => writeTx(db, s, (os) => os.clear()),
    replaceAll: (s, items) =>
      writeTx(db, s, (os) => {
        os.clear();
        items.forEach((it) => os.put(it));
      }),
  };
}

/** Mở IndexedDB; nếu thất bại trả về backend bộ nhớ (persistent = false). */
export async function openBackend(factory = globalThis.indexedDB) {
  try {
    return await idbBackend(factory);
  } catch (err) {
    console.warn('IndexedDB không dùng được, chuyển sang bộ nhớ tạm:', err);
    return memoryBackend();
  }
}
