import { useState } from 'react';

export function SessionExitButton({ onExit }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function exit() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await onExit();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="session-exit">
      <button type="button" className="quiet-button" aria-disabled={busy || undefined} onClick={exit}>
        {busy ? 'Signing out…' : 'Sign out'}
      </button>
      {failed && <span role="alert">Couldn’t sign out. Please try again.</span>}
    </div>
  );
}
