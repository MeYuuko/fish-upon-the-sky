import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearOfflineQueue,
  enqueueOfflineOp,
  flushOfflineQueue,
  isNetworkError,
  readCachedSnapshot,
  readOfflineQueue,
  writeCachedSnapshot,
} from '../offlineQueue.js';

describe('offlineQueue', () => {
  beforeEach(() => {
    localStorage.clear();
    clearOfflineQueue();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('enqueues, reads, and clears operations in FIFO order', () => {
    enqueueOfflineOp({ type: 'createPoll', payload: { id: 'p-1' } });
    enqueueOfflineOp({ type: 'saveOuting', payload: { id: 'o-1' } });

    const queue = readOfflineQueue();
    expect(queue).toHaveLength(2);
    expect(queue[0].type).toBe('createPoll');
    expect(queue[1].type).toBe('saveOuting');

    clearOfflineQueue();
    expect(readOfflineQueue()).toEqual([]);
  });

  it('coalesces duplicate dedupeKey operations for votes and busy days', () => {
    enqueueOfflineOp({
      type: 'setVote',
      dedupeKey: 'setVote:p1:bao:votes:2026-12-20',
      payload: { pollId: 'p1', memberId: 'bao', kind: 'votes', option: '2026-12-20', selected: true },
    });
    enqueueOfflineOp({
      type: 'setBusyDay',
      dedupeKey: 'setBusyDay:bao:2026-12-21',
      payload: { memberId: 'bao', day: '2026-12-21', busy: true },
    });
    enqueueOfflineOp({
      type: 'setVote',
      dedupeKey: 'setVote:p1:bao:votes:2026-12-20',
      payload: { pollId: 'p1', memberId: 'bao', kind: 'votes', option: '2026-12-20', selected: false },
    });

    const queue = readOfflineQueue();
    expect(queue).toHaveLength(2);
    expect(queue[0].payload.selected).toBe(false);
    expect(queue[1].type).toBe('setBusyDay');
  });

  it('cancels out an unsent addRippleNote when deleteRippleNote is queued for the same noteId', () => {
    enqueueOfflineOp({
      type: 'addRippleNote',
      dedupeKey: 'addRippleNote:rn-1',
      payload: { note: { id: 'rn-1', rippleId: 'rip-1', text: 'hi' } },
    });
    enqueueOfflineOp({
      type: 'deleteRippleNote',
      dedupeKey: 'deleteRippleNote:rn-1',
      payload: { noteId: 'rn-1' },
    });

    expect(readOfflineQueue()).toEqual([]);
  });

  it('detects network errors vs permanent server/RLS errors', () => {
    expect(isNetworkError(new TypeError('Failed to fetch'))).toBe(true);
    expect(isNetworkError(new Error('NetworkError when attempting to fetch resource.'))).toBe(true);
    expect(isNetworkError({ code: '42501', message: 'new row violates row-level security policy' })).toBe(false);

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(isNetworkError(new Error('anything'))).toBe(true);
  });

  it('flushes all ops on success and preserves remaining ops on network pause', async () => {
    enqueueOfflineOp({ type: 'setBusyDay', payload: { day: '2026-12-10' } });
    enqueueOfflineOp({ type: 'setBusyDay', payload: { day: '2026-12-11' } });
    enqueueOfflineOp({ type: 'setBusyDay', payload: { day: '2026-12-12' } });

    let calls = 0;
    const paused = await flushOfflineQueue(async () => {
      calls += 1;
      if (calls === 2) {
        throw new TypeError('Failed to fetch');
      }
    });

    expect(paused).toEqual({
      flushed: 1,
      remaining: 2,
      networkPaused: true,
      errors: [],
    });
    expect(readOfflineQueue().map((op) => op.payload.day)).toEqual(['2026-12-11', '2026-12-12']);

    const completed = await flushOfflineQueue(async () => {});
    expect(completed).toEqual({
      flushed: 2,
      remaining: 0,
      networkPaused: false,
      errors: [],
    });
    expect(readOfflineQueue()).toEqual([]);
  });

  it('drops permanently rejected non-network ops and continues flushing valid ops', async () => {
    enqueueOfflineOp({ type: 'savePoll', payload: { id: 'bad' } });
    enqueueOfflineOp({ type: 'setBusyDay', payload: { day: '2026-12-15' } });

    const executed = [];
    const result = await flushOfflineQueue(async (op) => {
      if (op.payload.id === 'bad') {
        throw new Error('RLS policy rejected');
      }
      executed.push(op.payload.day);
    });

    expect(result).toEqual({
      flushed: 1,
      remaining: 0,
      networkPaused: false,
      errors: ['RLS policy rejected'],
    });
    expect(executed).toEqual(['2026-12-15']);
    expect(readOfflineQueue()).toEqual([]);
  });

  it('round-trips snapshot cache in localStorage', () => {
    expect(readCachedSnapshot()).toBeNull();
    writeCachedSnapshot({
      profiles: { bao: { nickname: 'Bảo' } },
      polls: [{ id: 'p-1' }],
      outings: [{ id: 'o-1' }],
      busyDays: { bao: ['2026-12-20'] },
      ripples: [],
    });

    const snap = readCachedSnapshot();
    expect(snap).toMatchObject({
      profiles: { bao: { nickname: 'Bảo' } },
      polls: [{ id: 'p-1' }],
      outings: [{ id: 'o-1' }],
      busyDays: { bao: ['2026-12-20'] },
      ripples: [],
    });
    expect(typeof snap.savedAt).toBe('number');
  });
});
