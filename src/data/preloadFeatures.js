export const loadCalendarView = () => import('../components/CalendarView.jsx');
export const loadOutingsView = () => import('../components/OutingsView.jsx');
export const loadRipplesView = () => import('../components/RipplesView.jsx');
export const loadSplashView = () => import('../components/SplashView.jsx');
export const loadTripVaultView = () => import('../components/TripVaultView.jsx');
export const loadFishesView = () => import('../components/FishesView.jsx');
export const loadNewPollModal = () => import('../components/NewPollModal.jsx');
export const loadSkyReplayModal = () => import('../components/SkyReplayModal.jsx');

export const FEATURE_LOADERS = [
  { id: 'calendar', label: 'Calendar', load: loadCalendarView },
  { id: 'outings', label: 'Outings', load: loadOutingsView },
  { id: 'ripples', label: 'Ripples', load: loadRipplesView },
  { id: 'splash', label: 'Splash', load: loadSplashView },
  { id: 'vault', label: 'Vault', load: loadTripVaultView },
  { id: 'fishes', label: 'Fishes', load: loadFishesView },
  { id: 'new-poll', label: 'New plan modal', load: loadNewPollModal },
  { id: 'sky-replay', label: 'Sky replay modal', load: loadSkyReplayModal },
];

/**
 * Eagerly preload all lazy feature chunks in parallel with a timeout safeguard.
 * Never rejects; failed or timed-out modules fall back to on-demand loading.
 */
export async function preloadAllFeatures({
  onProgress,
  timeoutMs = 9000,
  loaders = FEATURE_LOADERS,
} = {}) {
  const total = loaders.length;
  let loaded = 0;
  let settled = 0;
  const failed = [];

  if (total === 0) {
    return { loaded: 0, settled: 0, total: 0, failed: [], timedOut: false };
  }

  const tasks = loaders.map((item) =>
    Promise.resolve()
      .then(() => item.load())
      .then(() => {
        loaded += 1;
      })
      .catch(() => {
        failed.push(item.label);
      })
      .finally(() => {
        settled += 1;
        onProgress?.({
          loaded,
          settled,
          total,
          failed: [...failed],
          lastLabel: item.label,
        });
      }),
  );

  let timerId = null;
  let timedOut = false;

  try {
    await Promise.race([
      Promise.all(tasks),
      new Promise((resolve) => {
        timerId = setTimeout(() => {
          timedOut = true;
          resolve();
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
  }

  return {
    loaded,
    settled,
    total,
    failed,
    timedOut,
  };
}
