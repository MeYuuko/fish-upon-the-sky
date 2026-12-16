import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { SessionExitButton } from './auth/SessionExitButton.jsx';
import AuthEntry, { AuthLayout } from './auth/AuthEntry.jsx';
import {
  clerkPublishableKey,
  hasSupabaseConfiguration,
  supabaseUrl,
} from './auth/auth-config.js';
import {
  clearCachedMember,
  readStoredSupabaseSession,
} from './auth/pwaAuthStorage.js';
import MemberGate from './auth/MemberGate.jsx';
import { GOOGLE_SHEETS_SCOPE, revokeGoogleToken } from './auth/google-auth.js';
import { getGoogleSupabase } from './data/supabaseClient.js';
import { people } from './data/members.js';
import {
  getPushStatus,
  sendTestLocalNotification,
  subscribeDevicePush,
  unsubscribeDevicePush,
} from './data/pushNotifications.js';
import { playNotificationSound } from './data/notificationSound.js';
import { useGroupData } from './data/useGroupData.js';
import {
  loadCalendarView,
  loadFishesView,
  loadNewPollModal,
  loadOutingsView,
  loadRipplesView,
  loadSkyReplayModal,
  loadSplashView,
  loadTripVaultView,
} from './data/preloadFeatures.js';
import { useAppPreload } from './hooks/useAppPreload.js';
import { usePwaExperience } from './hooks/usePwaExperience.js';
import WelcomeReveal from './components/GlassLogoReveal.jsx';
import HomeView from './components/HomeView.jsx';
import BeamWordmarkFooter from './components/BeamWordmarkFooter.jsx';
import LiquidGlassTabBar from './components/LiquidGlassTabBar.jsx';
import PullToRefresh from './components/PullToRefresh.jsx';
import PwaBanners from './components/PwaBanners.jsx';
import { AvatarPickerModal } from './components/FishAvatar.jsx';
import { Avatar, Icon } from './components/AppPrimitives.jsx';
import logoLight from '../Logo/Logo.svg';
import logoDark from '../Logo/Logo white verse.svg';

const ClerkAuthRoot = lazy(() => import('./auth/ClerkAuthRoot.jsx'));
const CalendarView = lazy(loadCalendarView);
const OutingsView = lazy(loadOutingsView);
const NewPollModal = lazy(loadNewPollModal);
const TripVaultView = lazy(loadTripVaultView);
const FishesView = lazy(loadFishesView);
const RipplesView = lazy(loadRipplesView);
const SplashView = lazy(loadSplashView);
const DropRippleModal = lazy(() =>
  loadRipplesView().then((m) => ({ default: m.DropRippleModal })),
);
const SkyReplayModal = lazy(loadSkyReplayModal);

const navItems = [
  { id: 'home', label: 'My tasks', icon: 'home' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar' },
  { id: 'outings', label: 'Outings', icon: 'spark' },
  { id: 'ripples', label: 'Ripples', icon: 'ripple' },
  { id: 'splash', label: 'Splash', icon: 'splash' },
  { id: 'vault', label: 'Vault', icon: 'folder' },
  { id: 'members', label: 'Fishes', icon: 'people' },
];

export function PlannerApp({
  client,
  currentMemberId,
  currentUserEmail = '',
  googleAccessToken = '',
  googleSheetsToken = '',
  onUpdateGoogleToken,
  onClearGoogleToken,
  onSignOut,
  onSwitchMember,
  passwordResetNotice,
}) {
  const reduceMotion = useReducedMotion();
  const [showReveal, setShowReveal] = useState(true);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('fish-theme') || 'dark';
    } catch {
      return 'dark';
    }
  });
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const requested = new URLSearchParams(window.location.search).get('tab');
      if (requested && navItems.some((item) => item.id === requested)) {
        return requested;
      }
    } catch {
      // Ignore URL parsing errors
    }
    return 'home';
  });

  useEffect(() => {
    try {
      localStorage.setItem('fish-theme', theme);
    } catch {
      // Ignore storage errors in restricted contexts
    }
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('theme-dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#112358' : '#F4F5FA');
    }
  }, [theme]);
  const [showPollModal, setShowPollModal] = useState(false);
  const [pollInitialDates, setPollInitialDates] = useState([]);
  const [showRippleModal, setShowRippleModal] = useState(false);
  const [showReplayModal, setShowReplayModal] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushToast, setPushToast] = useState('');
  const didMountTabRef = useRef(false);

  useEffect(() => {
    let active = true;
    getPushStatus().then((status) => {
      if (active) setPushSubscribed(Boolean(status.subscribed));
    });
    return () => {
      active = false;
    };
  }, [currentMemberId]);

  const showPushNotice = useCallback((msg) => {
    setPushToast(msg);
    window.setTimeout(() => {
      setPushToast((cur) => (cur === msg ? '' : cur));
    }, 4200);
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return undefined;
    const handleSwMessage = (event) => {
      if (event.data?.type !== 'FISH_PUSH_RECEIVED') return;
      const incoming = event.data.payload || {};
      playNotificationSound(incoming.kind || 'default');
      if (incoming.title) {
        const text = incoming.body ? `${incoming.title} — ${incoming.body}` : incoming.title;
        showPushNotice(text);
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleSwMessage);
  }, [showPushNotice]);

  const handleTogglePush = async () => {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      if (pushSubscribed) {
        await unsubscribeDevicePush(client);
        setPushSubscribed(false);
        showPushNotice('Notifications paused on this device.');
      } else {
        const res = await subscribeDevicePush(client, currentMemberId);
        if (res.ok) {
          setPushSubscribed(true);
          showPushNotice('Notifications enabled for FISH.');
          sendTestLocalNotification('ripple');
        } else {
          showPushNotice(res.message || 'Could not enable notifications.');
        }
      }
    } catch (err) {
      showPushNotice(err?.message || 'Could not update notification settings.');
    } finally {
      setPushBusy(false);
    }
  };

  const openPollWithDates = (dates = []) => {
    setPollInitialDates(Array.isArray(dates) ? dates : []);
    setShowPollModal(true);
  };

  const {
    members,
    polls,
    outings,
    busyDays,
    ripples,
    loading,
    syncError,
    isOnline,
    pendingSyncCount,
    isFlushingQueue,
    refresh,
    flushPendingSync,
    dismissError,
    updateMemberProfile,
    toggleVote,
    createPoll,
    finalizePoll,
    updateTrip,
    addPastTrip,
    changeOutingStatus,
    toggleBusy,
    addBusyDays,
    createRipple,
    deleteRipple,
    toggleRippleReaction,
    addRippleNote,
    deleteRippleNote,
    saveRippleToVault,
  } = useGroupData(client, currentMemberId, people);

  const preload = useAppPreload({ dataLoading: loading, isOnline });

  const handleRevealDone = useCallback(() => {
    setShowReveal(false);
    if (preload.notice) {
      showPushNotice(preload.notice);
    }
  }, [preload.notice, showPushNotice]);

  const unvotedPollsCount = polls.filter(
    (poll) => poll.status === 'Voting' && (poll.votes?.[currentMemberId]?.length ?? 0) === 0,
  ).length;
  const {
    updateReady,
    applyUpdate,
    canInstall,
    showIosInstallHint,
    iosInstallMode,
    promptInstall,
    dismissInstall,
  } = usePwaExperience({ badgeCount: unvotedPollsCount });

  const handlePullRefresh = useCallback(async () => {
    await flushPendingSync();
    await refresh({ silent: true });
  }, [flushPendingSync, refresh]);

  const lastNonRippleTabRef = useRef('home');
  const [isSplashStandalone, setIsSplashStandalone] = useState(false);
  const isRipplesStandalone = activeTab === 'ripples';
  const isSplashFeatureStandalone = activeTab === 'splash' && isSplashStandalone;
  const hideChrome = isRipplesStandalone || isSplashFeatureStandalone;

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };
  const navigateToTab = (tabId) => {
    if (tabId !== 'ripples') {
      lastNonRippleTabRef.current = tabId;
    }
    if (tabId !== 'splash') {
      setIsSplashStandalone(false);
    }
    setActiveTab(tabId);
    scrollToTop();
  };

  useEffect(() => {
    if (!didMountTabRef.current) {
      didMountTabRef.current = true;
      return;
    }
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [activeTab, reduceMotion]);

  const currentMember = members.find((person) => person.id === currentMemberId) || members[0];
  const displayName = currentMember.nickname || currentMember.name;
  const hasOpenPoll = polls.some((poll) => poll.status === 'Voting');
  const pendingTaskCount = (hasOpenPoll ? 1 : 0) + (outings.some((o) => o.status === 'Done' && !o.sheetUrl) ? 1 : 0) + 1;
  const hasRecentRipple = ripples.some((r) => {
    const ts = new Date(r.createdAt).getTime();
    return Number.isFinite(ts) && Date.now() - ts < 1000 * 60 * 60 * 24;
  });

  const navTabs = navItems.map((item) => {
    if (item.id === 'home') return { ...item, count: pendingTaskCount };
    if (item.id === 'outings') return { ...item, count: outings.length, notice: hasOpenPoll };
    if (item.id === 'ripples') return { ...item, count: ripples.length, notice: hasRecentRipple, featured: true };
    if (item.id === 'splash') return { ...item, count: 4 };
    if (item.id === 'vault') return { ...item, count: outings.length };
    if (item.id === 'members') return { ...item, count: members.length };
    return item;
  });

  const handleCreatePoll = async (poll) => {
    await createPoll(poll);
    setShowPollModal(false);
    setActiveTab('outings');
  };

  return <div className={`app-shell${theme === 'dark' ? ' theme-dark' : ''}${isRipplesStandalone ? ' is-ripples-standalone' : ''}${isSplashFeatureStandalone ? ' is-splash-standalone' : ''}`}>
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <AnimatePresence>
      {showReveal && (
        <WelcomeReveal
          memberName={displayName}
          theme={theme}
          ready={preload.ready}
          progress={preload.progress}
          statusText={preload.statusText}
          onDone={handleRevealDone}
        />
      )}
    </AnimatePresence>

    {!hideChrome && (
      <header className="studio-header">
      <div className="studio-header-inner">
        <div className="header-left">
          <button type="button" className="brand-lockup" onClick={() => navigateToTab('home')} aria-label="Fish Upon The Sky home">
            <img className="brand-fish" src={theme === 'dark' ? logoDark : logoLight} alt="" />
            <strong>Fish Upon The Sky</strong>
          </button>
        </div>

        <nav className="header-nav" aria-label="Main navigation">
          <LiquidGlassTabBar
            items={navTabs}
            activeId={activeTab}
            onChange={navigateToTab}
            variant="header"
            ariaLabel="Primary pages"
          />
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className={`icon-button push-toggle-btn${pushSubscribed ? ' is-subscribed' : ''}`}
            disabled={pushBusy}
            aria-label={pushSubscribed ? 'Disable push notifications' : 'Enable push notifications'}
            title={pushSubscribed ? 'Notifications on' : 'Enable notifications'}
            onClick={handleTogglePush}
          >
            <Icon name="bell" size={18} />
            {pushSubscribed && <i className="push-dot" aria-hidden="true" />}
          </button>

          <button
            type="button"
            className="icon-button theme-toggle"
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            onClick={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}
          >
            <Icon name={theme === 'light' ? 'moon' : 'sun'} size={18} />
          </button>

          <button
            type="button"
            className="topbar-member"
            onClick={() => setShowAvatarModal(true)}
            title={currentUserEmail ? `Signed in as ${currentMember.name} (${currentUserEmail}) · Click to change avatar` : `Signed in as ${currentMember.name} · Click to change avatar`}
            aria-label={`Change avatar for ${displayName}`}
          >
            <Avatar person={currentMember} small />
            <span>{displayName}</span>
          </button>

          {onSwitchMember && (
            <div className="topbar-dev-switch" title="Chuyển đổi thành viên (Local Dev)">
              <span className="dev-tag">DEV</span>
              <select
                className="topbar-dev-select"
                value={currentMemberId}
                onChange={(e) => onSwitchMember(e.target.value)}
                aria-label="Switch member"
              >
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button type="button" className="button button-primary topbar-new" onClick={() => setShowPollModal(true)}>
            <Icon name="plus" size={17} /> <span>New plan</span>
          </button>

          <SessionExitButton onExit={onSignOut} />
        </div>
      </div>
    </header>
    )}

    {passwordResetNotice && <p className="planner-reset-notice">{passwordResetNotice}</p>}
    <PullToRefresh enabled={!isRipplesStandalone && !isSplashStandalone} onRefresh={handlePullRefresh} />
    {pushToast && (
      <p className="push-toast" role="status">
        {pushToast}
      </p>
    )}
    <PwaBanners
      updateReady={updateReady}
      onApplyUpdate={applyUpdate}
      canInstall={canInstall}
      showIosInstallHint={showIosInstallHint}
      iosInstallMode={iosInstallMode}
      onInstall={promptInstall}
      onDismissInstall={dismissInstall}
    />
    {!showReveal && loading && <p className="planner-reset-notice" role="status">Syncing group data…</p>}
    {(!isOnline || pendingSyncCount > 0 || isFlushingQueue) && (
      <div className="offline-sync-banner" role="status" aria-live="polite">
        <div className="offline-sync-status">
          <span
            className={`offline-sync-dot${!isOnline ? ' is-offline' : isFlushingQueue ? ' is-syncing' : ''}`}
            aria-hidden="true"
          />
          <span>
            {isFlushingQueue
              ? `Syncing ${pendingSyncCount} queued ${pendingSyncCount === 1 ? 'change' : 'changes'}…`
              : !isOnline
                ? pendingSyncCount > 0
                  ? `Offline · ${pendingSyncCount} ${pendingSyncCount === 1 ? 'change' : 'changes'} queued — will sync automatically`
                  : 'Offline · Showing saved group data'
                : `${pendingSyncCount} ${pendingSyncCount === 1 ? 'change' : 'changes'} waiting to sync`}
          </span>
        </div>
        {isOnline && pendingSyncCount > 0 && !isFlushingQueue && (
          <button type="button" className="quiet-button offline-sync-btn" onClick={flushPendingSync}>
            Sync now
          </button>
        )}
      </div>
    )}
    {syncError && (
      <p
        className="planner-reset-notice"
        role="alert"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}
      >
        <span>{syncError}</span>
        <button type="button" className="quiet-button" onClick={dismissError}>Dismiss</button>
      </p>
    )}

    <div className="app-main">
      <main id="main-content" tabIndex={-1} className="page-content">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeTab}
            className="page-view"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduceMotion ? 0 : -8 }}
            transition={{ duration: reduceMotion ? 0.01 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeTab === 'home' && (
              <HomeView
                polls={polls}
                outings={outings}
                members={members}
                ripples={ripples}
                onNewPoll={() => openPollWithDates([])}
                onVote={toggleVote}
                onFinalizePoll={finalizePoll}
                onToggleRippleReaction={toggleRippleReaction}
                onDropRipple={() => setShowRippleModal(true)}
                currentMemberId={currentMemberId}
                currentMemberName={displayName}
                goTo={navigateToTab}
              />
            )}
            {activeTab === 'calendar' && (
              <Suspense fallback={<div className="lazy-fallback" role="status">Opening Calendar…</div>}>
                <CalendarView
                  members={members}
                  onNewPoll={() => openPollWithDates([])}
                  onStartPollWithDates={openPollWithDates}
                  currentMemberId={currentMemberId}
                  currentMemberName={displayName}
                  currentUserEmail={currentUserEmail}
                  googleAccessToken={googleAccessToken}
                  onUpdateGoogleToken={onUpdateGoogleToken}
                  onClearGoogleToken={onClearGoogleToken}
                  busyDays={busyDays}
                  onToggleBusy={toggleBusy}
                  onAddBusyDays={addBusyDays}
                  polls={polls}
                />
              </Suspense>
            )}
            {activeTab === 'outings' && (
              <Suspense fallback={<div className="lazy-fallback" role="status">Opening Outings…</div>}>
                <OutingsView
                  polls={polls}
                  outings={outings}
                  members={members}
                  onNewPoll={() => openPollWithDates([])}
                  currentMemberId={currentMemberId}
                  onVote={toggleVote}
                  onFinalizePoll={finalizePoll}
                  goTo={navigateToTab}
                  onStatusChange={changeOutingStatus}
                />
              </Suspense>
            )}
            {activeTab === 'ripples' && (
              <Suspense fallback={<div className="lazy-fallback" role="status">Opening Ripples…</div>}>
                <RipplesView
                  ripples={ripples}
                  members={members}
                  outings={outings}
                  currentMemberId={currentMemberId}
                  theme={theme}
                  onOpenComposer={() => setShowRippleModal(true)}
                  onCreateRipple={createRipple}
                  onDeleteRipple={deleteRipple}
                  onToggleReaction={toggleRippleReaction}
                  onAddNote={addRippleNote}
                  onDeleteNote={deleteRippleNote}
                  onSaveToVault={saveRippleToVault}
                  onOpenVault={() => navigateToTab('vault')}
                  onExit={() => navigateToTab(lastNonRippleTabRef.current || 'home')}
                />
              </Suspense>
            )}
            {activeTab === 'splash' && (
              <Suspense fallback={<div className="lazy-fallback" role="status">Opening Splash…</div>}>
                <SplashView
                  members={members}
                  currentMember={currentMember}
                  outings={outings}
                  ripples={ripples}
                  theme={theme}
                  onStandaloneChange={setIsSplashStandalone}
                />
              </Suspense>
            )}
            {activeTab === 'vault' && (
              <Suspense fallback={<div className="lazy-fallback" role="status">Opening Trip Vault…</div>}>
                <TripVaultView
                  trips={outings}
                  theme={theme}
                  client={client}
                  currentMemberName={displayName}
                  currentUserEmail={currentUserEmail}
                  googleSheetsToken={googleSheetsToken}
                  onUpdateTrip={updateTrip}
                  onAddPastTrip={addPastTrip}
                  onOpenReplay={() => setShowReplayModal(true)}
                />
              </Suspense>
            )}
            {activeTab === 'members' && (
              <Suspense fallback={<div className="lazy-fallback" role="status">Opening Fishes…</div>}>
                <FishesView
                  members={members}
                  outings={outings}
                  currentMemberId={currentMemberId}
                  onUpdateMember={updateMemberProfile}
                  onNewPoll={() => openPollWithDates([])}
                  onNavigate={navigateToTab}
                  onOpenReplay={() => setShowReplayModal(true)}
                />
              </Suspense>
            )}
          </motion.div>
        </AnimatePresence>
      </main>
      {!hideChrome && (
        <BeamWordmarkFooter
          onNavigate={navigateToTab}
          onNewPoll={() => setShowPollModal(true)}
          onScrollTop={scrollToTop}
        />
      )}
    </div>

    {!hideChrome && (
      <nav className="mobile-nav" aria-label="Mobile navigation">
        <LiquidGlassTabBar
          items={navTabs}
          activeId={activeTab}
          onChange={navigateToTab}
          variant="dock"
          ariaLabel="Mobile navigation"
        />
      </nav>
    )}
    <AnimatePresence>
      {showPollModal && (
        <Suspense fallback={null}>
          <NewPollModal
            initialDates={pollInitialDates}
            onClose={() => {
              setShowPollModal(false);
              setPollInitialDates([]);
            }}
            onCreate={handleCreatePoll}
            reduceMotion={reduceMotion}
          />
        </Suspense>
      )}
    </AnimatePresence>
    <AnimatePresence>
      {showReplayModal && (
        <Suspense fallback={null}>
          <SkyReplayModal
            ripples={ripples}
            outings={outings}
            polls={polls}
            members={members}
            onClose={() => setShowReplayModal(false)}
            onNavigate={navigateToTab}
            reduceMotion={reduceMotion}
          />
        </Suspense>
      )}
    </AnimatePresence>
    <AnimatePresence>
      {showRippleModal && (
        <Suspense fallback={null}>
          <DropRippleModal
            outings={outings}
            onClose={() => setShowRippleModal(false)}
            onSubmit={createRipple}
            reduceMotion={reduceMotion}
          />
        </Suspense>
      )}
    </AnimatePresence>
    <AnimatePresence>
      {showAvatarModal && (
        <AvatarPickerModal
          member={currentMember}
          reduceMotion={reduceMotion}
          onClose={() => setShowAvatarModal(false)}
          onSave={(avatarId) => updateMemberProfile(currentMemberId, { avatarId })}
        />
      )}
    </AnimatePresence>
  </div>;
}

const DEV_LOGIN_ENABLED = import.meta.env.DEV;
const SHEETS_TOKEN_STORAGE_KEY = 'fish-sheets-oauth-token';

function readStoredSheetsToken() {
  try {
    const raw = sessionStorage.getItem(SHEETS_TOKEN_STORAGE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    if (parsed?.accessToken && Number(parsed.expiresAt) > Date.now() + 30_000) {
      return parsed.accessToken;
    }
    sessionStorage.removeItem(SHEETS_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return '';
}

function writeStoredSheetsToken(accessToken) {
  try {
    if (!accessToken) {
      sessionStorage.removeItem(SHEETS_TOKEN_STORAGE_KEY);
    } else {
      sessionStorage.setItem(
        SHEETS_TOKEN_STORAGE_KEY,
        JSON.stringify({ accessToken, expiresAt: Date.now() + 55 * 60 * 1000 }),
      );
    }
  } catch {
    // Ignore storage errors
  }
}

export default function App() {
  const [googleSession, setGoogleSession] = useState(null);
  const [checkingGoogle, setCheckingGoogle] = useState(hasSupabaseConfiguration);
  const [googleAccessToken, setGoogleAccessToken] = useState('');
  const [googleSheetsToken, setGoogleSheetsToken] = useState(readStoredSheetsToken);
  const lastSessionRef = useRef(null);
  const [devMemberId, setDevMemberId] = useState(() => {
    if (!DEV_LOGIN_ENABLED) return null;
    try {
      return localStorage.getItem('fish-dev-member') || null;
    } catch {
      return null;
    }
  });

  const handleDevLogin = (memberId) => {
    if (!DEV_LOGIN_ENABLED) return;
    setDevMemberId(memberId);
    try {
      localStorage.setItem('fish-dev-member', memberId);
    } catch {}
  };

  const handleDevSignOut = () => {
    setDevMemberId(null);
    try {
      localStorage.removeItem('fish-dev-member');
    } catch {}
  };

  useEffect(() => {
    if (!hasSupabaseConfiguration) return undefined;
    const supabase = getGoogleSupabase();
    let active = true;
    const guardTimer = window.setTimeout(() => {
      if (active) setCheckingGoogle(false);
    }, 6000);

    const persistProviderSheetsToken = (session) => {
      if (session?.provider_token) {
        writeStoredSheetsToken(session.provider_token);
        setGoogleSheetsToken(session.provider_token);
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'SIGNED_OUT') {
        lastSessionRef.current = null;
        setGoogleSession(null);
        writeStoredSheetsToken('');
        setGoogleSheetsToken('');
        clearCachedMember();
        setCheckingGoogle(false);
        return;
      }
      if (session) {
        lastSessionRef.current = session;
        setGoogleSession(session);
        persistProviderSheetsToken(session);
        setCheckingGoogle(false);
        if (
          window.location.hash.includes('access_token=') ||
          window.location.search.includes('code=')
        ) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      }
    });

    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!active) return;
      if (data?.session) {
        lastSessionRef.current = data.session;
        setGoogleSession(data.session);
        persistProviderSheetsToken(data.session);
        setCheckingGoogle(false);
        return;
      }
      if (error || navigator.onLine === false) {
        const stored = await readStoredSupabaseSession(supabaseUrl);
        if (!active) return;
        if (stored) {
          lastSessionRef.current = stored;
          setGoogleSession(stored);
          setCheckingGoogle(false);
          return;
        }
      }
      lastSessionRef.current = null;
      setGoogleSession(null);
      setCheckingGoogle(false);
    }).catch(async () => {
      if (!active) return;
      const stored = await readStoredSupabaseSession(supabaseUrl);
      if (!active) return;
      if (stored) {
        lastSessionRef.current = stored;
        setGoogleSession(stored);
      }
      setCheckingGoogle(false);
    });

    const refreshIfNeeded = () => {
      supabase.auth.startAutoRefresh?.();
      const session = lastSessionRef.current;
      if (!session) return;
      const expiresAtMs = (session.expires_at ?? 0) * 1000;
      if (!expiresAtMs || expiresAtMs - Date.now() < 5 * 60 * 1000) {
        supabase.auth.refreshSession().catch(() => {});
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshIfNeeded();
      } else if (document.visibilityState === 'hidden') {
        supabase.auth.stopAutoRefresh?.();
      }
    };

    const handlePageShow = () => refreshIfNeeded();
    const handleOnline = () => refreshIfNeeded();

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('online', handleOnline);

    return () => {
      active = false;
      window.clearTimeout(guardTimer);
      subscription?.unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (!hasSupabaseConfiguration) {
    return (
      <AuthLayout>
        <div className="auth-inner">
          <h1 id="auth-heading">Cần cấu hình Supabase</h1>
          <p className="auth-intro">
            Trang chưa được cấu hình. Thêm <code>VITE_SUPABASE_URL</code> và <code>VITE_SUPABASE_ANON_KEY</code> vào <code>.env</code> hoặc biến môi trường Cloudflare Pages (xem <code>docs/GO-LIVE.md</code>).
          </p>
        </div>
      </AuthLayout>
    );
  }

  async function handleGoogleSignIn() {
    const supabase = getGoogleSupabase();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
        scopes: GOOGLE_SHEETS_SCOPE,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) throw error;
  }

  async function signOutGoogle() {
    if (googleAccessToken) revokeGoogleToken(googleAccessToken);
    setGoogleAccessToken('');
    writeStoredSheetsToken('');
    setGoogleSheetsToken('');
    await clearCachedMember();
    await getGoogleSupabase().auth.signOut();
  }

  function updateGoogleToken({ accessToken }) {
    setGoogleAccessToken(accessToken || '');
  }

  function clearGoogleToken() {
    setGoogleAccessToken('');
  }

  if (DEV_LOGIN_ENABLED && devMemberId) {
    return (
      <PlannerApp
        client={null}
        currentMemberId={devMemberId}
        currentUserEmail={`${devMemberId}@fishuponthesky.local`}
        googleAccessToken={googleAccessToken}
        onUpdateGoogleToken={updateGoogleToken}
        onClearGoogleToken={clearGoogleToken}
        onSignOut={handleDevSignOut}
        onSwitchMember={handleDevLogin}
        passwordResetNotice={null}
      />
    );
  }

  if (checkingGoogle) {
    return (
      <AuthLayout>
        <div className="auth-inner">
          <h1 id="auth-heading">Opening your planner</h1>
          <p className="auth-intro" role="status">Checking your sign-in…</p>
        </div>
      </AuthLayout>
    );
  }

  if (googleSession) {
    const googleClient = getGoogleSupabase();
    const googleEmail = googleSession.user?.email || '';
    return (
      <MemberGate
        client={googleClient}
        currentUserId={googleSession.user?.id || ''}
        currentUserEmail={googleEmail}
        onSignOut={signOutGoogle}
        renderReady={(memberId) => (
          <PlannerApp
            client={googleClient}
            currentMemberId={memberId}
            currentUserEmail={googleEmail}
            googleAccessToken={googleAccessToken}
            googleSheetsToken={googleSheetsToken}
            onUpdateGoogleToken={updateGoogleToken}
            onClearGoogleToken={clearGoogleToken}
            onSignOut={signOutGoogle}
          />
        )}
      />
    );
  }

  if (!clerkPublishableKey) {
    return (
      <AuthEntry
        authConfigured={false}
        googleAvailable={hasSupabaseConfiguration}
        onGoogleSignIn={handleGoogleSignIn}
        onDevLogin={DEV_LOGIN_ENABLED ? handleDevLogin : undefined}
        people={people}
      />
    );
  }

  return (
    <Suspense
      fallback={
        <AuthLayout>
          <div className="auth-inner">
            <h1 id="auth-heading">Opening your planner</h1>
            <p className="auth-intro" role="status">Loading sign-in…</p>
          </div>
        </AuthLayout>
      }
    >
      <ClerkAuthRoot
        publishableKey={clerkPublishableKey}
        googleAvailable={hasSupabaseConfiguration}
        onGoogleSignIn={handleGoogleSignIn}
        onDevLogin={DEV_LOGIN_ENABLED ? handleDevLogin : undefined}
        people={people}
        renderPlanner={(identity) => (
          <MemberGate
            {...identity}
            renderReady={(memberId) => (
              <PlannerApp
                client={identity.client}
                currentMemberId={memberId}
                currentUserEmail={identity.currentUserEmail}
                googleAccessToken={googleAccessToken}
                onUpdateGoogleToken={updateGoogleToken}
                onClearGoogleToken={clearGoogleToken}
                onSignOut={identity.onSignOut}
                passwordResetNotice={identity.passwordResetNotice}
              />
            )}
          />
        )}
      />
    </Suspense>
  );
}
