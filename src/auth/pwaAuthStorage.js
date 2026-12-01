const COOKIE_CHUNK_SIZE = 2800;
const COOKIE_MAX_AGE_SEC = 31536000; // 365 days
const IDB_NAME = 'fish-pwa-auth';
const IDB_VERSION = 1;
const IDB_STORE = 'kv';
const MEMBER_CACHE_KEY = 'fish-verified-member-v1';

let persistentStorageRequested = false;

/**
 * Ask the browser to mark origin storage as persistent (best-effort, idempotent).
 */
export async function requestPersistentStorage() {
  if (persistentStorageRequested) return false;
  persistentStorageRequested = true;
  try {
    const storage = globalThis.navigator?.storage;
    if (typeof storage?.persist === 'function') {
      return await storage.persist();
    }
  } catch {
    // Ignore storage persistence errors on unsupported browsers
  }
  return false;
}

function getLocalStorage() {
  try {
    return globalThis.window?.localStorage ?? globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readLocal(key) {
  const ls = getLocalStorage();
  if (!ls) return null;
  try {
    return ls.getItem(key);
  } catch {
    return null;
  }
}

function writeLocal(key, value) {
  const ls = getLocalStorage();
  if (!ls) return;
  try {
    ls.setItem(key, value);
  } catch {
    // Ignore quota / private browsing errors
  }
}

function removeLocal(key) {
  const ls = getLocalStorage();
  if (!ls) return;
  try {
    ls.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function hashKey(key) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function cookiePrefix(key) {
  return `futs_s_${hashKey(key)}`;
}

function getDocument() {
  try {
    return globalThis.document ?? null;
  } catch {
    return null;
  }
}

function isHttps() {
  try {
    const proto = globalThis.window?.location?.protocol ?? globalThis.location?.protocol;
    return proto === 'https:';
  } catch {
    return false;
  }
}

function buildCookieAttrs(maxAge) {
  const secure = isHttps() ? '; Secure' : '';
  return `Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

function parseCookieMap() {
  const doc = getDocument();
  if (!doc) return new Map();
  try {
    const raw = doc.cookie || '';
    const map = new Map();
    if (!raw) return map;
    for (const part of raw.split(';')) {
      const eq = part.indexOf('=');
      if (eq === -1) continue;
      const name = part.slice(0, eq).trim();
      const val = part.slice(eq + 1).trim();
      if (name) map.set(name, val);
    }
    return map;
  } catch {
    return new Map();
  }
}

function readCookieValue(key) {
  const doc = getDocument();
  if (!doc) return null;
  try {
    const prefix = cookiePrefix(key);
    const map = parseCookieMap();
    const countRaw = map.get(`${prefix}.n`);
    if (!countRaw) return null;
    const count = Number.parseInt(countRaw, 10);
    if (!Number.isInteger(count) || count <= 0) return null;

    let encoded = '';
    for (let i = 0; i < count; i += 1) {
      const chunk = map.get(`${prefix}.${i}`);
      if (typeof chunk !== 'string') return null;
      encoded += chunk;
    }
    return decodeURIComponent(encoded);
  } catch {
    return null;
  }
}

function writeCookieValue(key, value) {
  const doc = getDocument();
  if (!doc) return;
  try {
    const prefix = cookiePrefix(key);
    const map = parseCookieMap();
    const prevCount = Number.parseInt(map.get(`${prefix}.n`) || '0', 10) || 0;

    const encoded = encodeURIComponent(value);
    const chunks = [];
    for (let i = 0; i < encoded.length; i += COOKIE_CHUNK_SIZE) {
      chunks.push(encoded.slice(i, i + COOKIE_CHUNK_SIZE));
    }
    if (chunks.length === 0) chunks.push('');

    const attrs = buildCookieAttrs(COOKIE_MAX_AGE_SEC);
    for (let i = 0; i < chunks.length; i += 1) {
      doc.cookie = `${prefix}.${i}=${chunks[i]}; ${attrs}`;
    }
    doc.cookie = `${prefix}.n=${chunks.length}; ${attrs}`;

    const expireAttrs = buildCookieAttrs(0);
    for (let i = chunks.length; i < prevCount; i += 1) {
      doc.cookie = `${prefix}.${i}=; ${expireAttrs}`;
    }
  } catch {
    // Ignore cookie write errors
  }
}

function removeCookieValue(key) {
  const doc = getDocument();
  if (!doc) return;
  try {
    const prefix = cookiePrefix(key);
    const map = parseCookieMap();
    const count = Number.parseInt(map.get(`${prefix}.n`) || '0', 10) || 0;
    const expireAttrs = buildCookieAttrs(0);
    doc.cookie = `${prefix}.n=; ${expireAttrs}`;
    for (let i = 0; i < count; i += 1) {
      doc.cookie = `${prefix}.${i}=; ${expireAttrs}`;
    }
  } catch {
    // Ignore cookie remove errors
  }
}

const IDB_TIMEOUT_MS = 800;
let idbPromise = null;

function withTimeout(promise, ms = IDB_TIMEOUT_MS, fallback = null) {
  return Promise.race([
    promise,
    new Promise((resolve) => {
      setTimeout(() => resolve(fallback), ms);
    }),
  ]);
}

function getIndexedDB() {
  try {
    return globalThis.window?.indexedDB ?? globalThis.indexedDB ?? null;
  } catch {
    return null;
  }
}

function openIdb() {
  const idb = getIndexedDB();
  if (!idb) return Promise.resolve(null);
  if (idbPromise) return idbPromise;

  idbPromise = withTimeout(
    new Promise((resolve) => {
      try {
        const req = idb.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          db.onversionchange = () => {
            db.close();
            idbPromise = null;
          };
          db.onclose = () => {
            idbPromise = null;
          };
          resolve(db);
        };
        req.onerror = () => {
          idbPromise = null;
          resolve(null);
        };
        req.onblocked = () => {
          idbPromise = null;
          resolve(null);
        };
      } catch {
        idbPromise = null;
        resolve(null);
      }
    }),
    IDB_TIMEOUT_MS,
    null,
  );

  return idbPromise;
}

async function readIdb(key) {
  const db = await openIdb();
  if (!db) return null;
  return withTimeout(
    new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(key);
        req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
        req.onerror = () => resolve(null);
      } catch {
        idbPromise = null;
        resolve(null);
      }
    }),
    IDB_TIMEOUT_MS,
    null,
  );
}

async function writeIdb(key, value) {
  const db = await openIdb();
  if (!db) return;
  return withTimeout(
    new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        const req = store.put(value, key);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        idbPromise = null;
        resolve();
      }
    }),
    IDB_TIMEOUT_MS,
    undefined,
  );
}

async function removeIdb(key) {
  const db = await openIdb();
  if (!db) return;
  return withTimeout(
    new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        const req = store.delete(key);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        idbPromise = null;
        resolve();
      }
    }),
    IDB_TIMEOUT_MS,
    undefined,
  );
}

/**
 * Triple-layer self-healing storage adapter for Supabase Auth in PWAs:
 * localStorage <-> chunked first-party cookies <-> IndexedDB.
 */
export const pwaAuthStorage = {
  async getItem(key) {
    const local = readLocal(key);
    if (local !== null) {
      if (readCookieValue(key) === null) {
        writeCookieValue(key, local);
      }
      readIdb(key)
        .then((idbVal) => {
          if (idbVal === null) return writeIdb(key, local);
          return undefined;
        })
        .catch(() => {});
      return local;
    }

    const fromCookie = readCookieValue(key);
    if (fromCookie !== null) {
      writeLocal(key, fromCookie);
      writeIdb(key, fromCookie).catch(() => {});
      return fromCookie;
    }

    const fromIdb = await readIdb(key);
    if (fromIdb !== null) {
      writeLocal(key, fromIdb);
      writeCookieValue(key, fromIdb);
      return fromIdb;
    }

    return null;
  },

  async setItem(key, value) {
    writeLocal(key, value);
    writeCookieValue(key, value);
    writeIdb(key, value).catch(() => {});
  },

  async removeItem(key) {
    removeLocal(key);
    removeCookieValue(key);
    removeIdb(key).catch(() => {});
  },
};

export async function readCachedMember(userId) {
  if (!userId) return null;
  try {
    const raw = await pwaAuthStorage.getItem(MEMBER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.userId === userId && parsed?.memberId) {
      return parsed;
    }
  } catch {
    // Ignore malformed cache
  }
  return null;
}

export async function writeCachedMember({ userId, email = '', memberId }) {
  if (!userId || !memberId) return;
  try {
    await pwaAuthStorage.setItem(
      MEMBER_CACHE_KEY,
      JSON.stringify({
        userId,
        email,
        memberId,
        verifiedAt: Date.now(),
      }),
    );
  } catch {
    // Ignore cache write errors
  }
}

export async function clearCachedMember() {
  try {
    await pwaAuthStorage.removeItem(MEMBER_CACHE_KEY);
  } catch {
    // Ignore cache clear errors
  }
}

/**
 * Reads the persisted Supabase session directly from triple-layer storage
 * (used as a fallback when offline or if getSession() fails transiently).
 */
export async function readStoredSupabaseSession(supabaseUrl) {
  if (!supabaseUrl) return null;
  try {
    const projectRef = new URL(supabaseUrl).hostname.split('.')[0];
    if (!projectRef) return null;
    const storageKey = `sb-${projectRef}-auth-token`;
    const raw = await pwaAuthStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const session = parsed?.currentSession ?? parsed;
    if (session?.refresh_token && session?.user) {
      return session;
    }
  } catch {
    // Ignore malformed or missing session
  }
  return null;
}
