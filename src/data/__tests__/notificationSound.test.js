import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  isNotificationSoundEnabled,
  playNotificationSound,
  setNotificationSoundEnabled,
} from '../notificationSound.js';

describe('notificationSound', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('persists sound enabled/disabled preference in localStorage', () => {
    expect(isNotificationSoundEnabled()).toBe(true);
    setNotificationSoundEnabled(false);
    expect(isNotificationSoundEnabled()).toBe(false);
    setNotificationSoundEnabled(true);
    expect(isNotificationSoundEnabled()).toBe(true);
  });

  it('synthesizes Web Audio tones for ripple, vote, confirm, and note when enabled', () => {
    const startMock = vi.fn();
    const stopMock = vi.fn();
    const connectMock = vi.fn();

    class MockAudioContext {
      constructor() {
        this.currentTime = 0;
        this.state = 'running';
        this.destination = {};
      }
      createOscillator() {
        return {
          type: 'sine',
          frequency: { setValueAtTime: vi.fn() },
          connect: connectMock,
          start: startMock,
          stop: stopMock,
        };
      }
      createGain() {
        return {
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: connectMock,
        };
      }
      close() {
        return Promise.resolve();
      }
    }

    Object.defineProperty(window, 'AudioContext', { value: MockAudioContext, configurable: true });

    expect(playNotificationSound('ripple')).toBe(true);
    expect(startMock).toHaveBeenCalledTimes(2);

    expect(playNotificationSound('confirm')).toBe(true);
    expect(startMock).toHaveBeenCalledTimes(5);

    setNotificationSoundEnabled(false);
    expect(playNotificationSound('vote')).toBe(false);
    expect(startMock).toHaveBeenCalledTimes(5);
  });
});
