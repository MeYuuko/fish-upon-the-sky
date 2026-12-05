export default function PwaBanners({
  updateReady = false,
  onApplyUpdate,
  canInstall = false,
  showIosInstallHint = false,
  iosInstallMode = 'safari',
  onInstall,
  onDismissInstall,
}) {
  if (updateReady) {
    return (
      <div className="pwa-banner pwa-banner--update" role="status" aria-live="polite">
        <div className="pwa-banner-copy">
          <span className="pwa-banner-dot is-update" aria-hidden="true" />
          <span>New version of FISH is ready</span>
        </div>
        <div className="pwa-banner-actions">
          <button type="button" className="quiet-button pwa-banner-btn" onClick={onApplyUpdate}>
            Reload
          </button>
        </div>
      </div>
    );
  }

  if (canInstall) {
    return (
      <div className="pwa-banner pwa-banner--install" role="region" aria-label="Install app">
        <div className="pwa-banner-copy">
          <span className="pwa-banner-dot" aria-hidden="true" />
          <span>Install FISH on your home screen for faster offline access</span>
        </div>
        <div className="pwa-banner-actions">
          <button type="button" className="quiet-button pwa-banner-btn" onClick={onDismissInstall}>
            Later
          </button>
          <button type="button" className="button button-primary pwa-banner-install-btn" onClick={onInstall}>
            Install
          </button>
        </div>
      </div>
    );
  }

  if (showIosInstallHint) {
    return (
      <div className="pwa-banner pwa-banner--install" role="region" aria-label="Add to Home Screen">
        <div className="pwa-banner-copy">
          <span className="pwa-banner-dot" aria-hidden="true" />
          <span>
            {iosInstallMode === 'browser' ? (
              <>
                Install FISH on iPhone: tap <strong>Share</strong> → <strong>Add to Home Screen</strong>{' '}
                (or open in Safari for the best PWA experience)
              </>
            ) : (
              <>
                Install FISH on iPhone: tap <strong>Share</strong> → <strong>Add to Home Screen</strong>
              </>
            )}
          </span>
        </div>
        <div className="pwa-banner-actions">
          <button type="button" className="quiet-button pwa-banner-btn" onClick={onDismissInstall}>
            Got it
          </button>
        </div>
      </div>
    );
  }

  return null;
}
