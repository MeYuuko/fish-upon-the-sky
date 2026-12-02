import { useEffect, useId, useState } from 'react';
import { motion } from 'framer-motion';

export const AVATAR_PRESETS = [
  {
    id: 'citrus-beam',
    label: 'Citrus Beam',
    bg: '#F1FF62',
    shapeColor: '#0192C6',
    faceColor: '#112358',
    shapeTransform: 'translate(9 -5) rotate(219 18 18) scale(1)',
    shapeRx: 6,
    faceTransform: 'translate(4.5 -4) rotate(9 18 18)',
    mouth: 'smile',
    eyeGap: 14,
  },
  {
    id: 'sea-drift',
    label: 'Sea Drift',
    bg: '#0192C6',
    shapeColor: '#112358',
    faceColor: '#F4F5FA',
    shapeTransform: 'translate(5 -1) rotate(55 18 18) scale(1.1)',
    shapeRx: 6,
    faceTransform: 'translate(7 -6) rotate(-5 18 18)',
    mouth: 'smile',
    eyeGap: 6,
  },
  {
    id: 'cream-cloud',
    label: 'Cream Cloud',
    bg: '#D4EAFF',
    shapeColor: '#004499',
    faceColor: '#F1FF62',
    shapeTransform: 'translate(-3 7) rotate(227 18 18) scale(1.2)',
    shapeRx: 36,
    faceTransform: 'translate(-3 3.5) rotate(7 18 18)',
    mouth: 'open',
    eyeGap: 10,
  },
  {
    id: 'amalfi-wink',
    label: 'Amalfi Wink',
    bg: '#004499',
    shapeColor: '#F1FF62',
    faceColor: '#112358',
    shapeTransform: 'translate(8 4) rotate(140 18 18) scale(1.05)',
    shapeRx: 10,
    faceTransform: 'translate(2 -2) rotate(-8 18 18)',
    mouth: 'grin',
    eyeGap: 12,
  },
  {
    id: 'deep-tide',
    label: 'Deep Tide',
    bg: '#112358',
    shapeColor: '#0192C6',
    faceColor: '#F1FF62',
    shapeTransform: 'translate(-6 -4) rotate(38 18 18) scale(1.15)',
    shapeRx: 18,
    faceTransform: 'translate(-2 2) rotate(5 18 18)',
    mouth: 'open',
    eyeGap: 11,
  },
  {
    id: 'sky-ripple',
    label: 'Sky Ripple',
    bg: '#38BDF8',
    shapeColor: '#D4EAFF',
    faceColor: '#112358',
    shapeTransform: 'translate(7 6) rotate(312 18 18) scale(1)',
    shapeRx: 12,
    faceTransform: 'translate(3 -3) rotate(11 18 18)',
    mouth: 'smile',
    eyeGap: 13,
  },
  {
    id: 'seafoam-calm',
    label: 'Seafoam Calm',
    bg: '#7FFFD4',
    shapeColor: '#004499',
    faceColor: '#F4F5FA',
    shapeTransform: 'translate(-5 3) rotate(112 18 18) scale(1.1)',
    shapeRx: 8,
    faceTransform: 'translate(-1 -4) rotate(-6 18 18)',
    mouth: 'smirk',
    eyeGap: 9,
  },
  {
    id: 'lemon-twist',
    label: 'Lemon Twist',
    bg: '#FFE066',
    shapeColor: '#112358',
    faceColor: '#F4F5FA',
    shapeTransform: 'translate(4 -8) rotate(175 18 18) scale(1.15)',
    shapeRx: 24,
    faceTransform: 'translate(2 3) rotate(-10 18 18)',
    mouth: 'open',
    eyeGap: 8,
  },
  {
    id: 'midnight-spark',
    label: 'Midnight Spark',
    bg: '#0D1C47',
    shapeColor: '#F1FF62',
    faceColor: '#112358',
    shapeTransform: 'translate(-7 5) rotate(260 18 18) scale(1.08)',
    shapeRx: 14,
    faceTransform: 'translate(-3 -1) rotate(8 18 18)',
    mouth: 'grin',
    eyeGap: 12,
  },
  {
    id: 'lagoon-mist',
    label: 'Lagoon Mist',
    bg: '#A5F3FC',
    shapeColor: '#0192C6',
    faceColor: '#112358',
    shapeTransform: 'translate(6 2) rotate(24 18 18) scale(1.05)',
    shapeRx: 36,
    faceTransform: 'translate(4 2) rotate(-4 18 18)',
    mouth: 'smile',
    eyeGap: 10,
  },
  {
    id: 'cobalt-wave',
    label: 'Cobalt Wave',
    bg: '#1E3A8A',
    shapeColor: '#38BDF8',
    faceColor: '#F4F5FA',
    shapeTransform: 'translate(-4 -7) rotate(196 18 18) scale(1.12)',
    shapeRx: 7,
    faceTransform: 'translate(-2 4) rotate(6 18 18)',
    mouth: 'smirk',
    eyeGap: 12,
  },
  {
    id: 'paper-sun',
    label: 'Paper Sun',
    bg: '#F4F5FA',
    shapeColor: '#F1FF62',
    faceColor: '#112358',
    shapeTransform: 'translate(5 -3) rotate(72 18 18) scale(1.04)',
    shapeRx: 20,
    faceTransform: 'translate(3 -2) rotate(-7 18 18)',
    mouth: 'grin',
    eyeGap: 13,
  },
];

export const DEFAULT_MEMBER_AVATARS = {
  bao: 'citrus-beam',
  hang: 'sea-drift',
  diem: 'cream-cloud',
  quynh: 'amalfi-wink',
  'quoc-anh': 'deep-tide',
  thu: 'sky-ripple',
  thien: 'seafoam-calm',
};

const PRESET_MAP = Object.fromEntries(AVATAR_PRESETS.map((p) => [p.id, p]));

export function resolveMemberAvatarId(person) {
  if (person?.avatarId && PRESET_MAP[person.avatarId]) {
    return person.avatarId;
  }
  if (person?.id && DEFAULT_MEMBER_AVATARS[person.id]) {
    return DEFAULT_MEMBER_AVATARS[person.id];
  }
  return AVATAR_PRESETS[0].id;
}

export function FishAvatarSvg({ avatarId, size = 36, label = 'Fish avatar' }) {
  const maskId = useId();
  const preset = PRESET_MAP[avatarId] || AVATAR_PRESETS[0];
  const leftEyeX = 18 - preset.eyeGap / 2 - 0.75;
  const rightEyeX = 18 + preset.eyeGap / 2 - 0.75;

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      role="img"
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      aria-label={label}
    >
      <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="36" height="36">
        <rect width="36" height="36" rx="72" fill="#FFFFFF" />
      </mask>
      <g mask={`url(#${maskId})`}>
        <rect width="36" height="36" fill={preset.bg} />
        <rect
          x="0"
          y="0"
          width="36"
          height="36"
          transform={preset.shapeTransform}
          fill={preset.shapeColor}
          rx={preset.shapeRx}
        />
        <g transform={preset.faceTransform}>
          {preset.mouth === 'open' && (
            <path d="M13,20 a1,0.75 0 0,0 10,0" fill={preset.faceColor} />
          )}
          {preset.mouth === 'grin' && (
            <path
              d="M13.5 19.5c2 2 7 2 9 0"
              stroke={preset.faceColor}
              strokeWidth="1.5"
              fill="none"
              strokeLinecap="round"
            />
          )}
          {preset.mouth === 'smirk' && (
            <path
              d="M15 19.8c2.2 0.8 4.2 0.3 5.5 -0.8"
              stroke={preset.faceColor}
              strokeWidth="1.4"
              fill="none"
              strokeLinecap="round"
            />
          )}
          {preset.mouth === 'smile' && (
            <path
              d="M15 19c2 1 4 1 6 0"
              stroke={preset.faceColor}
              strokeWidth="1.4"
              fill="none"
              strokeLinecap="round"
            />
          )}
          <rect
            x={leftEyeX}
            y="14"
            width="1.6"
            height="2.2"
            rx="0.8"
            stroke="none"
            fill={preset.faceColor}
          />
          <rect
            x={rightEyeX}
            y="14"
            width="1.6"
            height="2.2"
            rx="0.8"
            stroke="none"
            fill={preset.faceColor}
          />
        </g>
      </g>
    </svg>
  );
}

export function FishAvatar({ person, avatarId, size = 'md', className = '', title }) {
  const resolvedId = avatarId || resolveMemberAvatarId(person);
  const sizeClass = size === 'sm' ? ' avatar-small' : size === 'lg' ? ' avatar-large' : '';
  const displayName = person?.nickname || person?.name || 'Fish';

  return (
    <span
      className={`avatar fish-avatar${sizeClass}${className ? ` ${className}` : ''}`}
      title={title ?? displayName}
    >
      <FishAvatarSvg avatarId={resolvedId} label={displayName} />
    </span>
  );
}

const pickerVariants = {
  container: {
    initial: { opacity: 0 },
    animate: {
      opacity: 1,
      transition: { staggerChildren: 0.035, delayChildren: 0.08 },
    },
  },
  item: {
    initial: { y: 12, opacity: 0 },
    animate: {
      y: 0,
      opacity: 1,
      transition: { type: 'spring', stiffness: 320, damping: 22 },
    },
  },
};

export function AvatarPicker({
  memberName = 'Me',
  value,
  onChange,
  reduceMotion = false,
  compact = false,
}) {
  const selectedId = PRESET_MAP[value] ? value : AVATAR_PRESETS[0].id;
  const selectedPreset = PRESET_MAP[selectedId] || AVATAR_PRESETS[0];
  const [rotationCount, setRotationCount] = useState(0);

  const handleSelect = (presetId) => {
    if (!reduceMotion && presetId !== selectedId) {
      setRotationCount((prev) => prev + 720);
    }
    onChange?.(presetId);
  };

  return (
    <motion.div
      initial={reduceMotion ? false : 'initial'}
      animate="animate"
      className={`avatar-picker-card${compact ? ' is-compact' : ''}`}
    >
      <div className="avatar-picker-banner" aria-hidden="true" />

      <div className="avatar-picker-body">
        <motion.div
          className="avatar-picker-stage"
          initial={reduceMotion ? false : { y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 220, damping: 20 }}
        >
          <motion.div
            className="avatar-picker-spin"
            animate={{ rotate: reduceMotion ? 0 : rotationCount }}
            transition={{ duration: reduceMotion ? 0.01 : 0.72, ease: [0.4, 0, 0.2, 1] }}
          >
            <FishAvatarSvg avatarId={selectedId} size={132} label={`${memberName} avatar`} />
          </motion.div>
        </motion.div>

        <div className="avatar-picker-title">
          <strong>{memberName}</strong>
          <span>{selectedPreset.label}</span>
        </div>

        <motion.div
          className="avatar-picker-grid"
          variants={pickerVariants.container}
          role="radiogroup"
          aria-label="Choose an avatar"
        >
          {AVATAR_PRESETS.map((preset) => {
            const active = preset.id === selectedId;
            return (
              <motion.button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={`Select ${preset.label}`}
                className={`avatar-picker-option${active ? ' is-active' : ''}`}
                variants={pickerVariants.item}
                whileHover={reduceMotion ? undefined : { y: -2 }}
                whileTap={reduceMotion ? undefined : { scale: 0.94 }}
                onClick={() => handleSelect(preset.id)}
              >
                <FishAvatarSvg avatarId={preset.id} size={44} label={preset.label} />
                {active && (
                  <motion.span
                    className="avatar-picker-ring"
                    layoutId="fishAvatarRing"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  />
                )}
              </motion.button>
            );
          })}
        </motion.div>
      </div>
    </motion.div>
  );
}

export function AvatarPickerModal({ member, onSave, onClose, reduceMotion = false }) {
  const [selectedId, setSelectedId] = useState(() => resolveMemberAvatarId(member));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await onSave?.(selectedId);
      if (!res || res.ok !== false) {
        onClose?.();
      }
    } finally {
      setSaving(false);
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
      <motion.section
        className="poll-modal avatar-picker-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="avatar-picker-modal-title"
        initial={{ opacity: 0, y: reduceMotion ? 0 : 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: reduceMotion ? 0 : 10, scale: 0.98 }}
        transition={{ duration: reduceMotion ? 0.01 : 0.22 }}
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">Fish identity · 12 presets</span>
            <h2 id="avatar-picker-modal-title">Choose your avatar</h2>
          </div>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>

        <AvatarPicker
          memberName={member?.nickname || member?.name || 'Fish'}
          value={selectedId}
          onChange={setSelectedId}
          reduceMotion={reduceMotion}
        />

        <div className="modal-actions">
          <button type="button" className="button button-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="button button-primary" disabled={saving} onClick={handleSave}>
            {saving ? 'Saving…' : 'Save avatar'}
          </button>
        </div>
      </motion.section>
    </motion.div>
  );
}

export default FishAvatar;
