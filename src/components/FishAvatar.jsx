import { useEffect, useId, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AVATAR_PRESETS,
  PRESET_MAP,
  resolveMemberAvatarId,
} from '../data/avatarPresets.js';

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
