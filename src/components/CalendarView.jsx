import { useCallback, useEffect, useState } from 'react';
import { googleClientId, hasGoogleOAuth } from '../auth/auth-config.js';
import {
  GOOGLE_CALENDAR_SCOPE,
  buildGoogleCalendarEventUrl,
  createGoogleCalendarEvent,
  downloadGroupIcsFile,
  fetchGoogleCalendarEvents,
  requestGoogleOAuthToken,
  revokeGoogleToken,
} from '../auth/google-auth.js';
import { todayKey } from '../data/groupApi.js';
import { people } from '../data/members.js';
import { Icon } from './AppPrimitives.jsx';

export default function CalendarView({
  members = people,
  onNewPoll,
  onStartPollWithDates,
  currentMemberId,
  currentMemberName,
  currentUserEmail,
  googleAccessToken,
  onUpdateGoogleToken,
  onClearGoogleToken,
  busyDays,
  onToggleBusy,
  onAddBusyDays,
  polls,
}) {
  const today = todayKey();
  const [monthOffset, setMonthOffset] = useState(0);
  const [inspectedDay, setInspectedDay] = useState(today);
  const [gcalEvents, setGcalEvents] = useState([]);
  const [gcalConnecting, setGcalConnecting] = useState(false);
  const [gcalSyncing, setGcalSyncing] = useState(false);
  const [pushingKey, setPushingKey] = useState('');
  const [gcalStatus, setGcalStatus] = useState('');
  const [gcalError, setGcalError] = useState('');
  const [syncedEventIds, setSyncedEventIds] = useState({});
  const [showOauthNote, setShowOauthNote] = useState(false);

  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const year = start.getFullYear();
  const month = start.getMonth();
  const firstWeekday = (start.getDay() + 6) % 7;
  const totalDays = new Date(year, month + 1, 0).getDate();
  const dayCells = [...Array(firstWeekday).fill(null), ...Array.from({ length: totalDays }, (_, i) => i + 1)];
  const todayBusy = busyDays[currentMemberId] ?? [];
  const title = start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const ideaDates = new Set(
    polls
      .filter((p) => p.status === 'Voting')
      .flatMap((p) => (p.options || []).map((o) => o.id)),
  );

  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const eventsByDay = gcalEvents.reduce((acc, ev) => {
    if (!ev.dateKey.startsWith(monthPrefix)) return acc;
    if (!acc[ev.dateKey]) acc[ev.dateKey] = [];
    acc[ev.dateKey].push(ev);
    return acc;
  }, {});

  const getDayAvailability = (key) => {
    const busyList = members.filter((m) => (busyDays[m.id] ?? []).includes(key));
    const freeList = members.filter((m) => !(busyDays[m.id] ?? []).includes(key));
    return { busyList, freeList, freeCount: freeList.length };
  };

  const inspectedAvailability = getDayAvailability(inspectedDay);
  const inspectedDateLabel = (() => {
    const [y, m, d] = inspectedDay.split('-').map(Number);
    if (!y || !m || !d) return inspectedDay;
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  })();

  const goldenDaysInMonth = dayCells
    .filter(Boolean)
    .map((day) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
    .filter((key) => key >= today && getDayAvailability(key).freeCount === members.length)
    .sort((a, b) => {
      const da = new Date(`${a}T12:00:00`).getDay();
      const db = new Date(`${b}T12:00:00`).getDay();
      const aWeekend = da === 0 || da === 5 || da === 6 ? 0 : 1;
      const bWeekend = db === 0 || db === 5 || db === 6 ? 0 : 1;
      return aWeekend - bWeekend || a.localeCompare(b);
    })
    .slice(0, 4);

  const handleRevokedOrError = useCallback((err, fallback) => {
    if (err?.code === 'auth_revoked') {
      setGcalEvents([]);
      onClearGoogleToken?.();
      setGcalStatus('');
      setGcalError(err.message || 'Google Calendar access expired or was revoked. Please reconnect.');
      return;
    }
    setGcalError(err?.message || fallback);
  }, [onClearGoogleToken]);

  const loadMonthFromGoogle = useCallback(async (tokenToUse = googleAccessToken) => {
    if (!tokenToUse) return;
    setGcalSyncing(true);
    setGcalError('');
    try {
      const timeMin = new Date(year, month, 1).toISOString();
      const timeMax = new Date(year, month + 1, 0, 23, 59, 59).toISOString();
      const events = await fetchGoogleCalendarEvents(tokenToUse, timeMin, timeMax);
      setGcalEvents(events);
      setGcalStatus(`Synced ${events.length} Google Calendar ${events.length === 1 ? 'event' : 'events'} for ${title}.`);
    } catch (err) {
      handleRevokedOrError(err, 'Could not sync Google Calendar events.');
    } finally {
      setGcalSyncing(false);
    }
  }, [googleAccessToken, handleRevokedOrError, month, title, year]);

  useEffect(() => {
    if (googleAccessToken) {
      loadMonthFromGoogle(googleAccessToken);
    }
  }, [googleAccessToken, loadMonthFromGoogle]);

  const handleConnectGoogleCalendar = async () => {
    setGcalError('');
    setGcalStatus('');
    if (!hasGoogleOAuth) {
      setShowOauthNote((prev) => !prev);
      return;
    }
    setGcalConnecting(true);
    try {
      const token = await requestGoogleOAuthToken({
        clientId: googleClientId,
        scope: GOOGLE_CALENDAR_SCOPE,
        prompt: 'consent',
        includeGrantedScopes: true,
      });
      if (!token.grantedAllScopes) {
        setGcalError('Google Calendar permission was not granted. Please allow calendar access to enable 2-way sync.');
        return;
      }
      onUpdateGoogleToken?.(token);
      setShowOauthNote(false);
    } catch (err) {
      if (err?.code === 'cancelled') {
        setGcalStatus('Google Calendar connection was cancelled.');
      } else {
        setGcalError(err?.message || 'Could not connect Google Calendar.');
      }
    } finally {
      setGcalConnecting(false);
    }
  };

  const handleDisconnectGoogleCalendar = () => {
    revokeGoogleToken(googleAccessToken);
    setGcalEvents([]);
    setGcalError('');
    setGcalStatus('Disconnected Google Calendar for this session.');
    onClearGoogleToken?.();
  };

  const handleApplyBusyDays = async () => {
    const monthEventKeys = Object.keys(eventsByDay);
    if (monthEventKeys.length === 0) {
      setGcalStatus('No busy events found in your Google Calendar for this month.');
      return;
    }
    await onAddBusyDays?.(monthEventKeys);
    setGcalStatus(`Marked ${monthEventKeys.length} day(s) busy from Google Calendar.`);
  };

  const upcomingOptions = polls.flatMap((poll) =>
    (poll.options || []).slice(0, 2).map((opt) => ({
      key: `${poll.id}-${opt.id}`,
      title: poll.title,
      dateKey: opt.id,
      label: opt.label,
      location: poll.placeOptions?.[0] || 'Fish Upon The Sky outing',
      details: poll.detail || 'Group outing planned on Fish Upon The Sky',
    })),
  ).slice(0, 3);

  const handlePushOuting = async (item) => {
    if (!googleAccessToken) {
      window.open(
        buildGoogleCalendarEventUrl({
          title: item.title,
          dateKey: item.dateKey,
          location: item.location,
          details: item.details,
        }),
        '_blank',
        'noopener,noreferrer',
      );
      return;
    }
    setPushingKey(item.key);
    setGcalError('');
    try {
      await createGoogleCalendarEvent(googleAccessToken, {
        title: item.title,
        dateKey: item.dateKey,
        location: item.location,
        description: item.details,
      });
      setSyncedEventIds((prev) => ({ ...prev, [item.key]: true }));
      setGcalStatus(`Added "${item.title}" to your Google Calendar.`);
      loadMonthFromGoogle(googleAccessToken);
    } catch (err) {
      handleRevokedOrError(err, 'Could not push event to Google Calendar.');
    } finally {
      setPushingKey('');
    }
  };

  return <section className="page-section calendar-page">
    <div className="page-title-row"><div><span className="eyebrow">All seven schedules, one view</span><h1>Group schedule</h1><p>Tap a date to mark yourself busy, or connect Google Calendar to sync automatically.</p></div><button className="button button-primary" onClick={onNewPoll}><Icon name="plus" size={18} /> Open a new vote</button></div>
    <div className="calendar-layout">
      <section className="calendar-card">
        <div className="calendar-toolbar"><button className="icon-button" aria-label="Previous month" onClick={() => setMonthOffset((value) => value - 1)}>‹</button><h2>{title}</h2><button className="icon-button" aria-label="Next month" onClick={() => setMonthOffset((value) => value + 1)}>›</button></div>
        <div className="calendar-grid calendar-weekdays">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <span key={day}>{day}</span>)}</div>
        <div className="calendar-grid calendar-days">{dayCells.map((day, index) => {
          if (!day) return <span className="calendar-empty" key={`empty-${index}`} />;
          const dayKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const isBusy = todayBusy.includes(dayKey);
          const hasIdea = ideaDates.has(dayKey);
          const dayGcal = eventsByDay[dayKey] ?? [];
          const hasGcal = dayGcal.length > 0;
          const { busyList, freeCount } = getDayAvailability(dayKey);
          const isGolden = dayKey >= today && freeCount === members.length;
          const isMostlyFree = dayKey >= today && freeCount === members.length - 1;
          const tooltipLines = [
            `${freeCount}/${members.length} free`,
            busyList.length > 0 ? `Busy: ${busyList.map((m) => m.nickname || m.name).join(', ')}` : 'Everyone free!',
            ...dayGcal.map((e) => `GCal: ${e.startTime}: ${e.title}`),
          ];
          return (
            <button
              key={dayKey}
              className={`calendar-day${isBusy ? ' is-busy' : ''}${isGolden ? ' is-golden' : isMostlyFree ? ' is-mostly-free' : ''}${inspectedDay === dayKey ? ' is-inspected' : ''}${hasIdea ? ' has-idea' : ''}${hasGcal ? ' has-gcal' : ''}`}
              aria-label={`${title} ${day}, ${freeCount} of ${members.length} free${isBusy ? ', marked busy by you' : ''}`}
              title={tooltipLines.join('\n')}
              aria-pressed={isBusy}
              onClick={() => {
                setInspectedDay(dayKey);
                onToggleBusy(dayKey);
              }}
            >
              <span>{day}</span>
              <b className="cal-free-count" aria-hidden="true">{freeCount}/{members.length}</b>
              {hasGcal && <b className="gcal-day-dot" aria-hidden="true" />}
              {hasIdea && <i />}
            </button>
          );
        })}</div>
        <div className="calendar-legend">
          <span><i className="legend-golden" /> 7/7 Golden day</span>
          <span><i className="legend-mostly" /> 6/7 Free</span>
          <span><i className="legend-busy" /> Your busy day</span>
          <span><i className="legend-idea" /> Possible outing date</span>
          <span><i className="legend-gcal" /> Google Calendar</span>
        </div>
      </section>
      <aside className="availability-card">
        <span className="eyebrow">A quick check-in</span>
        <h2>Mark the days you can’t make.</h2>
        <p>Your availability stays linked to <strong>{currentMemberName}</strong>{currentUserEmail ? ` (${currentUserEmail})` : ''}.</p>

        <div className="cal-inspector">
          <div className="cal-inspector-head">
            <strong>{inspectedDateLabel}</strong>
            <span className={`cal-inspector-badge${inspectedAvailability.freeCount === members.length ? ' is-golden' : ''}`}>
              {inspectedAvailability.freeCount}/{members.length} free
            </span>
          </div>
          <div className="cal-inspector-chips">
            {inspectedAvailability.freeList.map((m) => (
              <span key={m.id} className="cal-member-chip is-free">{m.nickname || m.name}</span>
            ))}
            {inspectedAvailability.busyList.map((m) => (
              <span key={m.id} className="cal-member-chip is-busy">{m.nickname || m.name} (busy)</span>
            ))}
          </div>
        </div>

        {goldenDaysInMonth.length > 0 && (
          <div className="cal-golden-panel">
            <div className="cal-golden-head">
              <span className="eyebrow">Golden days · {goldenDaysInMonth.length} found</span>
              <strong>Everyone is free</strong>
            </div>
            <div className="cal-golden-pills">
              {goldenDaysInMonth.map((key) => {
                const [y, m, d] = key.split('-').map(Number);
                const label = new Date(y, m - 1, d).toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                });
                return (
                  <button
                    key={key}
                    type="button"
                    className="cal-golden-chip"
                    onClick={() => setInspectedDay(key)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            {onStartPollWithDates && (
              <button
                type="button"
                className="button button-primary gcal-btn"
                onClick={() => onStartPollWithDates(goldenDaysInMonth)}
              >
                Start poll with Golden Days →
              </button>
            )}
          </div>
        )}

        <div className="gcal-panel">
          <div className="gcal-panel-head">
            <span className={`gcal-status-dot${googleAccessToken ? ' is-connected' : ''}`} aria-hidden="true" />
            <div>
              <strong>Google Calendar Sync</strong>
              <span>{googleAccessToken ? `Connected · ${currentUserEmail || 'Live 2-way API'}` : 'Ready to link & export'}</span>
            </div>
            {googleAccessToken && (
              <button
                type="button"
                className="quiet-button gcal-disconnect-btn"
                onClick={handleDisconnectGoogleCalendar}
              >
                Disconnect
              </button>
            )}
          </div>

          <div className="gcal-actions">
            {googleAccessToken ? (
              <>
                <button type="button" className="button button-primary gcal-btn" disabled={gcalSyncing} onClick={handleApplyBusyDays}>
                  {gcalSyncing ? 'Syncing…' : 'Sync busy days from Google'}
                </button>
                <button type="button" className="button button-secondary gcal-btn" disabled={gcalSyncing} onClick={() => loadMonthFromGoogle()}>
                  Refresh {title.split(' ')[0]} events
                </button>
              </>
            ) : (
              <button type="button" className="button button-secondary gcal-btn" disabled={gcalConnecting} onClick={handleConnectGoogleCalendar}>
                {hasGoogleOAuth ? (gcalConnecting ? 'Connecting…' : 'Connect Google Calendar (2-way)') : 'Enable 2-way OAuth sync'}
              </button>
            )}
            <button
              type="button"
              className="button button-secondary gcal-btn"
              onClick={() => downloadGroupIcsFile({ polls, busyDaysList: todayBusy, memberName: currentMemberName })}
            >
              Export .ics for Google Calendar
            </button>
          </div>

          {showOauthNote && !hasGoogleOAuth && (
            <p className="gcal-note">
              Add <code>VITE_GOOGLE_CLIENT_ID</code> in <code>.env</code> for automatic 2-way Calendar read/write. Quick add &amp; <code>.ics</code> export work right now below.
            </p>
          )}
          {gcalStatus && <p className="gcal-feedback" role="status">{gcalStatus}</p>}
          {gcalError && <p className="gcal-error" role="alert">{gcalError}</p>}

          {upcomingOptions.length > 0 && (
            <div className="gcal-outing-pushes">
              <span className="gcal-sub-label">Add group outings to Google Calendar</span>
              {upcomingOptions.map((item) => {
                const isPushing = pushingKey === item.key;
                return (
                  <div className="gcal-push-row" key={item.key}>
                    <div>
                      <strong>{item.title}</strong>
                      <span>{item.label}</span>
                    </div>
                    <button
                      type="button"
                      className="quiet-button gcal-push-btn"
                      disabled={isPushing}
                      onClick={() => handlePushOuting(item)}
                    >
                      {isPushing ? 'Adding…' : syncedEventIds[item.key] ? 'Synced ✓' : googleAccessToken ? 'Push →' : 'Add →'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="availability-tip"><Icon name="spark" /><span>The best date is the one with room for everyone.</span></div>
      </aside>
    </div>
  </section>;
}
