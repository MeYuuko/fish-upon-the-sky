import { useCallback, useEffect, useRef, useState } from 'react';
import {
  INSTALL_DISMISSED_KEY,
  getIosInstallMode,
  isStandalonePwa,
  syncAppBadge,
} from '../data/pwaExperience.js';

function isInstallDismissed() {
  try {
    return localStorage.getItem(INSTALL_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function usePwaExperience({ badgeCount = 0 } = {}) {
  const [updateReady, setUpdateReady] = useState(false);
  const [canInstall, setCanInstall] = useState(false);
  const [iosInstallMode, setIosInstallMode] = useState(
    () => (isInstallDismissed() ? null : getIosInstallMode()),
  );

  const waitingWorkerRef = useRef(null);
  const deferredPromptRef = useRef(null);
  const reloadingRef = useRef(false);

  useEffect(() => {
    syncAppBadge(badgeCount);
  }, [badgeCount]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleBeforeInstallPrompt = (event) => {
      if (isStandalonePwa()) return;
      event.preventDefault();
      deferredPromptRef.current = event;
      if (!isInstallDismissed()) {
        setCanInstall(true);
      }
    };

    const handleAppInstalled = () => {
      deferredPromptRef.current = null;
      setCanInstall(false);
      setIosInstallMode(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || !import.meta.env.PROD) {
      return undefined;
    }

    let active = true;
    let registrationRef = null;
    let cleanupUpdateFound = null;

    const handleControllerChange = () => {
      if (reloadingRef.current) return;
      reloadingRef.current = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        if (!active) return;
        registrationRef = reg;

        if (reg.waiting && navigator.serviceWorker.controller) {
          waitingWorkerRef.current = reg.waiting;
          setUpdateReady(true);
        }

        const handleUpdateFound = () => {
          const installing = reg.installing;
          if (!installing) return;
          const handleStateChange = () => {
            if (
              installing.state === 'installed' &&
              navigator.serviceWorker.controller &&
              active
            ) {
              waitingWorkerRef.current = reg.waiting || installing;
              setUpdateReady(true);
            }
          };
          installing.addEventListener('statechange', handleStateChange);
        };

        reg.addEventListener('updatefound', handleUpdateFound);
        cleanupUpdateFound = () => reg.removeEventListener('updatefound', handleUpdateFound);
      })
      .catch(() => {
        // Ignore service worker registration errors
      });

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        registrationRef?.update?.().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      active = false;
      cleanupUpdateFound?.();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    };
  }, []);

  const applyUpdate = useCallback(() => {
    const worker = waitingWorkerRef.current;
    if (worker) {
      worker.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  }, []);

  const promptInstall = useCallback(async () => {
    const promptEvent = deferredPromptRef.current;
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      deferredPromptRef.current = null;
      setCanInstall(false);
      return choice?.outcome === 'accepted';
    } catch {
      return false;
    }
  }, []);

  const dismissInstall = useCallback(() => {
    setCanInstall(false);
    setIosInstallMode(null);
    try {
      localStorage.setItem(INSTALL_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  return {
    updateReady,
    applyUpdate,
    canInstall,
    showIosInstallHint: Boolean(iosInstallMode),
    iosInstallMode,
    promptInstall,
    dismissInstall,
  };
}
