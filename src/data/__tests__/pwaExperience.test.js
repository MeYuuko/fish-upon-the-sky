import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getIosInstallMode,
  isIosDevice,
  isIosSafari,
  isStandalonePwa,
  shareOrCopyText,
  syncAppBadge,
} from '../pwaExperience.js';

describe('pwaExperience', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls setAppBadge for positive count and clearAppBadge for zero', async () => {
    const setBadge = vi.fn(async () => {});
    const clearBadge = vi.fn(async () => {});
    Object.defineProperty(navigator, 'setAppBadge', { value: setBadge, configurable: true });
    Object.defineProperty(navigator, 'clearAppBadge', { value: clearBadge, configurable: true });

    expect(await syncAppBadge(3)).toBe(true);
    expect(setBadge).toHaveBeenCalledWith(3);

    expect(await syncAppBadge(0)).toBe(true);
    expect(clearBadge).toHaveBeenCalledTimes(1);
  });

  it('uses native share on mobile/coarse pointer and falls back to clipboard on desktop', async () => {
    const shareMock = vi.fn(async () => {});
    const writeTextMock = vi.fn(async () => {});
    Object.defineProperty(navigator, 'share', { value: shareMock, configurable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)');

    expect(await shareOrCopyText({ title: 'FISH', text: 'Vote now', url: 'https://fish.app' })).toBe('shared');
    expect(shareMock).toHaveBeenCalledWith({
      title: 'FISH',
      text: 'Vote now',
      url: 'https://fish.app',
    });

    shareMock.mockRejectedValueOnce(Object.assign(new Error('cancelled'), { name: 'AbortError' }));
    expect(await shareOrCopyText({ title: 'FISH', text: 'Vote now' })).toBe('cancelled');
    expect(writeTextMock).not.toHaveBeenCalled();

    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Windows NT 10.0)');
    expect(await shareOrCopyText({ title: 'FISH', text: 'Desktop copy' })).toBe('copied');
    expect(writeTextMock).toHaveBeenCalledWith('Desktop copy');
  });

  it('detects standalone mode and iOS browsers accurately', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    );
    expect(isStandalonePwa()).toBe(false);
    expect(isIosDevice()).toBe(true);
    expect(isIosSafari()).toBe(true);
    expect(getIosInstallMode()).toBe('safari');

    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) CriOS/130.0 Mobile/15E148 Safari/604.1',
    );
    expect(isIosDevice()).toBe(true);
    expect(isIosSafari()).toBe(false);
    expect(getIosInstallMode()).toBe('browser');

    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
    expect(isStandalonePwa()).toBe(true);
    expect(getIosInstallMode()).toBe(null);
    Object.defineProperty(navigator, 'standalone', { value: undefined, configurable: true });

    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    );
    expect(isIosDevice()).toBe(false);
    expect(getIosInstallMode()).toBe(null);
  });
});
