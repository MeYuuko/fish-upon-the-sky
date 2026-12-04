import { useCallback, useEffect, useRef, useState } from 'react';

export function haptic(ms = 10) {
  try {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: coarse)')?.matches &&
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore unsupported or blocked vibration API
  }
}

export function useBubbles() {
  const [bubbles, setBubbles] = useState([]);
  const timersRef = useRef(new Set());
  const idRef = useRef(0);

  const spawnBubble = useCallback((emoji, clientX, clientY) => {
    const id = ++idRef.current;
    const sway = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 8);
    setBubbles((prev) => [...prev.slice(-11), { id, emoji, x: clientX, y: clientY, sway }]);
    const timer = window.setTimeout(() => {
      timersRef.current.delete(timer);
      setBubbles((prev) => prev.filter((b) => b.id !== id));
    }, 1400);
    timersRef.current.add(timer);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
    };
  }, []);

  return { bubbles, spawnBubble };
}
