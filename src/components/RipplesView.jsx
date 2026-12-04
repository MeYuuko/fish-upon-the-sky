import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import '../styles/09-locket-ripples.css';
import BrandIcon from './BrandIcon.jsx';
import FishAvatar from './FishAvatar.jsx';
import GradientWave from './GradientWave.jsx';
import { compressImageFile, getPreferredImageFormat } from '../data/images.js';
import {
  BubbleLayer,
  RippleBurst,
  TideWave,
} from './PondEffects.jsx';
import { haptic, useBubbles } from './pondUtils.js';

const ECHO_EMOJIS = ['✦', '🌊', '🍋', '🔥', '🫶', '📸'];

const BRAND_RIPPLE_ICONS = {
  ripple: 'futs-wave',
  camera: 'futs-image',
  calendar: 'futs-calendar',
  pin: 'futs-compass',
  folder: 'futs-folder',
  check: 'futs-check-badge',
  send: 'futs-paper-plane',
  upload: 'futs-download',
  arrow: 'futs-arrow-launch',
};

function RippleIcon({ name, size = 16 }) {
  if (BRAND_RIPPLE_ICONS[name]) {
    return <BrandIcon name={BRAND_RIPPLE_ICONS[name]} size={size} strokeWidth={1.8} />;
  }
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.85,
    strokeLinecap: 'square',
    strokeLinejoin: 'miter',
    'aria-hidden': 'true',
  };
  const paths = {
    ripple: (
      <>
        <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="9.8" strokeDasharray="3 2.5" />
      </>
    ),
    camera: (
      <>
        <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.6-2h3.8l1.6 2h2A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-9Z" />
        <circle cx="12" cy="13" r="3.4" />
      </>
    ),
    upload: (
      <>
        <path d="M12 16V4M7 9l5-5 5 5" />
        <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
      </>
    ),
    pin: (
      <>
        <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" />
        <circle cx="12" cy="10" r="2.2" />
      </>
    ),
    folder: (
      <path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h4l2 2.5h7A2.5 2.5 0 0 1 21 9v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5V6.5Z" />
    ),
    trash: (
      <>
        <path d="M4 7h16" />
        <path d="M10 11v6M14 11v6" />
        <path d="M6 7l1 13h10l1-13M9 7V4h6v3" />
      </>
    ),
    arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
    check: <path d="m5 12 4 4L19 6" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    plus: <path d="M12 5v14M5 12h14" />,
    flip: (
      <>
        <path d="M3 10a9 9 0 0 1 15.5-5.3L21 7" />
        <path d="M21 3v4h-4" />
        <path d="M21 14a9 9 0 0 1-15.5 5.3L3 17" />
        <path d="M3 21v-4h4" />
      </>
    ),
    back: <path d="M19 12H5M11 6l-6 6 6 6" />,
    notes: (
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H9l-5 4V5.5Z" />
    ),
    more: (
      <>
        <circle cx="6" cy="12" r="1.5" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
        <circle cx="18" cy="12" r="1.5" fill="currentColor" stroke="none" />
      </>
    ),
    chevronUp: <path d="m6 15 6-6 6 6" />,
    chevronDown: <path d="m6 9 6 6 6-6" />,
    users: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
        <circle cx="16.5" cy="9" r="2.2" />
        <path d="M16 14.2a4.5 4.5 0 0 1 4.5 4.8" />
      </>
    ),
  };
  return <svg {...common}>{paths[name]}</svg>;
}

function formatRelativeTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function dateKeyFromIso(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function HudCorners() {
  return (
    <div className="ripples-hud-corners" aria-hidden="true">
      <span>+</span>
      <span>+</span>
      <span>+</span>
      <span>+</span>
    </div>
  );
}

export function DropRippleModal({ outings = [], onClose, onSubmit, reduceMotion = false }) {
  const [previewUrl, setPreviewUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [place, setPlace] = useState('');
  const [tripId, setTripId] = useState('');
  const [showPlace, setShowPlace] = useState(false);
  const [showVault, setShowVault] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [dragging, setDragging] = useState(false);

  const cameraRef = useRef(null);
  const galleryRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    try {
      const dataUrl = await compressImageFile(file, { maxWidth: 1200, quality: 0.82 });
      setPreviewUrl(dataUrl);
    } catch (err) {
      setError(err?.message || 'Could not process this photo.');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!previewUrl || sending) return;
    setSending(true);
    setError('');
    try {
      const created = await onSubmit?.({
        imageUrl: previewUrl,
        caption,
        place,
        tripId,
      });
      if (created) {
        onClose?.();
      } else {
        setError('Could not send ripple. Please try again.');
      }
    } catch (err) {
      setError(err?.message || 'Could not send ripple.');
    } finally {
      setSending(false);
    }
  };

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}
    >
      <motion.form
        className="poll-modal ripple-composer-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drop-ripple-title"
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: reduceMotion ? 0 : 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: reduceMotion ? 0 : 12, scale: 0.98 }}
        transition={{ duration: reduceMotion ? 0.01 : 0.22 }}
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">Sky surface · 07 fishes</span>
            <h2 id="drop-ripple-title">Drop a ripple</h2>
          </div>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
            <RippleIcon name="close" size={18} />
          </button>
        </div>

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(e) => {
            handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        <div
          className={`ripple-dropzone${previewUrl ? ' has-preview' : ''}${dragging ? ' is-dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
        >
          {previewUrl ? (
            <div className="ripple-preview-frame">
              <img src={previewUrl} alt="Ripple preview" />
              <button
                type="button"
                className="quiet-button ripple-retake-btn"
                onClick={() => setPreviewUrl('')}
              >
                Replace photo
              </button>
            </div>
          ) : (
            <div className="ripple-dropzone-empty">
              <span className="ripple-dropzone-mark">
                <RippleIcon name="ripple" size={24} />
              </span>
              <strong>Send a frame across the pond</strong>
              <p>Capture right now or drop an image from your library.</p>
              <div className="ripple-source-actions">
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => cameraRef.current?.click()}
                >
                  <RippleIcon name="camera" size={17} /> Take photo
                </button>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => galleryRef.current?.click()}
                >
                  <RippleIcon name="upload" size={17} /> Choose photo
                </button>
              </div>
            </div>
          )}
        </div>

        <label className="field-label" htmlFor="ripple-caption">
          Caption <span className="field-hint">Optional · 120 chars</span>
        </label>
        <input
          id="ripple-caption"
          className="text-input"
          placeholder="Golden hour by the lake, iced matcha, or a quick wave…"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          maxLength={120}
        />

        <div className="locket-optional-pills">
          <button
            type="button"
            className={`locket-opt-pill${showPlace || place ? ' is-active' : ''}`}
            aria-expanded={showPlace}
            onClick={() => setShowPlace((v) => !v)}
          >
            <RippleIcon name="pin" size={14} />
            <span>{place.trim() ? place.trim() : 'Location'}</span>
          </button>
          {outings.length > 0 && (
            <button
              type="button"
              className={`locket-opt-pill${showVault || tripId ? ' is-active' : ''}`}
              aria-expanded={showVault}
              onClick={() => setShowVault((v) => !v)}
            >
              <RippleIcon name="folder" size={14} />
              <span>
                {tripId
                  ? `Vault: ${outings.find((t) => t.id === tripId)?.title || 'Selected'}`
                  : 'Trip Vault'}
              </span>
            </button>
          )}
        </div>

        {(showPlace || showVault) && (
          <div className="locket-optional-drawer">
            {showPlace && (
              <label className="field-label" htmlFor="ripple-place">
                Where are you?
                <input
                  id="ripple-place"
                  className="text-input"
                  placeholder="Hồ Tây, Phố cổ, Home Studio…"
                  value={place}
                  onChange={(e) => setPlace(e.target.value)}
                  maxLength={60}
                />
              </label>
            )}
            {showVault && outings.length > 0 && (
              <label className="field-label" htmlFor="ripple-trip">
                Also keep in Trip Vault
                <select
                  id="ripple-trip"
                  className="text-input"
                  value={tripId}
                  onChange={(e) => setTripId(e.target.value)}
                >
                  <option value="">Just on Ripples</option>
                  {outings.map((trip) => (
                    <option key={trip.id} value={trip.id}>
                      {trip.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}

        {error && (
          <p className="gcal-error" role="alert">
            {error}
          </p>
        )}

        <div className="modal-actions">
          <p>
            <RippleIcon name="ripple" size={15} /> Visible live to all 7 fishes
          </p>
          <button
            type="submit"
            className="button button-primary"
            disabled={!previewUrl || sending}
          >
            {sending ? 'Sending…' : 'Send ripple'} <RippleIcon name="arrow" size={16} />
          </button>
        </div>
      </motion.form>
    </motion.div>
  );
}

export function LatestRippleWidget({
  latestRipple,
  totalCount = 0,
  members = [],
  currentMemberId,
  onToggleReaction,
  onOpenRipples,
  onDropRipple,
}) {
  const sender = useMemo(() => {
    if (!latestRipple) return null;
    return members.find((m) => m.id === latestRipple.memberId) || null;
  }, [latestRipple, members]);

  return (
    <section className="home-ripple-section" aria-labelledby="home-ripple-heading">
      <div className="studio-section-bar">
        <div>
          <span className="eyebrow">Pond surface · Live</span>
          <h2 id="home-ripple-heading">Latest sky ripple</h2>
        </div>
        <span className="dot-rule" aria-hidden="true">
          <i />
          <span />
          <i />
        </span>
        <button type="button" className="text-button" onClick={onOpenRipples}>
          All ripples ({String(totalCount).padStart(2, '0')}) <RippleIcon name="arrow" size={17} />
        </button>
      </div>

      <article className="home-ripple-card">
        <HudCorners />
        {latestRipple ? (
          <>
            <button
              type="button"
              className="home-ripple-thumb"
              onClick={onOpenRipples}
              aria-label="Open full ripple stream"
            >
              <img
                src={latestRipple.imageUrl}
                alt={latestRipple.caption || 'Latest group ripple'}
                loading="lazy"
                decoding="async"
              />
            </button>
            <div className="home-ripple-body">
              <div className="home-ripple-meta">
                <FishAvatar person={sender} size="sm" />
                <strong>{sender?.nickname || sender?.name || 'Fish'}</strong>
                <span className="home-ripple-dot" aria-hidden="true">·</span>
                <span>{formatRelativeTime(latestRipple.createdAt)}</span>
                {latestRipple.place && (
                  <>
                    <span className="home-ripple-dot" aria-hidden="true">·</span>
                    <span className="home-ripple-place">
                      <RippleIcon name="pin" size={13} /> {latestRipple.place}
                    </span>
                  </>
                )}
              </div>

              <p className="home-ripple-caption">
                {latestRipple.caption || 'Shared a quiet frame from the day.'}
              </p>

              <div className="home-ripple-actions">
                <div className="ripple-echo-row" role="group" aria-label="Quick bubbles">
                  {ECHO_EMOJIS.slice(0, 3).map((emoji) => {
                    const list = latestRipple.reactions?.[emoji] ?? [];
                    const active = list.includes(currentMemberId);
                    return (
                      <button
                        key={emoji}
                        type="button"
                        className={`ripple-echo-chip${active ? ' is-active' : ''}`}
                        aria-pressed={active}
                        onClick={() => onToggleReaction?.(latestRipple.id, emoji)}
                      >
                        <span>{emoji}</span>
                        {list.length > 0 && <strong>{list.length}</strong>}
                      </button>
                    );
                  })}
                </div>
                <button type="button" className="button button-primary" onClick={onDropRipple}>
                  <RippleIcon name="camera" size={16} /> Drop a ripple
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="home-ripple-empty">
            <div>
              <strong>The pond surface is still</strong>
              <p>Be the first fish to drop a live photo for the other six.</p>
            </div>
            <button type="button" className="button button-primary" onClick={onDropRipple}>
              <RippleIcon name="camera" size={16} /> Drop a ripple
            </button>
          </div>
        )}
      </article>
    </section>
  );
}

function LiveRippleCamera({
  outings = [],
  onCreateRipple,
  isActiveSlide = true,
  captureSignal = 0,
  onRippleCreated,
  onScrollToFeed,
  feedCount = 0,
}) {
  const [facingMode, setFacingMode] = useState('environment');
  const [capturedUrl, setCapturedUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [place, setPlace] = useState('');
  const [tripId, setTripId] = useState('');
  const [showPlace, setShowPlace] = useState(false);
  const [showVault, setShowVault] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [sending, setSending] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [shutterPulse, setShutterPulse] = useState(0);
  const [retrySeed, setRetrySeed] = useState(0);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const nativeCamRef = useRef(null);
  const libraryRef = useRef(null);
  const prevSignalRef = useRef(captureSignal);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  };

  useEffect(() => {
    if (!isActiveSlide || capturedUrl) {
      stopStream();
      return undefined;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera unavailable on this browser. Drop or upload a photo below.');
      return undefined;
    }

    let cancelled = false;
    setCameraError('');
    setCameraReady(false);

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 1280 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraReady(true);
      } catch (err) {
        if (cancelled) return;
        const msg =
          err?.name === 'NotAllowedError'
            ? 'Camera permission blocked. Allow access or drop/upload a photo below.'
            : 'No live camera detected. Drop or pick a photo from your device.';
        setCameraError(msg);
      }
    };

    startCamera();

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        stopStream();
      } else if (!cancelled && isActiveSlide && !capturedUrl) {
        setRetrySeed((s) => s + 1);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      stopStream();
    };
  }, [facingMode, capturedUrl, retrySeed, isActiveSlide]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const side = Math.min(vw, vh);
    const sx = Math.floor((vw - side) / 2);
    const sy = Math.floor((vh - side) / 2);
    const target = Math.min(1200, side);

    const canvas = document.createElement('canvas');
    canvas.width = target;
    canvas.height = target;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(target, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, side, side, 0, 0, target, target);
    const { contentType } = getPreferredImageFormat(false);
    setCapturedUrl(canvas.toDataURL(contentType, 0.82));
    setShutterPulse(Date.now());
    haptic(12);
  };

  useEffect(() => {
    if (captureSignal !== prevSignalRef.current) {
      prevSignalRef.current = captureSignal;
      if (isActiveSlide && cameraReady && !capturedUrl) {
        handleCapture();
      }
    }
  });

  const handleFilePick = async (file) => {
    if (!file) return;
    setCameraError('');
    try {
      const dataUrl = await compressImageFile(file, { maxWidth: 1200, quality: 0.82 });
      setCapturedUrl(dataUrl);
    } catch (err) {
      setCameraError(err?.message || 'Could not load that image.');
    }
  };

  const handleRetake = () => {
    setCapturedUrl('');
    setShowPlace(false);
    setShowVault(false);
  };

  const handleSend = async (event) => {
    event.preventDefault();
    if (!capturedUrl || sending) return;
    setSending(true);
    try {
      const created = await onCreateRipple?.({
        imageUrl: capturedUrl,
        caption,
        place,
        tripId,
      });
      if (created) {
        setDropping(true);
        haptic(16);
        window.setTimeout(() => {
          setCapturedUrl('');
          setCaption('');
          setPlace('');
          setTripId('');
          setShowPlace(false);
          setShowVault(false);
          setDropping(false);
          onRippleCreated?.(created);
        }, 420);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className={`locket-stage locket-camera-stage${capturedUrl ? ' is-reviewing' : ''}`}
      aria-label="Live ripple camera"
    >
      <HudCorners />
      <input
        ref={nativeCamRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(e) => {
          handleFilePick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={libraryRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          handleFilePick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <div
        className={`locket-photo-frame locket-camera-frame${dragging ? ' is-dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFilePick(e.dataTransfer.files?.[0]);
        }}
      >
        <RippleBurst trigger={shutterPulse} tone="citrus" />
        {capturedUrl ? (
          <img
            src={capturedUrl}
            alt="Captured ripple preview"
            className={`locket-media${dropping ? ' is-dropping' : ''}`}
          />
        ) : cameraError ? (
          <div className="locket-camera-fallback">
            <span className="ripple-dropzone-mark">
              <RippleIcon name="ripple" size={24} />
            </span>
            <strong>Drop a frame</strong>
            <p>{cameraError}</p>
            <div className="ripple-source-actions">
              <button
                type="button"
                className="button button-primary"
                onClick={() => libraryRef.current?.click()}
              >
                <RippleIcon name="upload" size={16} /> Choose photo
              </button>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => nativeCamRef.current?.click()}
              >
                <RippleIcon name="camera" size={16} /> Device cam
              </button>
              <button
                type="button"
                className="quiet-button"
                onClick={() => setRetrySeed((s) => s + 1)}
              >
                Retry live cam
              </button>
            </div>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`locket-media${facingMode === 'user' ? ' is-mirrored' : ''}`}
            />
            <span className="ripple-live-pill">
              <i aria-hidden="true" />
              {facingMode === 'environment' ? 'REAR · LIVE' : 'FRONT · LIVE'}
            </span>
          </>
        )}
      </div>

      {!capturedUrl ? (
        <div className="locket-camera-controls">
          <button
            type="button"
            className="ripple-cam-side-btn"
            onClick={() => libraryRef.current?.click()}
            aria-label="Upload photo from library"
            title="Upload photo"
          >
            <RippleIcon name="upload" size={20} />
          </button>

          <button
            type="button"
            className="ripple-shutter-btn pond-shutter"
            onClick={handleCapture}
            disabled={!cameraReady}
            aria-label="Take ripple photo"
          >
            <span />
          </button>

          <button
            type="button"
            className="ripple-cam-side-btn"
            onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
            aria-label="Flip camera"
            title="Flip camera"
          >
            <RippleIcon name="flip" size={20} />
          </button>
        </div>
      ) : (
        <form className="locket-review-form" onSubmit={handleSend}>
          <input
            className="text-input locket-caption-input"
            placeholder="Add a caption…"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={120}
          />

          <div className="locket-optional-pills">
            <button
              type="button"
              className={`locket-opt-pill${showPlace || place ? ' is-active' : ''}`}
              aria-expanded={showPlace}
              onClick={() => setShowPlace((v) => !v)}
            >
              <RippleIcon name="pin" size={14} />
              <span>{place.trim() ? place.trim() : 'Location'}</span>
            </button>
            {outings.length > 0 && (
              <button
                type="button"
                className={`locket-opt-pill${showVault || tripId ? ' is-active' : ''}`}
                aria-expanded={showVault}
                onClick={() => setShowVault((v) => !v)}
              >
                <RippleIcon name="folder" size={14} />
                <span>
                  {tripId
                    ? `Vault: ${outings.find((t) => t.id === tripId)?.title || 'Selected'}`
                    : 'Vault'}
                </span>
              </button>
            )}
          </div>

          {(showPlace || showVault) && (
            <div className="locket-optional-drawer">
              {showPlace && (
                <input
                  className="text-input"
                  placeholder="Where are you?"
                  value={place}
                  onChange={(e) => setPlace(e.target.value)}
                  maxLength={60}
                  aria-label="Where are you?"
                />
              )}
              {showVault && outings.length > 0 && (
                <select
                  className="text-input"
                  value={tripId}
                  onChange={(e) => setTripId(e.target.value)}
                  aria-label="Also keep in Trip Vault"
                >
                  <option value="">Just on Ripples</option>
                  {outings.map((trip) => (
                    <option key={trip.id} value={trip.id}>
                      Vault: {trip.title}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="locket-review-actions">
            <button type="button" className="button button-secondary" onClick={handleRetake}>
              Retake
            </button>
            <button type="submit" className="button button-primary" disabled={sending}>
              {sending ? 'Sending…' : 'Send ripple'} <RippleIcon name="send" size={16} />
            </button>
          </div>
        </form>
      )}

      {feedCount > 0 ? (
        <button
          type="button"
          className="locket-scroll-cue"
          onClick={onScrollToFeed}
          aria-label={`Scroll down to ${feedCount} ripples`}
        >
          <span>Scroll for {String(feedCount).padStart(2, '0')} ripples</span>
          <RippleIcon name="chevronDown" size={16} />
        </button>
      ) : (
        <span className="locket-scroll-cue is-muted">Drop the first ripple to start the pond</span>
      )}
    </div>
  );
}

function PondCalendarModal({
  monthLabel,
  dayCells,
  year,
  month,
  ripplesByDay,
  onPrevMonth,
  onNextMonth,
  onSelectRipple,
  onClose,
  reduceMotion,
}) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}
    >
      <motion.section
        className="poll-modal pond-calendar-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pond-calendar-title"
        initial={{ opacity: 0, y: reduceMotion ? 0 : 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: reduceMotion ? 0 : 12, scale: 0.98 }}
        transition={{ duration: reduceMotion ? 0.01 : 0.22 }}
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">Archive by day</span>
            <h2 id="pond-calendar-title">Tide Calendar</h2>
          </div>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
            <RippleIcon name="close" size={18} />
          </button>
        </div>

        <div className="calendar-toolbar">
          <button
            type="button"
            className="icon-button"
            aria-label="Previous month"
            onClick={onPrevMonth}
          >
            ‹
          </button>
          <h3>{monthLabel}</h3>
          <button
            type="button"
            className="icon-button"
            aria-label="Next month"
            onClick={onNextMonth}
          >
            ›
          </button>
        </div>

        <div className="calendar-grid calendar-weekdays">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>

        <div className="calendar-grid ripples-calendar-days">
          {dayCells.map((day, idx) => {
            if (!day) return <span className="calendar-empty" key={`pad-${idx}`} />;
            const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dayRipples = ripplesByDay[key] ?? [];
            const lead = dayRipples[0];
            return (
              <button
                key={key}
                type="button"
                disabled={!lead}
                className={`ripples-cal-day${lead ? ' has-ripple' : ''}`}
                onClick={() => {
                  if (!lead) return;
                  onSelectRipple?.(lead.id);
                  onClose?.();
                }}
                aria-label={
                  lead
                    ? `${monthLabel} ${day}: ${dayRipples.length} ripple(s)`
                    : `${monthLabel} ${day}: no ripples`
                }
              >
                {lead && (
                  <img
                    src={lead.imageUrl}
                    alt=""
                    className="ripples-cal-thumb"
                    loading="lazy"
                  />
                )}
                <span className="ripples-cal-num">{day}</span>
                {dayRipples.length > 1 && (
                  <strong className="ripples-cal-badge">{dayRipples.length}</strong>
                )}
              </button>
            );
          })}
        </div>
      </motion.section>
    </motion.div>
  );
}

const DARK_WAVE_COLORS = ['#091433', '#004499', '#0192C6', '#112358'];
const LIGHT_WAVE_COLORS = ['#F4F5FA', '#D4EAFF', '#0192C6', '#E5F2FF'];

export default function RipplesView({
  ripples = [],
  members = [],
  outings = [],
  currentMemberId,
  theme = 'dark',
  onCreateRipple,
  onDeleteRipple,
  onToggleReaction,
  onAddNote,
  onDeleteNote,
  onSaveToVault,
  onOpenVault,
  onExit,
}) {
  const reduceMotion = useReducedMotion();
  const [showCalendar, setShowCalendar] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [memberFilter, setMemberFilter] = useState('all');
  const [activeSlide, setActiveSlide] = useState(0);
  const [notesRippleId, setNotesRippleId] = useState('');
  const [optionsRippleId, setOptionsRippleId] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [vaultTripId, setVaultTripId] = useState(() => outings[0]?.id || '');
  const [savedNotice, setSavedNotice] = useState('');
  const [monthOffset, setMonthOffset] = useState(0);
  const [freshId, setFreshId] = useState('');
  const [doubleTapBurst, setDoubleTapBurst] = useState(0);
  const [captureSignal, setCaptureSignal] = useState(0);
  const [tideWave, setTideWave] = useState(null);

  const feedRef = useRef(null);
  const knownIdsRef = useRef(null);

  const { bubbles, spawnBubble } = useBubbles();

  useEffect(() => {
    if (!vaultTripId && outings[0]?.id) {
      setVaultTripId(outings[0].id);
    }
  }, [outings, vaultTripId]);

  const memberMap = useMemo(() => {
    const map = {};
    for (const m of members) map[m.id] = m;
    return map;
  }, [members]);

  useEffect(() => {
    if (knownIdsRef.current === null) {
      knownIdsRef.current = new Set(ripples.map((r) => r.id));
      return;
    }
    const newOnes = ripples.filter((r) => !knownIdsRef.current.has(r.id));
    if (newOnes.length === 0) return;

    newOnes.forEach((r) => knownIdsRef.current.add(r.id));
    const newest = newOnes[0];
    setFreshId(newest.id);
    haptic(14);

    if (newest.memberId !== currentMemberId) {
      const sender = memberMap[newest.memberId];
      setTideWave({
        id: newest.id,
        name: sender?.nickname || sender?.name || 'A fish',
      });
    }

    const timer = window.setTimeout(() => {
      setFreshId((cur) => (cur === newest.id ? '' : cur));
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [ripples, currentMemberId, memberMap]);

  const filteredRipples = useMemo(() => {
    if (memberFilter === 'all') return ripples;
    return ripples.filter((r) => r.memberId === memberFilter);
  }, [ripples, memberFilter]);

  const countsByMember = useMemo(() => {
    const counts = {};
    for (const r of ripples) {
      counts[r.memberId] = (counts[r.memberId] || 0) + 1;
    }
    return counts;
  }, [ripples]);

  const notesRipple = useMemo(
    () => ripples.find((r) => r.id === notesRippleId) || null,
    [ripples, notesRippleId],
  );
  const optionsRipple = useMemo(
    () => ripples.find((r) => r.id === optionsRippleId) || null,
    [ripples, optionsRippleId],
  );

  const scrollToSlide = useCallback((index) => {
    const container = feedRef.current;
    if (!container) return;
    const clamped = Math.max(0, Math.min(filteredRipples.length, index));
    const target = container.querySelector(`[data-slide-index="${clamped}"]`);
    target?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  }, [filteredRipples.length, reduceMotion]);

  const focusRipple = (rippleId) => {
    const idx = filteredRipples.findIndex((r) => r.id === rippleId);
    if (idx >= 0) {
      scrollToSlide(idx + 1);
    }
  };

  // Track active slide via IntersectionObserver
  useEffect(() => {
    const container = feedRef.current;
    if (!container || typeof IntersectionObserver === 'undefined') return undefined;
    const slides = container.querySelectorAll('[data-slide-index]');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            const idx = Number(entry.target.getAttribute('data-slide-index'));
            if (!Number.isNaN(idx)) setActiveSlide(idx);
          }
        }
      },
      { root: container, threshold: 0.6 },
    );
    slides.forEach((slide) => observer.observe(slide));
    return () => observer.disconnect();
  }, [filteredRipples.length]);

  // Preload upcoming ripple images for smooth Shorts/Reels scrolling
  useEffect(() => {
    if (typeof Image === 'undefined') return;
    const candidates = [filteredRipples[activeSlide], filteredRipples[activeSlide + 1]];
    candidates.forEach((item) => {
      if (item?.imageUrl) {
        const img = new Image();
        img.src = item.imageUrl;
      }
    });
  }, [activeSlide, filteredRipples]);

  // Keyboard navigation for Laptop & PC
  useEffect(() => {
    const onKeyDown = (event) => {
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) {
        if (event.key === 'Escape') {
          event.target.blur?.();
        }
        return;
      }

      if (event.key === 'Escape') {
        if (notesRippleId) {
          setNotesRippleId('');
        } else if (optionsRippleId) {
          setOptionsRippleId('');
        } else if (showFilterMenu) {
          setShowFilterMenu(false);
        } else if (!showCalendar) {
          onExit?.();
        }
        return;
      }

      if (notesRippleId || optionsRippleId || showCalendar || showFilterMenu) return;

      if (event.key === 'ArrowDown' || event.key === 'j' || event.key === 'J') {
        event.preventDefault();
        scrollToSlide(activeSlide + 1);
      } else if (event.key === 'ArrowUp' || event.key === 'k' || event.key === 'K') {
        event.preventDefault();
        scrollToSlide(activeSlide - 1);
      } else if (event.code === 'Space' && activeSlide === 0) {
        event.preventDefault();
        setCaptureSignal((s) => s + 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSlide, filteredRipples.length, notesRippleId, optionsRippleId, showCalendar, showFilterMenu, onExit, scrollToSlide]);

  const handleSendNote = (event) => {
    event.preventDefault();
    if (!notesRipple || !noteInput.trim()) return;
    onAddNote?.(notesRipple.id, noteInput);
    setNoteInput('');
  };

  const handleKeepInVault = async () => {
    if (!optionsRipple || !vaultTripId) return;
    await onSaveToVault?.(optionsRipple, vaultTripId);
    const targetTrip = outings.find((o) => o.id === vaultTripId);
    setSavedNotice(`Kept in "${targetTrip?.title || 'Trip Vault'}"`);
    window.setTimeout(() => setSavedNotice(''), 2500);
  };

  const handleDoubleTapReaction = (ripple, event) => {
    const list = ripple.reactions?.['✦'] ?? [];
    const active = list.includes(currentMemberId);
    setDoubleTapBurst(Date.now());
    haptic(12);
    if (event) {
      spawnBubble('✦', event.clientX || window.innerWidth / 2, event.clientY || window.innerHeight / 2);
    }
    if (!active) {
      onToggleReaction?.(ripple.id, '✦');
    }
  };

  // Pond Calendar calculations
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const year = monthStart.getFullYear();
  const month = monthStart.getMonth();
  const firstWeekday = (monthStart.getDay() + 6) % 7;
  const totalDays = new Date(year, month + 1, 0).getDate();
  const dayCells = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];
  const monthLabel = monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

  const ripplesByDay = useMemo(() => {
    const map = {};
    for (const r of filteredRipples) {
      const key = dateKeyFromIso(r.createdAt);
      if (!key.startsWith(monthPrefix)) continue;
      if (!map[key]) map[key] = [];
      map[key].push(r);
    }
    return map;
  }, [filteredRipples, monthPrefix]);

  const activeFilterMember = memberFilter === 'all' ? null : memberMap[memberFilter];
  const notesSender = notesRipple ? memberMap[notesRipple.memberId] : null;
  const optionsIsOwner = optionsRipple?.memberId === currentMemberId;

  const waveColors = theme === 'dark' ? DARK_WAVE_COLORS : LIGHT_WAVE_COLORS;

  return (
    <section className="locket-shell" aria-label="Ripples standalone feed">
      <GradientWave
        colors={waveColors}
        reduceMotion={reduceMotion}
        darkenTop={theme === 'dark'}
        shadowPower={7}
        deform={{ incline: 0.35, noiseAmp: 260, noiseFlow: 4.5 }}
      />
      <div className="locket-wave-veil" aria-hidden="true" />
      <BubbleLayer bubbles={bubbles} />
      <TideWave wave={tideWave} onDone={() => setTideWave(null)} />

      {/* Floating Locket Top Bar */}
      <header className="locket-topbar">
        <button
          type="button"
          className="locket-top-btn"
          onClick={onExit}
          aria-label="Back to workspace"
        >
          <RippleIcon name="back" size={18} />
          <span>Back</span>
        </button>

        <div className="locket-filter-wrap">
          <button
            type="button"
            className={`locket-top-pill${memberFilter !== 'all' ? ' is-filtered' : ''}`}
            aria-expanded={showFilterMenu}
            onClick={() => setShowFilterMenu((v) => !v)}
          >
            {activeFilterMember ? (
              <>
                <FishAvatar person={activeFilterMember} size="sm" />
                <span>{activeFilterMember.nickname || activeFilterMember.name}</span>
              </>
            ) : (
              <>
                <RippleIcon name="users" size={15} />
                <span>All fishes</span>
              </>
            )}
            <strong>{String(filteredRipples.length).padStart(2, '0')}</strong>
          </button>

          <AnimatePresence>
            {showFilterMenu && (
              <motion.div
                className="locket-filter-popover"
                role="menu"
                aria-label="Filter ripples by member"
                initial={{ opacity: 0, y: reduceMotion ? 0 : -8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: reduceMotion ? 0 : -6, scale: 0.96 }}
                transition={{ duration: reduceMotion ? 0.01 : 0.16 }}
              >
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={memberFilter === 'all'}
                  className={`locket-filter-option${memberFilter === 'all' ? ' is-active' : ''}`}
                  onClick={() => {
                    setMemberFilter('all');
                    setShowFilterMenu(false);
                    scrollToSlide(ripples.length > 0 ? 1 : 0);
                  }}
                >
                  <span>All fishes</span>
                  <strong>{String(ripples.length).padStart(2, '0')}</strong>
                </button>
                {members.map((person) => {
                  const count = countsByMember[person.id] || 0;
                  const active = memberFilter === person.id;
                  return (
                    <button
                      key={person.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      className={`locket-filter-option${active ? ' is-active' : ''}`}
                      onClick={() => {
                        setMemberFilter(person.id);
                        setShowFilterMenu(false);
                        window.setTimeout(() => {
                          scrollToSlide(count > 0 ? 1 : 0);
                        }, 30);
                      }}
                    >
                      <span className="locket-filter-person">
                        <FishAvatar person={person} size="sm" />
                        <span>{person.nickname || person.name}</span>
                      </span>
                      <strong>{String(count).padStart(2, '0')}</strong>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="locket-top-right">
          <span className="locket-telemetry" aria-live="polite">
            {activeSlide === 0
              ? 'LIVE · CAM'
              : `${String(activeSlide).padStart(2, '0')} / ${String(filteredRipples.length).padStart(2, '0')}`}
          </span>
          <button
            type="button"
            className="locket-icon-btn"
            onClick={() => setShowCalendar(true)}
            aria-label="Open Tide Calendar"
            title="Tide Calendar"
          >
            <RippleIcon name="calendar" size={18} />
          </button>
        </div>
      </header>

      {/* Vertical Shorts/Reels Scroll-Snap Feed */}
      <div ref={feedRef} className="locket-feed" role="feed" aria-label="Ripples stream">
        {/* Slide 0: Locket Camera */}
        <div className="locket-slide locket-slide-camera" data-slide-index="0">
          <LiveRippleCamera
            outings={outings}
            onCreateRipple={onCreateRipple}
            isActiveSlide={activeSlide === 0}
            captureSignal={captureSignal}
            feedCount={filteredRipples.length}
            onScrollToFeed={() => scrollToSlide(1)}
            onRippleCreated={() => {
              if (filteredRipples.length > 0) {
                window.setTimeout(() => scrollToSlide(1), 80);
              }
            }}
          />
        </div>

        {/* Slides 1..N: Ripples */}
        {filteredRipples.map((ripple, index) => {
          const sender = memberMap[ripple.memberId];
          const isFresh = ripple.id === freshId;
          const noteCount = ripple.notes?.length || 0;
          return (
            <article
              key={ripple.id}
              className="locket-slide locket-slide-ripple"
              data-slide-index={index + 1}
              aria-label={`Ripple by ${sender?.nickname || sender?.name || 'Fish'}`}
            >
              <div className="locket-stage">
                <HudCorners />
                <div
                  className={`locket-photo-frame${isFresh ? ' is-fresh' : ''}`}
                  onDoubleClick={(event) => handleDoubleTapReaction(ripple, event)}
                >
                  <img
                    src={ripple.imageUrl}
                    alt={ripple.caption || 'Shared sky ripple'}
                    className="locket-media"
                    loading={index < 2 ? 'eager' : 'lazy'}
                    decoding="async"
                  />
                  {isFresh && <RippleBurst trigger={freshId} tone="sea" />}
                  <RippleBurst trigger={doubleTapBurst} tone="citrus" />

                  <div className="locket-card-scrim-top" aria-hidden="true" />
                  <div className="locket-card-scrim-bottom" aria-hidden="true" />

                  <div className="locket-card-top">
                    <div className="locket-sender">
                      <FishAvatar person={sender} size="md" />
                      <div>
                        <strong>{sender?.nickname || sender?.name || 'Fish'}</strong>
                        <span>
                          {formatRelativeTime(ripple.createdAt)}
                          {ripple.place ? ` · ${ripple.place}` : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="locket-card-bottom">
                    {ripple.caption && <p className="locket-caption">{ripple.caption}</p>}

                    <div className="locket-overlay-actions">
                      <div className="locket-echo-bar" role="group" aria-label="Bubble reactions">
                        {ECHO_EMOJIS.map((emoji) => {
                          const list = ripple.reactions?.[emoji] ?? [];
                          const active = list.includes(currentMemberId);
                          const names = list
                            .map((id) => memberMap[id]?.nickname || memberMap[id]?.name || id)
                            .join(', ');
                          return (
                            <button
                              key={emoji}
                              type="button"
                              className={`locket-echo-chip${active ? ' is-active' : ''}`}
                              aria-pressed={active}
                              title={names ? `${emoji} ${names}` : `Send ${emoji}`}
                              onClick={(event) => {
                                if (!active) {
                                  const rect = event.currentTarget.getBoundingClientRect();
                                  spawnBubble(emoji, rect.left + rect.width / 2, rect.top);
                                  haptic(8);
                                }
                                onToggleReaction?.(ripple.id, emoji);
                              }}
                            >
                              <span>{emoji}</span>
                              {list.length > 0 && <strong>{list.length}</strong>}
                            </button>
                          );
                        })}
                      </div>

                      <div className="locket-utility-btns">
                        <button
                          type="button"
                          className={`locket-action-btn${noteCount > 0 ? ' has-count' : ''}`}
                          onClick={() => setNotesRippleId(ripple.id)}
                          aria-label={`Open notes (${noteCount})`}
                        >
                          <RippleIcon name="notes" size={18} />
                          {noteCount > 0 && <span>{String(noteCount).padStart(2, '0')}</span>}
                        </button>
                        <button
                          type="button"
                          className="locket-action-btn"
                          onClick={() => {
                            setSavedNotice('');
                            setOptionsRippleId(ripple.id);
                          }}
                          aria-label="More options"
                        >
                          <RippleIcon name="more" size={18} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Tablet / Laptop / PC Navigation Rail */}
      <aside className="locket-desktop-nav" aria-label="Slide controls">
        {activeSlide > 0 && (
          <button
            type="button"
            className="locket-rail-btn is-camera"
            onClick={() => scrollToSlide(0)}
            aria-label="Jump to camera"
            title="Camera (top)"
          >
            <RippleIcon name="camera" size={18} />
          </button>
        )}
        <button
          type="button"
          className="locket-rail-btn"
          disabled={activeSlide <= 0}
          onClick={() => scrollToSlide(activeSlide - 1)}
          aria-label="Previous slide"
          title="Previous (↑)"
        >
          <RippleIcon name="chevronUp" size={18} />
        </button>
        <button
          type="button"
          className="locket-rail-btn"
          disabled={activeSlide >= filteredRipples.length}
          onClick={() => scrollToSlide(activeSlide + 1)}
          aria-label="Next slide"
          title="Next (↓)"
        >
          <RippleIcon name="chevronDown" size={18} />
        </button>
        <span className="locket-key-hint">↑↓ · Space · Esc</span>
      </aside>

      {/* Slide-up Notes Sheet */}
      <AnimatePresence>
        {notesRipple && (
          <motion.div
            className="locket-sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => event.target === event.currentTarget && setNotesRippleId('')}
          >
            <motion.section
              className="locket-sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby="locket-notes-title"
              initial={{ y: reduceMotion ? 0 : '100%' }}
              animate={{ y: 0 }}
              exit={{ y: reduceMotion ? 0 : '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            >
              <div className="locket-sheet-handle" aria-hidden="true" />
              <div className="locket-sheet-head">
                <div>
                  <span className="eyebrow">Float notes</span>
                  <h2 id="locket-notes-title">
                    {notesSender?.nickname || notesSender?.name || 'Fish'} ·{' '}
                    {String(notesRipple.notes?.length || 0).padStart(2, '0')}
                  </h2>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Close notes"
                  onClick={() => setNotesRippleId('')}
                >
                  <RippleIcon name="close" size={18} />
                </button>
              </div>

              <div className="ripples-notes-list locket-sheet-notes">
                {(notesRipple.notes ?? []).length === 0 ? (
                  <p className="ripples-notes-empty">
                    Leave a quick note for {notesSender?.nickname || notesSender?.name || 'the sender'}.
                  </p>
                ) : (
                  notesRipple.notes.map((note) => {
                    const author = memberMap[note.memberId];
                    const canDelete = note.memberId === currentMemberId;
                    return (
                      <div key={note.id} className="ripples-note-item">
                        <div>
                          <strong>{author?.nickname || author?.name || 'Fish'}</strong>
                          <span>{note.text}</span>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            className="icon-button ripples-note-del"
                            aria-label="Delete note"
                            onClick={() => onDeleteNote?.(notesRipple.id, note.id)}
                          >
                            <RippleIcon name="close" size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <form className="ripples-note-form" onSubmit={handleSendNote}>
                <input
                  className="text-input"
                  placeholder="Write a quick reply…"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  maxLength={140}
                  autoFocus
                />
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={!noteInput.trim()}
                >
                  Send
                </button>
              </form>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide-up Options Sheet (Trip Vault & Delete) */}
      <AnimatePresence>
        {optionsRipple && (
          <motion.div
            className="locket-sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => event.target === event.currentTarget && setOptionsRippleId('')}
          >
            <motion.section
              className="locket-sheet locket-sheet-compact"
              role="dialog"
              aria-modal="true"
              aria-labelledby="locket-options-title"
              initial={{ y: reduceMotion ? 0 : '100%' }}
              animate={{ y: 0 }}
              exit={{ y: reduceMotion ? 0 : '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            >
              <div className="locket-sheet-handle" aria-hidden="true" />
              <div className="locket-sheet-head">
                <div>
                  <span className="eyebrow">Ripple options</span>
                  <h2 id="locket-options-title">Keep or manage</h2>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Close options"
                  onClick={() => setOptionsRippleId('')}
                >
                  <RippleIcon name="close" size={18} />
                </button>
              </div>

              {outings.length > 0 && (
                <div className="ripples-vault-bridge">
                  <span className="ripples-sub-label">Keep in Trip Vault</span>
                  <div className="ripples-vault-controls">
                    <select
                      className="text-input"
                      value={vaultTripId}
                      onChange={(e) => setVaultTripId(e.target.value)}
                      aria-label="Select Trip Vault folder"
                    >
                      {outings.map((trip) => (
                        <option key={trip.id} value={trip.id}>
                          {trip.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={handleKeepInVault}
                    >
                      <RippleIcon name="folder" size={16} /> Keep
                    </button>
                    <button
                      type="button"
                      className="quiet-button"
                      onClick={() => {
                        setOptionsRippleId('');
                        onOpenVault?.();
                      }}
                    >
                      Open Vault →
                    </button>
                  </div>
                  {savedNotice && (
                    <p className="ripples-saved-notice" role="status">
                      <RippleIcon name="check" size={14} /> {savedNotice}
                    </p>
                  )}
                </div>
              )}

              {optionsIsOwner && (
                <div className="locket-sheet-danger">
                  <button
                    type="button"
                    className="button button-secondary locket-delete-btn"
                    onClick={() => {
                      const id = optionsRipple.id;
                      setOptionsRippleId('');
                      onDeleteRipple?.(id);
                    }}
                  >
                    <RippleIcon name="trash" size={16} /> Remove this ripple
                  </button>
                </div>
              )}
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCalendar && (
          <PondCalendarModal
            monthLabel={monthLabel}
            dayCells={dayCells}
            year={year}
            month={month}
            ripplesByDay={ripplesByDay}
            onPrevMonth={() => setMonthOffset((v) => v - 1)}
            onNextMonth={() => setMonthOffset((v) => v + 1)}
            onSelectRipple={focusRipple}
            onClose={() => setShowCalendar(false)}
            reduceMotion={reduceMotion}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
