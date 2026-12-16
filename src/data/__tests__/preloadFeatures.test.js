import { describe, expect, it, vi } from 'vitest';
import { preloadAllFeatures } from '../preloadFeatures.js';

describe('preloadAllFeatures', () => {
  it('loads all modules in parallel and reports incremental progress', async () => {
    const progressEvents = [];
    const loaders = [
      { id: 'a', label: 'Module A', load: vi.fn().mockResolvedValue({ default: 'A' }) },
      { id: 'b', label: 'Module B', load: vi.fn().mockResolvedValue({ default: 'B' }) },
      { id: 'c', label: 'Module C', load: vi.fn().mockResolvedValue({ default: 'C' }) },
    ];

    const result = await preloadAllFeatures({
      loaders,
      onProgress: (info) => progressEvents.push(info),
    });

    expect(result).toEqual({
      loaded: 3,
      settled: 3,
      total: 3,
      failed: [],
      timedOut: false,
    });
    expect(progressEvents).toHaveLength(3);
    expect(progressEvents[2].settled).toBe(3);
    expect(progressEvents[2].total).toBe(3);
  });

  it('records failed module labels without rejecting', async () => {
    const loaders = [
      { id: 'ok', label: 'Calendar', load: vi.fn().mockResolvedValue({}) },
      { id: 'bad', label: 'Ripples', load: vi.fn().mockRejectedValue(new Error('network error')) },
      { id: 'ok2', label: 'Vault', load: vi.fn().mockResolvedValue({}) },
    ];

    const result = await preloadAllFeatures({ loaders });

    expect(result).toEqual({
      loaded: 2,
      settled: 3,
      total: 3,
      failed: ['Ripples'],
      timedOut: false,
    });
  });

  it('resolves with timedOut: true when a loader exceeds timeoutMs', async () => {
    const loaders = [
      { id: 'fast', label: 'Calendar', load: vi.fn().mockResolvedValue({}) },
      { id: 'hang', label: 'Splash', load: vi.fn(() => new Promise(() => {})) },
    ];

    const result = await preloadAllFeatures({
      loaders,
      timeoutMs: 30,
    });

    expect(result.timedOut).toBe(true);
    expect(result.loaded).toBe(1);
    expect(result.total).toBe(2);
  });
});
