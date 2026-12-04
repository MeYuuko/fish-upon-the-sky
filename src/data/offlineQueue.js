export const OFFLINE_QUEUE_KEY = 'fish-offline-queue-v1';
export const SNAPSHOT_CACHE_KEY = 'fish-cached-snapshot-v1';

const NETWORK_ERROR_PATTERN =
  /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet_disconnected|timeout|aborted/;

function getStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function isNetworkError(err) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  if (!err) return false;
  const message = String(err?.message || '').toLowerCase();
  if (NETWORK_ERROR_PATTERN.test(message)) {
    return true;
  }
  if (err?.name === 'TypeError' && /fetch|network/.test(message)) {
    return true;
  }
  return false;
}

export function readOfflineQueue() {
  const ls = getStorage();
  if (!ls) return [];
  try {
    const raw = ls.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeOfflineQueue(queue) {
  const ls = getStorage();
  if (!ls) return;
  try {
    if (!Array.isArray(queue) || queue.length === 0) {
      ls.removeItem(OFFLINE_QUEUE_KEY);
    } else {
      ls.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
    }
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function clearOfflineQueue() {
  writeOfflineQueue([]);
}

export function enqueueOfflineOp({ type, dedupeKey = '', payload }) {
  const queue = readOfflineQueue();

  if (type === 'deleteRippleNote' && payload?.noteId) {
    const pendingAddKey = `addRippleNote:${payload.noteId}`;
    const addIdx = queue.findIndex((item) => item.dedupeKey === pendingAddKey);
    if (addIdx !== -1) {
      const nextQueue = [...queue.slice(0, addIdx), ...queue.slice(addIdx + 1)];
      writeOfflineQueue(nextQueue);
      return nextQueue;
    }
  }

  const nextOp = {
    id: crypto.randomUUID(),
    type,
    dedupeKey,
    payload,
    createdAt: new Date().toISOString(),
  };

  if (dedupeKey) {
    const existingIdx = queue.findIndex((item) => item.dedupeKey === dedupeKey);
    if (existingIdx !== -1) {
      const nextQueue = queue.map((item, idx) => (idx === existingIdx ? nextOp : item));
      writeOfflineQueue(nextQueue);
      return nextQueue;
    }
  }

  const nextQueue = [...queue, nextOp];
  writeOfflineQueue(nextQueue);
  return nextQueue;
}

export async function flushOfflineQueue(executor) {
  let queue = readOfflineQueue();
  let flushed = 0;
  const errors = [];

  while (queue.length > 0) {
    const currentOp = queue[0];
    try {
      await executor(currentOp);
      queue = queue.slice(1);
      writeOfflineQueue(queue);
      flushed += 1;
    } catch (err) {
      if (isNetworkError(err)) {
        return {
          flushed,
          remaining: queue.length,
          networkPaused: true,
          errors,
        };
      }
      errors.push(err?.message || 'Sync failed');
      queue = queue.slice(1);
      writeOfflineQueue(queue);
    }
  }

  return {
    flushed,
    remaining: 0,
    networkPaused: false,
    errors,
  };
}

export function readCachedSnapshot() {
  const ls = getStorage();
  if (!ls) return null;
  try {
    const raw = ls.getItem(SNAPSHOT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCachedSnapshot({ profiles, polls, outings, busyDays, ripples }) {
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.setItem(
      SNAPSHOT_CACHE_KEY,
      JSON.stringify({
        profiles: profiles ?? {},
        polls: Array.isArray(polls) ? polls : [],
        outings: Array.isArray(outings) ? outings : [],
        busyDays: busyDays ?? {},
        ripples: Array.isArray(ripples) ? ripples : [],
        savedAt: Date.now(),
      }),
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}
