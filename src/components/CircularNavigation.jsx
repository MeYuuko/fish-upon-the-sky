import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 6l12 12M18 6L6 18"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="square"
      />
    </svg>
  );
}

/**
 * 21st.dev-inspired CircularNavigation popup adapted to Fish Upon The Sky's
 * frosted studio glass, Citrus/Sea/Amalfi/Deep tokens, and Framer Motion spring physics.
 */
export default function CircularNavigation({
  group,
  items = [],
  isOpen,
  onClose,
  onSelect,
}) {
  const reduceMotion = useReducedMotion();
  const [hoveredItem, setHoveredItem] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setHoveredItem(null);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const activePreview = hoveredItem || group;

  return (
    <AnimatePresence>
      {isOpen && group && (
        <motion.div
          className="splash-dial-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`${group.title} — ${group.subtitle}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          onClick={onClose}
        >
          <motion.div
            className="splash-dial-ring"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.78 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.82 }}
            transition={
              reduceMotion
                ? { duration: 0.01 }
                : { type: 'spring', stiffness: 320, damping: 28, mass: 0.9 }
            }
            onClick={(e) => e.stopPropagation()}
          >
            <span className="splash-dial-crosshair is-tl" aria-hidden="true">+</span>
            <span className="splash-dial-crosshair is-tr" aria-hidden="true">+</span>
            <span className="splash-dial-crosshair is-bl" aria-hidden="true">+</span>
            <span className="splash-dial-crosshair is-br" aria-hidden="true">+</span>
            <div className="splash-dial-inner-ring" aria-hidden="true" />

            <div className="splash-dial-hub">
              <div className="splash-dial-hub-copy">
                <span className="splash-dial-eyebrow">
                  {hoveredItem
                    ? hoveredItem.ready
                      ? 'SẴN SÀNG CHƠI'
                      : 'SẮP RA MẮT'
                    : `MODULE ${group.index}${group.tag ? ` · ${group.tag.toUpperCase()}` : ''}`}
                </span>
                <strong className="splash-dial-title">
                  {hoveredItem ? hoveredItem.name : group.title}
                </strong>
                <p className="splash-dial-desc">
                  {hoveredItem ? hoveredItem.viTitle : group.subtitle}
                </p>
              </div>

              <button
                type="button"
                className="splash-dial-close"
                onClick={onClose}
                aria-label="Đóng vòng chọn"
                title="Đóng (Esc)"
              >
                <CloseIcon />
              </button>
            </div>

            {items.map((item, index) => {
              const angle = (360 / items.length) * index - 90;
              const isActive = hoveredItem?.id === item.id;

              return (
                <div
                  key={item.id}
                  className="splash-dial-item-wrap"
                  style={{
                    transform: `rotate(${angle}deg) translate(var(--dial-radius)) rotate(${-angle}deg)`,
                  }}
                >
                  <motion.button
                    type="button"
                    className={`splash-dial-item${isActive ? ' is-hovered' : ''}${item.ready ? ' is-ready' : ''}`}
                    initial={reduceMotion ? false : { opacity: 0, scale: 0.65 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={
                      reduceMotion
                        ? { duration: 0.01 }
                        : {
                            delay: 0.06 + index * 0.04,
                            type: 'spring',
                            stiffness: 360,
                            damping: 26,
                          }
                    }
                    onMouseEnter={() => setHoveredItem(item)}
                    onMouseLeave={() => setHoveredItem(null)}
                    onFocus={() => setHoveredItem(item)}
                    onBlur={() => setHoveredItem(null)}
                    onClick={() => onSelect?.(item)}
                    aria-label={`${item.name} — ${item.viTitle}`}
                  >
                    <span
                      className={`splash-dial-dot${item.ready ? ' is-ready' : ''}`}
                      aria-hidden="true"
                    />
                    <span className="splash-dial-icon">{item.icon}</span>
                    <span className="splash-dial-label">{item.shortName || item.name}</span>
                  </motion.button>
                </div>
              );
            })}

            {activePreview && (
              <div className="splash-dial-footer-hint" aria-hidden="true">
                <span>{hoveredItem ? hoveredItem.desc : 'Chọn một trò chơi trên vòng tròn · Nhấn Esc để đóng'}</span>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
