export const SOUND_ENABLED_KEY = 'fish-notification-sound-v1';

const SOUND_PATTERNS = {
  ripple: [
    { freq: 587.33, type: 'sine', delay: 0, duration: 0.16, gain: 0.11 },
    { freq: 880, type: 'triangle', delay: 0.09, duration: 0.22, gain: 0.12 },
  ],
  vote: [
    { freq: 523.25, type: 'sine', delay: 0, duration: 0.11, gain: 0.1 },
    { freq: 659.25, type: 'sine', delay: 0.08, duration: 0.16, gain: 0.12 },
  ],
  confirm: [
    { freq: 523.25, type: 'sine', delay: 0, duration: 0.14, gain: 0.1 },
    { freq: 659.25, type: 'sine', delay: 0.08, duration: 0.16, gain: 0.11 },
    { freq: 783.99, type: 'triangle', delay: 0.16, duration: 0.24, gain: 0.13 },
  ],
  note: [
    { freq: 659.25, type: 'sine', delay: 0, duration: 0.12, gain: 0.1 },
    { freq: 783.99, type: 'sine', delay: 0.09, duration: 0.18, gain: 0.11 },
  ],
  default: [
    { freq: 659.25, type: 'sine', delay: 0, duration: 0.12, gain: 0.1 },
    { freq: 783.99, type: 'sine', delay: 0.09, duration: 0.18, gain: 0.11 },
  ],
};

export function isNotificationSoundEnabled() {
  try {
    return localStorage.getItem(SOUND_ENABLED_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setNotificationSoundEnabled(enabled) {
  try {
    localStorage.setItem(SOUND_ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function playNotificationSound(kind = 'default') {
  if (!isNotificationSoundEnabled() || typeof window === 'undefined') return false;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (typeof AudioCtx !== 'function') return false;

  try {
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }

    const notes = SOUND_PATTERNS[kind] || SOUND_PATTERNS.default;
    const now = ctx.currentTime;

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      const startAt = now + note.delay;
      const endAt = startAt + note.duration;

      osc.type = note.type;
      osc.frequency.setValueAtTime(note.freq, startAt);

      gainNode.gain.setValueAtTime(0.0001, startAt);
      gainNode.gain.exponentialRampToValueAtTime(note.gain, startAt + 0.018);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, endAt);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(startAt);
      osc.stop(endAt + 0.02);
    }

    window.setTimeout(() => {
      if (typeof ctx.close === 'function') {
        ctx.close().catch(() => {});
      }
    }, 650);

    return true;
  } catch {
    return false;
  }
}
