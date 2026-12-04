import { useEffect, useState } from 'react';
import { AuthLayout } from './AuthEntry.jsx';
import { SessionExitButton } from './SessionExitButton.jsx';
import {
  clearCachedMember,
  readCachedMember,
  writeCachedMember,
} from './pwaAuthStorage.js';
import { fetchCurrentMemberId } from '../data/supabaseClient.js';
import { people } from '../data/members.js';

export default function MemberGate({
  client,
  currentUserId = '',
  currentUserEmail = '',
  onSignOut,
  passwordResetNotice,
  renderReady,
}) {
  const [status, setStatus] = useState('loading');
  const [memberId, setMemberId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!client) return undefined;
    let active = true;
    setErrorMsg('');

    (async () => {
      let hasCached = false;
      if (currentUserId) {
        const cached = await readCachedMember(currentUserId);
        if (!active) return;
        if (cached?.memberId && people.some((person) => person.id === cached.memberId)) {
          hasCached = true;
          setMemberId(cached.memberId);
          setStatus('ready');
        }
      }

      if (!hasCached) {
        setStatus('loading');
      }

      try {
        const resolvedId = await fetchCurrentMemberId(client);
        if (!active) return;
        if (resolvedId && people.some((person) => person.id === resolvedId)) {
          setMemberId(resolvedId);
          setStatus('ready');
          if (currentUserId) {
            writeCachedMember({
              userId: currentUserId,
              email: currentUserEmail,
              memberId: resolvedId,
            });
          }
        } else {
          await clearCachedMember();
          if (!active) return;
          setMemberId(null);
          setStatus('unlinked');
        }
      } catch (err) {
        if (!active) return;
        if (!hasCached) {
          setErrorMsg(err?.message || 'Không thể kiểm tra tài khoản thành viên.');
          setStatus('error');
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [client, currentUserId, currentUserEmail, retryCount]);

  if (status === 'loading') {
    return (
      <AuthLayout>
        <div className="auth-inner">
          <h1 id="auth-heading">Opening your planner</h1>
          <p className="auth-intro" role="status">Checking your member access…</p>
        </div>
      </AuthLayout>
    );
  }

  if (status === 'error') {
    return (
      <AuthLayout>
        <div className="auth-inner">
          <h1 id="auth-heading">Không thể kết nối</h1>
          <p className="auth-intro" role="alert">{errorMsg}</p>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="auth-primary" onClick={() => setRetryCount((c) => c + 1)}>
              Thử lại
            </button>
            <SessionExitButton onExit={onSignOut} />
          </div>
        </div>
      </AuthLayout>
    );
  }

  if (status === 'unlinked') {
    return (
      <AuthLayout>
        <div className="auth-inner">
          {passwordResetNotice && <p className="auth-notice auth-success">{passwordResetNotice}</p>}
          <h1 id="auth-heading">Tài khoản chưa được liên kết</h1>
          <p className="auth-intro">
            {currentUserEmail
              ? `Tài khoản ${currentUserEmail} chưa nằm trong danh sách 7 thành viên.`
              : 'Tài khoản này chưa nằm trong danh sách 7 thành viên.'}{' '}
            Hãy nhờ trưởng nhóm thêm email hoặc Clerk user ID của bạn vào bảng <code>member_accounts</code> trên Supabase.
          </p>
          <SessionExitButton onExit={onSignOut} />
        </div>
      </AuthLayout>
    );
  }

  return renderReady(memberId);
}
