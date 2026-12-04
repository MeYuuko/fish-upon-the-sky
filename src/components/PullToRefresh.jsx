import { useEffect, useRef, useState } from 'react';
import { haptic } from './pondUtils.js';

const PULL_THRESHOLD = 60;
const MAX_PULL = 84;

export default function PullToRefresh({ enabled = true, onRefresh }) {
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const startYRef = useRef(0);
  const pullingRef = useRef(false);
  const crossedThresholdRef = useRef(false);
  const pullDistanceRef = useRef(0);
  const refreshingRef = useRef(false);

  useEffect(() => {
    refreshingRef.current = refreshing;
  }, [refreshing]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined;

    const handleTouchStart = (event) => {
      if (refreshingRef.current || window.scrollY > 0 || event.touches.length !== 1) return;
      startYRef.current = event.touches[0].clientY;
      pullingRef.current = true;
      crossedThresholdRef.current = false;
    };

    const handleTouchMove = (event) => {
      if (!pullingRef.current || refreshingRef.current) return;
      if (window.scrollY > 0) {
        pullingRef.current = false;
        pullDistanceRef.current = 0;
        setPullDistance(0);
        return;
      }
      const delta = event.touches[0].clientY - startYRef.current;
      if (delta <= 0) {
        pullDistanceRef.current = 0;
        setPullDistance(0);
        return;
      }
      const damped = Math.min(MAX_PULL, Math.round(delta * 0.48));
      pullDistanceRef.current = damped;
      setPullDistance(damped);

      if (damped >= PULL_THRESHOLD && !crossedThresholdRef.current) {
        crossedThresholdRef.current = true;
        haptic(12);
      } else if (damped < PULL_THRESHOLD) {
        crossedThresholdRef.current = false;
      }
    };

    const handleTouchEnd = async () => {
      if (!pullingRef.current) return;
      pullingRef.current = false;
      const dist = pullDistanceRef.current;
      pullDistanceRef.current = 0;

      if (dist >= PULL_THRESHOLD && typeof onRefresh === 'function') {
        setRefreshing(true);
        setPullDistance(PULL_THRESHOLD);
        try {
          await onRefresh();
        } finally {
          setRefreshing(false);
          setPullDistance(0);
        }
      } else {
        setPullDistance(0);
      }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [enabled, onRefresh]);

  if (!enabled || (pullDistance === 0 && !refreshing)) return null;

  const ready = pullDistance >= PULL_THRESHOLD;

  return (
    <div
      className={`ptr-indicator${ready ? ' is-ready' : ''}${refreshing ? ' is-refreshing' : ''}`}
      style={{ transform: `translate3d(-50%, ${Math.max(8, pullDistance - 24)}px, 0)` }}
      role="status"
      aria-live="polite"
    >
      <span className="ptr-dot" aria-hidden="true" />
      <span>
        {refreshing
          ? 'Refreshing…'
          : ready
            ? 'Release to sync'
            : 'Pull to sync'}
      </span>
    </div>
  );
}
