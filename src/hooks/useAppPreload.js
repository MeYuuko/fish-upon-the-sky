import { useEffect, useState } from 'react';
import { FEATURE_LOADERS, preloadAllFeatures } from '../data/preloadFeatures.js';

/**
 * Coordinates parallel feature-bundle preloading and initial group data sync
 * so the welcome reveal only unlocks My tasks once everything is ready (or timed out).
 */
export function useAppPreload({ dataLoading, isOnline, timeoutMs = 9000 }) {
  const modulesTotal = FEATURE_LOADERS.length;
  const [modulesSettled, setModulesSettled] = useState(0);
  const [failedModules, setFailedModules] = useState([]);
  const [modulesDone, setModulesDone] = useState(false);
  const [lastLabel, setLastLabel] = useState('');
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    let active = true;

    const safetyTimer = window.setTimeout(() => {
      if (active) setTimedOut(true);
    }, timeoutMs);

    preloadAllFeatures({
      timeoutMs,
      onProgress: ({ settled, failed, lastLabel: label }) => {
        if (!active) return;
        setModulesSettled(settled);
        setFailedModules(failed);
        if (label) setLastLabel(label);
      },
    }).then((result) => {
      if (!active) return;
      setModulesSettled(result.settled);
      setFailedModules(result.failed);
      setModulesDone(true);
      if (result.timedOut) {
        setTimedOut(true);
      }
    });

    return () => {
      active = false;
      window.clearTimeout(safetyTimer);
    };
  }, [timeoutMs]);

  const dataDone = !dataLoading || !isOnline || timedOut;
  const ready = (modulesDone && dataDone) || timedOut;

  const totalSteps = modulesTotal + 1;
  const completedSteps = ready
    ? totalSteps
    : Math.min(totalSteps, modulesSettled + (dataDone ? 1 : 0));
  const progress = Math.min(100, Math.round((completedSteps / totalSteps) * 100));

  let statusText = 'Syncing group data…';
  if (ready) {
    statusText = !isOnline ? 'Offline · Ready with saved data' : 'All features ready';
  } else if (!modulesDone) {
    statusText = lastLabel
      ? `Loading ${lastLabel} (${modulesSettled}/${modulesTotal})…`
      : `Loading features (${modulesSettled}/${modulesTotal})…`;
  }

  let notice = '';
  if (!isOnline) {
    notice = 'Offline mode · Showing saved group data.';
  } else if (timedOut) {
    notice = 'Loaded with cached data · Syncing remaining updates in the background.';
  } else if (failedModules.length > 0) {
    notice = `Some modules will load on demand (${failedModules.join(', ')}).`;
  }

  return {
    ready,
    progress,
    statusText,
    notice,
    timedOut,
  };
}
