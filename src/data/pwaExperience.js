export const INSTALL_DISMISSED_KEY = 'fish-pwa-install-dismissed-v1';

export function isStandalonePwa() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true,
  );
}

export function isIosDevice() {
  if (typeof window === 'undefined') return false;
  const ua = String(window.navigator?.userAgent || '');
  return (
    /iPad|iPhone|iPod/i.test(ua) ||
    (window.navigator?.platform === 'MacIntel' && window.navigator?.maxTouchPoints > 1)
  );
}

export function isIosSafari() {
  if (typeof window === 'undefined' || isStandalonePwa() || !isIosDevice()) return false;
  const ua = String(window.navigator?.userAgent || '');
  return /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
}

export function getIosInstallMode() {
  if (typeof window === 'undefined' || isStandalonePwa() || !isIosDevice()) return null;
  const ua = String(window.navigator?.userAgent || '');
  const isSafariEngine = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
  return isSafariEngine ? 'safari' : 'browser';
}

export function canUseNativeShare() {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false;
  const coarsePointer =
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(String(navigator.userAgent || ''));
  return coarsePointer || mobileUa;
}

export async function syncAppBadge(count) {
  if (typeof navigator === 'undefined') return false;
  const normalized = Math.max(0, Math.floor(Number(count) || 0));
  try {
    if (normalized > 0 && typeof navigator.setAppBadge === 'function') {
      await navigator.setAppBadge(normalized);
      return true;
    }
    if (normalized === 0 && typeof navigator.clearAppBadge === 'function') {
      await navigator.clearAppBadge();
      return true;
    }
  } catch {
    // Ignore unsupported or blocked badging API
  }
  return false;
}

export async function shareOrCopyText({ title = 'FISH', text, url } = {}) {
  if (!text) return 'failed';

  if (canUseNativeShare()) {
    try {
      await navigator.share({ title, text, ...(url ? { url } : {}) });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to clipboard copy on non-abort share error
    }
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return 'copied';
    }
  } catch {
    // Ignore clipboard permission errors
  }

  return 'failed';
}
