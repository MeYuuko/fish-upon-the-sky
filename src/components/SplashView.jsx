import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import '../styles/11-splash.css';
import CircularNavigation from './CircularNavigation.jsx';
import {
  MostLikelyStage,
  TruthOrDareStage,
  UndercoverStage,
} from './SplashPartyGames.jsx';
import {
  BlindRankStage,
  DailyFortuneStage,
  MemoryQuizStage,
} from './SplashLoreGames.jsx';

const HISTORY_STORAGE_KEY = 'futs_splash_history_v1';
const MAX_HISTORY = 8;

function SvgIcon({ children }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {children}
    </svg>
  );
}

const ICONS = {
  wheel: (
    <SvgIcon>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="12" cy="12" r="2.5" fill="currentColor" />
    </SvgIcon>
  ),
  teams: (
    <SvgIcon>
      <circle cx="8" cy="8" r="2.8" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="16" cy="8" r="2.8" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3.5 19a4.5 4.5 0 0 1 9 0M11.5 19a4.5 4.5 0 0 1 9 0" stroke="currentColor" strokeWidth="1.8" />
    </SvgIcon>
  ),
  secretDraw: (
    <SvgIcon>
      <rect x="4" y="4" width="11" height="15" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M9 4V2.5h10v15h-2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M9.5 10.5c0-1.1.9-1.8 1.9-1.8 1 0 1.8.7 1.8 1.6 0 1-.9 1.4-1.6 2v.7" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="11.6" cy="15.2" r="0.8" fill="currentColor" />
    </SvgIcon>
  ),
  finger: (
    <SvgIcon>
      <circle cx="12" cy="12" r="3" fill="currentColor" />
      <circle cx="12" cy="12" r="6.5" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 2" />
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.3" opacity="0.6" />
    </SvgIcon>
  ),
  truthDare: (
    <SvgIcon>
      <path d="M12 3l2.2 6.2L20.5 12l-6.3 2.8L12 21l-2.2-6.2L3.5 12l6.3-2.8L12 3z" stroke="currentColor" strokeWidth="1.8" />
    </SvgIcon>
  ),
  undercover: (
    <SvgIcon>
      <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="2.6" stroke="currentColor" strokeWidth="1.8" />
    </SvgIcon>
  ),
  mostLikely: (
    <SvgIcon>
      <path d="M5 19V10M12 19V5M19 19v-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" />
    </SvgIcon>
  ),
  blindRank: (
    <SvgIcon>
      <path d="M4 6h16M4 12h12M4 18h8" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
    </SvgIcon>
  ),
  memoryQuiz: (
    <SvgIcon>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M7 15.5l3.5-4 3 3 2.5-2.5 2.5 3.5" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="8.5" cy="9" r="1.2" fill="currentColor" />
    </SvgIcon>
  ),
  fortune: (
    <SvgIcon>
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
    </SvgIcon>
  ),
  coinFlip: (
    <SvgIcon>
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 7.5v9M9.5 10h5" stroke="currentColor" strokeWidth="1.7" />
    </SvgIcon>
  ),
  diceRoll: (
    <SvgIcon>
      <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="8.5" cy="8.5" r="1.1" fill="currentColor" />
      <circle cx="15.5" cy="8.5" r="1.1" fill="currentColor" />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" />
      <circle cx="8.5" cy="15.5" r="1.1" fill="currentColor" />
      <circle cx="15.5" cy="15.5" r="1.1" fill="currentColor" />
    </SvgIcon>
  ),
  countdown: (
    <SvgIcon>
      <circle cx="12" cy="13" r="7.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 9v4l2.8 1.8M9.5 3.5h5" stroke="currentColor" strokeWidth="1.8" />
    </SvgIcon>
  ),
};

const SPLASH_GROUPS = [
  {
    id: 'fate',
    index: '01',
    tag: 'Fate',
    title: 'Vòng Xoáy',
    subtitle: 'Chốt kèo & Nhân phẩm',
    summary: 'Quay vòng tên, chia đội chơi hoặc bốc thăm bí mật để chốt kèo trong 5 giây.',
    icon: ICONS.wheel,
    items: [
      {
        id: 'wheel',
        name: 'Wheel of Fishes',
        shortName: 'Wheel',
        viTitle: 'Vòng quay định mệnh',
        desc: 'Quay chọn ngẫu nhiên người trả tiền, quán ăn hoặc tài xế — hỗ trợ chế độ loại dần.',
        icon: ICONS.wheel,
        ready: true,
      },
      {
        id: 'teams',
        name: 'Team Shuffler',
        shortName: 'Teams',
        viTitle: 'Chia đội / Chia cặp',
        desc: 'Xáo trộn thành viên thành 2 đội, 3 đội hoặc các cặp đôi cân bằng.',
        icon: ICONS.teams,
        ready: true,
      },
      {
        id: 'secret-draw',
        name: 'Secret Draw',
        shortName: 'Secret',
        viTitle: 'Bốc thăm bí mật',
        desc: 'Úp bài chuyền tay từng người tự lật rồi khóa lại — chuẩn Secret Santa hoặc rút phạt.',
        icon: ICONS.secretDraw,
        ready: true,
      },
      {
        id: 'finger',
        name: 'Finger Roulette',
        shortName: 'Fingers',
        viTitle: 'Chạm tay sinh tử',
        desc: 'Cả nhóm cùng chạm ngón tay lên màn hình, đếm ngược 3 giây chọn 1 người.',
        icon: ICONS.finger,
        ready: false,
        plannedNote: 'Hỗ trợ multi-touch trực tiếp trên màn hình điện thoại khi ngồi bàn ăn, vòng sáng Citrus thu hẹp sau 3 giây.',
      },
    ],
  },
  {
    id: 'party',
    index: '02',
    tag: 'Party',
    title: 'Sóng Nhóm',
    subtitle: 'Trò chơi tụ tập',
    summary: 'Bộ trò chơi bàn tiệc nhẹ gọn cho nhóm 7 người khi đi cà phê hoặc nghỉ dưỡng.',
    icon: ICONS.truthDare,
    items: [
      {
        id: 'truth-dare',
        name: 'Truth or Dare',
        shortName: 'Truth/Dare',
        viTitle: 'Cá cắn câu',
        desc: 'Quay chọn nạn nhân và bốc thử thách theo cấp độ Chill hoặc Lầy lội.',
        icon: ICONS.truthDare,
        ready: true,
      },
      {
        id: 'undercover',
        name: 'Undercover',
        shortName: 'Gián điệp',
        viTitle: 'Ai là Gián điệp',
        desc: 'Phát từ khóa bí mật cho từng người, mô tả khéo léo để tìm ra kẻ khác biệt.',
        icon: ICONS.undercover,
        ready: true,
      },
      {
        id: 'most-likely',
        name: 'Most Likely To',
        shortName: 'Most Likely',
        viTitle: 'Ai dễ nhất?',
        desc: 'Cả nhóm bình chọn xem ai là người có khả năng làm điều bá đạo nhất.',
        icon: ICONS.mostLikely,
        ready: true,
      },
    ],
  },
  {
    id: 'lore',
    index: '03',
    tag: 'Lore',
    title: 'Hồi Ức',
    subtitle: 'Ký ức & Gắn kết',
    summary: 'Những trò chơi gắn với kỷ niệm chuyến đi trong Vault, Ripples và 7 chú cá.',
    icon: ICONS.memoryQuiz,
    items: [
      {
        id: 'blind-rank',
        name: 'Blind Rank',
        shortName: 'Blind Rank',
        viTitle: 'Xếp hạng mù',
        desc: 'Rút lần lượt 5 món ăn hoặc địa điểm và xếp hạng 1–5 mà không biết trước món sau.',
        icon: ICONS.blindRank,
        ready: true,
      },
      {
        id: 'memory-quiz',
        name: 'Memory Quiz',
        shortName: 'Quiz',
        viTitle: 'Đố vui kỷ niệm',
        desc: 'Kiểm tra trí nhớ cả nhóm từ các chuyến Outings và ảnh trong Trip Vault.',
        icon: ICONS.memoryQuiz,
        ready: true,
      },
      {
        id: 'fortune',
        name: 'Daily Fortune',
        shortName: 'Quẻ cá',
        viTitle: 'Quẻ cá hôm nay',
        desc: 'Rút một quẻ vui đầu ngày kèm chỉ số nhân phẩm và lời khuyên cho từng thành viên.',
        icon: ICONS.fortune,
        ready: true,
      },
    ],
  },
  {
    id: 'spark',
    index: '04',
    tag: 'Quick',
    title: 'Tia Nước',
    subtitle: 'Giải trí nhanh',
    summary: 'Công cụ tung đồng xu, đổ xúc xắc và đếm ngược siêu tốc khi đang chơi board game.',
    icon: ICONS.diceRoll,
    items: [
      {
        id: 'coin-flip',
        name: 'Coin Flip',
        shortName: 'Tung xu',
        viTitle: 'Tung đồng xu',
        desc: 'Mặt Trăng / Mặt Trời để phân định kèo 50–50 chỉ với một lần chạm.',
        icon: ICONS.coinFlip,
        ready: true,
      },
      {
        id: 'dice-roll',
        name: 'Dice Roll',
        shortName: 'Xúc xắc',
        viTitle: 'Đổ xúc xắc',
        desc: 'Tung 1 đến 3 viên xúc xắc thay thế khi thiếu dụng cụ trên bàn.',
        icon: ICONS.diceRoll,
        ready: true,
      },
      {
        id: 'countdown',
        name: 'Countdown',
        shortName: 'Đếm ngược',
        viTitle: 'Đồng hồ đếm ngược',
        desc: 'Bấm giờ 15s / 30s / 60s cho các lượt chơi nối từ hoặc đoán ý đồng đội.',
        icon: ICONS.countdown,
        ready: true,
      },
    ],
  },
];

const WHEEL_PALETTE = [
  { fill: '#0192C6', ink: '#F4F5FA' },
  { fill: '#004499', ink: '#F4F5FA' },
  { fill: '#F1FF62', ink: '#112358' },
  { fill: '#1E3A8A', ink: '#F4F5FA' },
  { fill: '#D4EAFF', ink: '#112358' },
  { fill: '#0A6EBD', ink: '#F4F5FA' },
  { fill: '#162F6E', ink: '#F4F5FA' },
];

function shuffleArray(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function readSplashHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

function writeSplashHistory(entries) {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY)));
  } catch {
    // Ignore storage quota errors
  }
}

function polarToCartesian(cx, cy, radius, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeSlice(cx, cy, radius, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

function WheelOfFishesStage({ members, onLog }) {
  const memberNames = useMemo(
    () => members.map((m) => m.nickname || m.name),
    [members],
  );

  const [entries, setEntries] = useState(() => memberNames);
  const [customInput, setCustomInput] = useState('');
  const [eliminationMode, setEliminationMode] = useState(false);
  const [eliminated, setEliminated] = useState([]);
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState(null);
  const spinTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const activeEntries = useMemo(
    () => (eliminationMode ? entries.filter((item) => !eliminated.includes(item)) : entries),
    [entries, eliminationMode, eliminated],
  );

  const toggleMember = (name) => {
    if (isSpinning) return;
    setWinner(null);
    setEntries((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name],
    );
  };

  const handleAddCustom = (e) => {
    e.preventDefault();
    const cleaned = customInput.trim();
    if (!cleaned || isSpinning) return;
    if (!entries.includes(cleaned)) {
      setEntries((prev) => [...prev, cleaned]);
    }
    setCustomInput('');
  };

  const handleRemoveEntry = (target) => {
    if (isSpinning) return;
    setEntries((prev) => prev.filter((item) => item !== target));
    setEliminated((prev) => prev.filter((item) => item !== target));
  };

  const handleSpin = () => {
    if (isSpinning || activeEntries.length < 2) return;

    setIsSpinning(true);
    setWinner(null);

    const extraTurns = 5 + Math.floor(Math.random() * 3);
    const randomOffset = Math.random() * 360;
    const nextRotation = rotation + extraTurns * 360 + randomOffset;
    setRotation(nextRotation);

    spinTimerRef.current = window.setTimeout(() => {
      const sliceAngle = 360 / activeEntries.length;
      const normalized = ((360 - (nextRotation % 360)) + 360) % 360;
      const winnerIdx = Math.floor(normalized / sliceAngle) % activeEntries.length;
      const picked = activeEntries[winnerIdx];

      setIsSpinning(false);
      setWinner(picked);

      if (eliminationMode) {
        const remainingCount = activeEntries.length - 1;
        setEliminated((prev) => [...prev, picked]);
        onLog(
          remainingCount === 1
            ? `Wheel (Loại dần): Loại ${picked} · Còn lại ${activeEntries.find((x) => x !== picked)}`
            : `Wheel (Loại dần): Loại ${picked}`,
        );
      } else {
        onLog(`Wheel of Fishes: ${picked}`);
      }
    }, 4100);
  };

  const sliceAngle = activeEntries.length > 0 ? 360 / activeEntries.length : 360;

  return (
    <div className="splash-wheel-layout">
      <div className="splash-wheel-stage glass-card">
        <div className="splash-wheel-wrap">
          <div className="splash-wheel-pointer" aria-hidden="true" />
          <svg
            className="splash-wheel-svg"
            viewBox="0 0 320 320"
            role="img"
            aria-label="Vòng quay Wheel of Fishes"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: isSpinning
                ? 'transform 4s cubic-bezier(0.12, 0.85, 0.16, 1)'
                : 'none',
            }}
          >
            {activeEntries.length >= 2 ? (
              activeEntries.map((label, idx) => {
                const startAngle = idx * sliceAngle;
                const endAngle = startAngle + sliceAngle;
                const midAngle = startAngle + sliceAngle / 2;
                const palette = WHEEL_PALETTE[idx % WHEEL_PALETTE.length];
                const textPos = polarToCartesian(160, 160, 102, midAngle);
                const truncated = label.length > 13 ? `${label.slice(0, 12)}…` : label;

                return (
                  <g key={`${label}-${idx}`}>
                    <path
                      d={describeSlice(160, 160, 152, startAngle, endAngle)}
                      fill={palette.fill}
                      stroke="rgba(244, 245, 250, 0.25)"
                      strokeWidth="1.2"
                    />
                    <text
                      x={textPos.x}
                      y={textPos.y}
                      fill={palette.ink}
                      fontSize={activeEntries.length > 8 ? '10.5' : '12'}
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${midAngle - 90}, ${textPos.x}, ${textPos.y})`}
                    >
                      {truncated}
                    </text>
                  </g>
                );
              })
            ) : (
              <circle cx="160" cy="160" r="152" fill="rgba(1, 146, 198, 0.25)" stroke="var(--color-border)" />
            )}
            <circle cx="160" cy="160" r="30" fill="#112358" stroke="#F1FF62" strokeWidth="2.5" />
          </svg>

          <button
            type="button"
            className="splash-wheel-center-btn"
            onClick={handleSpin}
            disabled={isSpinning || activeEntries.length < 2}
          >
            {isSpinning ? '...' : 'QUAY'}
          </button>
        </div>

        {winner && (
          <motion.div
            className="splash-winner-banner"
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="splash-winner-eyebrow">
              {eliminationMode ? 'VỪA BỊ LOẠI' : 'KẾT QUẢ VÒNG QUAY'}
            </span>
            <strong>{winner}</strong>
          </motion.div>
        )}

        {activeEntries.length < 2 && (
          <p className="splash-helper-note">
            Cần ít nhất 2 lựa chọn để quay.{' '}
            {eliminated.length > 0 && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setEliminated([]);
                  setWinner(null);
                }}
              >
                Khôi phục danh sách
              </button>
            )}
          </p>
        )}
      </div>

      <div className="splash-wheel-controls glass-card">
        <div className="splash-control-block">
          <span className="splash-control-label">THÀNH VIÊN NHÓM</span>
          <div className="splash-chip-row">
            {memberNames.map((name) => {
              const selected = entries.includes(name);
              return (
                <button
                  key={name}
                  type="button"
                  className={`splash-chip${selected ? ' is-selected' : ''}`}
                  onClick={() => toggleMember(name)}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="splash-control-block">
          <span className="splash-control-label">THÊM MỤC TÙY CHỈNH</span>
          <form className="splash-inline-form" onSubmit={handleAddCustom}>
            <input
              type="text"
              className="splash-input"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="VD: Cà phê muối, Bắn bi..."
              maxLength={32}
            />
            <button type="submit" className="button button-secondary">
              Thêm
            </button>
          </form>
        </div>

        <div className="splash-control-block">
          <div className="splash-toggle-row">
            <label className="splash-switch-label">
              <input
                type="checkbox"
                checked={eliminationMode}
                onChange={(e) => {
                  setEliminationMode(e.target.checked);
                  setEliminated([]);
                  setWinner(null);
                }}
              />
              <span>Chế độ loại dần (Elimination)</span>
            </label>
            {eliminated.length > 0 && (
              <button
                type="button"
                className="quiet-button"
                onClick={() => {
                  setEliminated([]);
                  setWinner(null);
                }}
              >
                Reset ({eliminated.length})
              </button>
            )}
          </div>
        </div>

        <div className="splash-control-block">
          <span className="splash-control-label">
            DANH SÁCH ĐANG QUAY ({activeEntries.length}/{entries.length})
          </span>
          <div className="splash-entry-tags">
            {entries.map((item) => {
              const isOut = eliminationMode && eliminated.includes(item);
              return (
                <span key={item} className={`splash-entry-tag${isOut ? ' is-out' : ''}`}>
                  <span>{item}</span>
                  <button
                    type="button"
                    aria-label={`Xóa ${item}`}
                    onClick={() => handleRemoveEntry(item)}
                  >
                    ×
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function TeamShufflerStage({ members, onLog }) {
  const memberNames = useMemo(
    () => members.map((m) => m.nickname || m.name),
    [members],
  );
  const [participants, setParticipants] = useState(() => memberNames);
  const [guestInput, setGuestInput] = useState('');
  const [mode, setMode] = useState('2-teams');
  const [teams, setTeams] = useState([]);
  const [copied, setCopied] = useState(false);

  const togglePerson = (name) => {
    setParticipants((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name],
    );
  };

  const handleAddGuest = (e) => {
    e.preventDefault();
    const cleaned = guestInput.trim();
    if (!cleaned) return;
    if (!participants.includes(cleaned)) {
      setParticipants((prev) => [...prev, cleaned]);
    }
    setGuestInput('');
  };

  const handleShuffle = () => {
    if (participants.length < 2) return;
    const shuffled = shuffleArray(participants);
    const nextTeams = [];

    if (mode === 'pairs') {
      for (let i = 0; i < shuffled.length; i += 2) {
        const pairIdx = Math.floor(i / 2) + 1;
        nextTeams.push({
          name: `Cặp ${String(pairIdx).padStart(2, '0')}`,
          members: shuffled.slice(i, i + 2),
        });
      }
    } else {
      const count = mode === '3-teams' ? 3 : 2;
      for (let i = 0; i < count; i += 1) {
        nextTeams.push({ name: `Đội ${String(i + 1).padStart(2, '0')}`, members: [] });
      }
      shuffled.forEach((person, idx) => {
        nextTeams[idx % count].members.push(person);
      });
    }

    setTeams(nextTeams);
    setCopied(false);
    const summary = nextTeams.map((t) => `${t.name}: ${t.members.join(', ')}`).join(' | ');
    onLog(`Team Shuffler (${participants.length} người): ${summary}`);
  };

  const handleCopy = async () => {
    if (!teams.length) return;
    const text = teams.map((t) => `${t.name}: ${t.members.join(', ')}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="splash-teams-stage">
      <div className="glass-card splash-teams-controls">
        <div className="splash-control-block">
          <span className="splash-control-label">
            CHỌN NGƯỜI THAM GIA ({participants.length})
          </span>
          <div className="splash-chip-row">
            {memberNames.map((name) => (
              <button
                key={name}
                type="button"
                className={`splash-chip${participants.includes(name) ? ' is-selected' : ''}`}
                onClick={() => togglePerson(name)}
              >
                {name}
              </button>
            ))}
            {participants
              .filter((name) => !memberNames.includes(name))
              .map((guest) => (
                <button
                  key={guest}
                  type="button"
                  className="splash-chip is-selected"
                  onClick={() => togglePerson(guest)}
                >
                  {guest} ×
                </button>
              ))}
          </div>
        </div>

        <div className="splash-teams-toolbar">
          <form className="splash-inline-form" onSubmit={handleAddGuest}>
            <input
              type="text"
              className="splash-input"
              value={guestInput}
              onChange={(e) => setGuestInput(e.target.value)}
              placeholder="Thêm khách mời..."
              maxLength={24}
            />
            <button type="submit" className="button button-secondary">
              Thêm
            </button>
          </form>

          <div className="splash-segmented" role="group" aria-label="Chế độ chia đội">
            {[
              { id: '2-teams', label: '2 Đội' },
              { id: '3-teams', label: '3 Đội' },
              { id: 'pairs', label: 'Chia cặp' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`splash-seg-btn${mode === opt.id ? ' is-active' : ''}`}
                onClick={() => setMode(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="button button-primary"
            onClick={handleShuffle}
            disabled={participants.length < 2}
          >
            Xào đội hình
          </button>
        </div>
      </div>

      {teams.length > 0 && (
        <div className="splash-teams-result-wrap">
          <div className="splash-teams-result-head">
            <span>KẾT QUẢ CHIA ĐỘI</span>
            <button type="button" className="quiet-button" onClick={handleCopy}>
              {copied ? 'Đã sao chép ✓' : 'Sao chép kết quả'}
            </button>
          </div>
          <div className="splash-team-grid">
            {teams.map((team, idx) => (
              <motion.div
                key={`${team.name}-${idx}`}
                className="glass-card splash-team-card"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06, duration: 0.26 }}
              >
                <div className="splash-team-card-head">
                  <strong>{team.name}</strong>
                  <span>{String(team.members.length).padStart(2, '0')} người</span>
                </div>
                <ul className="splash-team-list">
                  {team.members.map((member) => (
                    <li key={member}>{member}</li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SecretDrawStage({ onLog }) {
  const [slotsText, setSlotsText] = useState('');
  const [cards, setCards] = useState([]);
  const [revealedIndex, setRevealedIndex] = useState(null);

  const handleDeal = () => {
    const items = slotsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    if (items.length < 2) return;

    const shuffled = shuffleArray(items).map((value, idx) => ({
      id: idx + 1,
      value,
      locked: false,
    }));
    setCards(shuffled);
    setRevealedIndex(null);
    onLog(`Secret Draw: Đã xào ${shuffled.length} lá bí mật`);
  };

  const handleFlipCard = (idx) => {
    if (cards[idx]?.locked) return;
    if (revealedIndex !== null && revealedIndex !== idx) return;
    setRevealedIndex(idx);
  };

  const handleLockCurrent = () => {
    if (revealedIndex === null) return;
    setCards((prev) =>
      prev.map((card, idx) =>
        idx === revealedIndex ? { ...card, locked: true } : card,
      ),
    );
    setRevealedIndex(null);
  };

  const lockedCount = cards.filter((c) => c.locked).length;

  return (
    <div className="splash-draw-stage">
      <div className="glass-card splash-draw-setup">
        <div className="splash-control-block">
          <span className="splash-control-label">NỘI DUNG CÁC LÁ BÀI (MỖI DÒNG 1 LÁ)</span>
          <textarea
            className="splash-textarea"
            rows={4}
            value={slotsText}
            onChange={(e) => setSlotsText(e.target.value)}
            placeholder="Nhập mỗi dòng 1 kết quả..."
          />
        </div>

        <div className="splash-draw-actions">
          <button type="button" className="button button-primary" onClick={handleDeal}>
            {cards.length > 0 ? 'Trộn lại bộ mới' : 'Trộn & Úp bài'}
          </button>
          {cards.length > 0 && (
            <span className="splash-draw-progress">
              Đã rút {lockedCount}/{cards.length} lá
            </span>
          )}
        </div>
      </div>

      {cards.length > 0 && (
        <div className="splash-draw-grid">
          {cards.map((card, idx) => {
            const isRevealed = revealedIndex === idx;
            return (
              <motion.button
                key={card.id}
                type="button"
                className={`splash-draw-card${isRevealed ? ' is-revealed' : ''}${card.locked ? ' is-locked' : ''}`}
                onClick={() => handleFlipCard(idx)}
                disabled={card.locked || (revealedIndex !== null && !isRevealed)}
                whileTap={card.locked ? undefined : { scale: 0.97 }}
              >
                <span className="splash-draw-num">
                  {String(card.id).padStart(2, '0')}
                </span>
                {card.locked ? (
                  <span className="splash-draw-state">Đã khóa</span>
                ) : isRevealed ? (
                  <strong className="splash-draw-value">{card.value}</strong>
                ) : (
                  <span className="splash-draw-state">Chạm để mở</span>
                )}
              </motion.button>
            );
          })}
        </div>
      )}

      {revealedIndex !== null && (
        <div className="splash-draw-confirm">
          <p>
            Bạn vừa rút được: <strong>{cards[revealedIndex]?.value}</strong>
          </p>
          <button
            type="button"
            className="button button-primary"
            onClick={handleLockCurrent}
          >
            Đã xem · Khóa lá này
          </button>
        </div>
      )}
    </div>
  );
}

const DIE_PIPS = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]],
};

function playCountdownChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.11 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.38);
    });
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

function CoinFlipStage({ onLog }) {
  const reduceMotion = useReducedMotion();
  const [headsLabel, setHeadsLabel] = useState('Mặt Trăng');
  const [tailsLabel, setTailsLabel] = useState('Mặt Trời');
  const [isFlipping, setIsFlipping] = useState(false);
  const [result, setResult] = useState(null);
  const [flipCount, setFlipCount] = useState(0);
  const [tally, setTally] = useState({ heads: 0, tails: 0 });
  const flipTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
    };
  }, []);

  const handleFlip = () => {
    if (isFlipping) return;
    setIsFlipping(true);
    setFlipCount((c) => c + 1);

    const outcome = Math.random() < 0.5 ? 'heads' : 'tails';
    const label = outcome === 'heads'
      ? (headsLabel.trim() || 'Mặt Trăng')
      : (tailsLabel.trim() || 'Mặt Trời');

    const delay = reduceMotion ? 60 : 760;
    flipTimerRef.current = window.setTimeout(() => {
      setIsFlipping(false);
      setResult(outcome);
      setTally((prev) => ({ ...prev, [outcome]: prev[outcome] + 1 }));
      onLog(`Coin Flip: ${label}`);
    }, delay);
  };

  const activeSide = result || 'heads';
  const activeLabel = activeSide === 'heads'
    ? (headsLabel.trim() || 'Mặt Trăng')
    : (tailsLabel.trim() || 'Mặt Trời');

  return (
    <div className="splash-quick-stage">
      <div className="glass-card splash-quick-hero">
        <div className="splash-coin-wrap">
          <motion.button
            type="button"
            className={`splash-coin is-${activeSide}${isFlipping ? ' is-flipping' : ''}`}
            onClick={handleFlip}
            disabled={isFlipping}
            aria-label="Tung đồng xu"
            animate={
              reduceMotion
                ? { scale: isFlipping ? 0.96 : 1 }
                : {
                    rotateY: flipCount * 720,
                    scale: isFlipping ? [1, 1.12, 1] : 1,
                  }
            }
            transition={{ duration: reduceMotion ? 0.05 : 0.76, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="splash-coin-ring" aria-hidden="true" />
            <span className="splash-coin-emblem" aria-hidden="true">
              {activeSide === 'heads' ? (
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" stroke="currentColor" strokeWidth="1.7" />
                </svg>
              )}
            </span>
            <strong className="splash-coin-name">{activeLabel}</strong>
          </motion.button>
        </div>

        <button
          type="button"
          className="button button-primary"
          onClick={handleFlip}
          disabled={isFlipping}
        >
          {isFlipping ? 'Đang tung xu...' : 'Tung xu'}
        </button>

        {result && !isFlipping && (
          <motion.div
            className="splash-winner-banner"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <span className="splash-winner-eyebrow">KẾT QUẢ TUNG XU</span>
            <strong>{activeLabel}</strong>
          </motion.div>
        )}

        <div className="splash-coin-tally">
          <span>
            {headsLabel.trim() || 'Mặt Trăng'}: <strong>{tally.heads}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {tailsLabel.trim() || 'Mặt Trời'}: <strong>{tally.tails}</strong>
          </span>
          {(tally.heads > 0 || tally.tails > 0) && (
            <button
              type="button"
              className="quiet-button"
              onClick={() => {
                setTally({ heads: 0, tails: 0 });
                setResult(null);
              }}
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="glass-card splash-quick-controls">
        <span className="splash-control-label">TÙY CHỈNH HAI MẶT (50–50)</span>
        <div className="splash-coin-inputs">
          <label className="splash-field-group">
            <span>Mặt 1 (Trăng)</span>
            <input
              type="text"
              className="splash-input"
              value={headsLabel}
              onChange={(e) => setHeadsLabel(e.target.value)}
              maxLength={20}
              placeholder="Mặt Trăng"
            />
          </label>
          <label className="splash-field-group">
            <span>Mặt 2 (Trời)</span>
            <input
              type="text"
              className="splash-input"
              value={tailsLabel}
              onChange={(e) => setTailsLabel(e.target.value)}
              maxLength={20}
              placeholder="Mặt Trời"
            />
          </label>
        </div>
      </div>
    </div>
  );
}

function DiceRollStage({ onLog }) {
  const reduceMotion = useReducedMotion();
  const [diceCount, setDiceCount] = useState(2);
  const [values, setValues] = useState([3, 5]);
  const [isRolling, setIsRolling] = useState(false);
  const [rollTick, setRollTick] = useState(0);
  const intervalRef = useRef(null);
  const timeoutRef = useRef(null);

  useEffect(() => {
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const handleChangeCount = (nextCount) => {
    if (isRolling) return;
    setDiceCount(nextCount);
    setValues(Array.from({ length: nextCount }, () => Math.floor(Math.random() * 6) + 1));
  };

  const handleRoll = () => {
    if (isRolling) return;
    setIsRolling(true);
    setRollTick((t) => t + 1);

    const randomFaces = () =>
      Array.from({ length: diceCount }, () => Math.floor(Math.random() * 6) + 1);

    if (reduceMotion) {
      const finalVals = randomFaces();
      setValues(finalVals);
      setIsRolling(false);
      const sum = finalVals.reduce((a, b) => a + b, 0);
      onLog(`Dice Roll (${diceCount} viên): ${finalVals.join(' + ')} = ${sum}`);
      return;
    }

    intervalRef.current = window.setInterval(() => {
      setValues(randomFaces());
    }, 85);

    timeoutRef.current = window.setTimeout(() => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      const finalVals = randomFaces();
      setValues(finalVals);
      setIsRolling(false);
      const sum = finalVals.reduce((a, b) => a + b, 0);
      onLog(`Dice Roll (${diceCount} viên): ${finalVals.join(' + ')} = ${sum}`);
    }, 560);
  };

  const total = values.reduce((acc, val) => acc + val, 0);

  return (
    <div className="splash-quick-stage">
      <div className="glass-card splash-quick-hero">
        <div className="splash-dice-tray">
          {values.map((val, idx) => (
            <motion.div
              key={`${idx}-${rollTick}`}
              className="splash-die"
              initial={reduceMotion ? false : { rotate: -14, scale: 0.9 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 360, damping: 20 }}
            >
              <svg viewBox="0 0 100 100" aria-label={`Xúc xắc ${val} điểm`}>
                {(DIE_PIPS[val] || []).map(([cx, cy], pipIdx) => (
                  <circle key={pipIdx} cx={cx} cy={cy} r="9" fill="currentColor" />
                ))}
              </svg>
            </motion.div>
          ))}
        </div>

        <div className="splash-dice-total">
          <span>TỔNG ĐIỂM</span>
          <strong>{String(total).padStart(2, '0')}</strong>
        </div>

        <div className="splash-dice-actions">
          <div className="splash-segmented" role="group" aria-label="Số viên xúc xắc">
            {[1, 2, 3].map((count) => (
              <button
                key={count}
                type="button"
                className={`splash-seg-btn${diceCount === count ? ' is-active' : ''}`}
                onClick={() => handleChangeCount(count)}
                disabled={isRolling}
              >
                {count} Viên
              </button>
            ))}
          </div>

          <button
            type="button"
            className="button button-primary"
            onClick={handleRoll}
            disabled={isRolling}
          >
            {isRolling ? 'Đang đổ...' : 'Đổ xúc xắc'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ScrubDigit({ value, min = 0, max = 59, disabled, label, onChange }) {
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef({ active: false, startY: 0, startValue: value });

  const clampValue = (next) => Math.max(min, Math.min(max, next));

  const handlePointerDown = (e) => {
    if (disabled) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { active: true, startY: e.clientY, startValue: value };
    setDragging(true);
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active || disabled) return;
    const deltaSteps = Math.round((dragRef.current.startY - e.clientY) / 14);
    const nextVal = clampValue(dragRef.current.startValue + deltaSteps);
    if (nextVal !== value) {
      onChange?.(nextVal);
    }
  };

  const endDrag = (e) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e) => {
    if (disabled) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 1 : -1;
    onChange?.(clampValue(value + step));
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      onChange?.(clampValue(value + 1));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onChange?.(clampValue(value - 1));
    }
  };

  return (
    <span
      role="spinbutton"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-disabled={disabled}
      className={`splash-scrub-digit${dragging ? ' is-dragging' : ''}${disabled ? ' is-locked' : ''}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onWheel={handleWheel}
      onKeyDown={handleKeyDown}
    >
      {String(value).padStart(2, '0')}
    </span>
  );
}

function CountdownStage({ onLog }) {
  const [duration, setDuration] = useState(30);
  const [remaining, setRemaining] = useState(30);
  const [isRunning, setIsRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [customSeconds, setCustomSeconds] = useState('');

  useEffect(() => {
    if (!isRunning) return undefined;

    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setIsRunning(false);
          setFinished(true);
          playCountdownChime();
          try {
            navigator.vibrate?.([120, 60, 120]);
          } catch {
            // Ignore vibrate unsupported
          }
          onLog(`Countdown: Hết giờ (${duration}s)`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [isRunning, duration, onLog]);

  const applyDuration = (secs) => {
    const clamped = Math.max(3, Math.min(3600, secs));
    setIsRunning(false);
    setFinished(false);
    setDuration(clamped);
    setRemaining(clamped);
  };

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    const parsed = Number.parseInt(customSeconds, 10);
    if (!Number.isFinite(parsed) || parsed < 3) return;
    applyDuration(parsed);
    setCustomSeconds('');
  };

  const handleToggleRun = () => {
    if (remaining === 0) {
      setRemaining(duration);
      setFinished(false);
      setIsRunning(true);
      return;
    }
    setFinished(false);
    setIsRunning((prev) => !prev);
  };

  const handleAddTen = () => {
    setFinished(false);
    setDuration((d) => Math.max(d, remaining + 10));
    setRemaining((r) => r + 10);
  };

  const handleScrubTime = (nextMins, nextSecs) => {
    if (isRunning) return;
    const total = Math.max(1, Math.min(3599, nextMins * 60 + nextSecs));
    setFinished(false);
    setDuration(total);
    setRemaining(total);
  };

  const minsNum = Math.floor(remaining / 60);
  const secsNum = remaining % 60;
  const radius = 102;
  const circumference = 2 * Math.PI * radius;
  const progress = duration > 0 ? remaining / duration : 0;
  const dashOffset = circumference * (1 - progress);
  const isUrgent = isRunning && remaining <= 5 && remaining > 0;

  return (
    <div className="splash-quick-stage">
      <div
        className={`glass-card splash-quick-hero${isUrgent ? ' is-urgent' : ''}${finished ? ' is-finished' : ''}`}
      >
        <div className="splash-timer-wrap">
          <svg className="splash-timer-svg" viewBox="0 0 240 240" aria-hidden="true">
            <circle
              className="splash-timer-track"
              cx="120"
              cy="120"
              r={radius}
              strokeWidth="10"
              fill="none"
            />
            <circle
              className="splash-timer-progress"
              cx="120"
              cy="120"
              r={radius}
              strokeWidth="10"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 120 120)"
            />
          </svg>
          <div className="splash-timer-readout">
            <span>{finished ? 'HẾT GIỜ!' : isRunning ? 'ĐANG ĐẾM' : 'SẴN SÀNG'}</span>
            <div className="splash-timer-digits">
              <ScrubDigit
                label="Chỉnh phút"
                value={minsNum}
                disabled={isRunning}
                onChange={(m) => handleScrubTime(m, secsNum)}
              />
              <span className="splash-timer-colon" aria-hidden="true">:</span>
              <ScrubDigit
                label="Chỉnh giây"
                value={secsNum}
                disabled={isRunning}
                onChange={(s) => handleScrubTime(minsNum, s)}
              />
            </div>
            {!isRunning && (
              <small className="splash-timer-hint">Kéo số lên/xuống để chỉnh</small>
            )}
          </div>
        </div>

        <div className="splash-timer-actions">
          <button type="button" className="button button-primary" onClick={handleToggleRun}>
            {remaining === 0 ? 'Chạy lại' : isRunning ? 'Tạm dừng' : 'Bắt đầu'}
          </button>
          <button type="button" className="button button-secondary" onClick={handleAddTen}>
            +10s
          </button>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => applyDuration(duration)}
          >
            Đặt lại
          </button>
        </div>
      </div>

      <div className="glass-card splash-quick-controls">
        <span className="splash-control-label">MỐC THỜI GIAN NHANH</span>
        <div className="splash-chip-row">
          {[15, 30, 60, 90].map((sec) => (
            <button
              key={sec}
              type="button"
              className={`splash-chip${duration === sec ? ' is-selected' : ''}`}
              onClick={() => applyDuration(sec)}
            >
              {sec}s
            </button>
          ))}
        </div>

        <form className="splash-inline-form" onSubmit={handleCustomSubmit}>
          <input
            type="number"
            min="3"
            max="3600"
            className="splash-input"
            value={customSeconds}
            onChange={(e) => setCustomSeconds(e.target.value)}
            placeholder="Nhập số giây tùy chỉnh (VD: 45)"
          />
          <button type="submit" className="button button-secondary">
            Đặt
          </button>
        </form>
      </div>
    </div>
  );
}

function UpcomingFeatureStage({ item, group, onOpenDial, onJumpToReady }) {
  return (
    <div className="glass-card splash-upcoming-card">
      <span className="splash-upcoming-badge">
        SẮP RA MẮT · {group.title.toUpperCase()} ({group.tag.toUpperCase()})
      </span>
      <h3>
        {item.name} <span>— {item.viTitle}</span>
      </h3>
      <p className="splash-upcoming-desc">{item.desc}</p>
      {item.plannedNote && <p className="splash-upcoming-note">{item.plannedNote}</p>}

      <div className="splash-upcoming-actions">
        <button type="button" className="button button-primary" onClick={onOpenDial}>
          Đổi trò trong nhóm
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => onJumpToReady('fate', 'wheel')}
        >
          Chơi Wheel of Fishes
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => onJumpToReady('fate', 'teams')}
        >
          Chơi Team Shuffler
        </button>
      </div>
    </div>
  );
}

export default function SplashView({
  members = [],
  currentMember,
  outings = [],
  ripples = [],
  onStandaloneChange,
}) {
  const reduceMotion = useReducedMotion();
  const [dialGroupId, setDialGroupId] = useState(null);
  const [activeSelection, setActiveSelection] = useState(null);
  const [history, setHistory] = useState(() => readSplashHistory());

  const activeDialGroup = useMemo(
    () => SPLASH_GROUPS.find((g) => g.id === dialGroupId) || null,
    [dialGroupId],
  );

  const activeStage = useMemo(() => {
    if (!activeSelection) return null;
    const group = SPLASH_GROUPS.find((g) => g.id === activeSelection.groupId);
    const item = group?.items.find((i) => i.id === activeSelection.itemId);
    return group && item ? { group, item } : null;
  }, [activeSelection]);

  useEffect(() => {
    onStandaloneChange?.(Boolean(activeStage));
  }, [activeStage, onStandaloneChange]);

  useEffect(() => {
    return () => {
      onStandaloneChange?.(false);
    };
  }, [onStandaloneChange]);

  const appendLog = (text) => {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      by: currentMember?.nickname || currentMember?.name || 'Fish',
      time: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, MAX_HISTORY);
      writeSplashHistory(next);
      return next;
    });
  };

  const handleClearHistory = () => {
    setHistory([]);
    writeSplashHistory([]);
  };

  const handleSelectFromDial = (item) => {
    if (!activeDialGroup) return;
    setActiveSelection({ groupId: activeDialGroup.id, itemId: item.id });
    setDialGroupId(null);
  };

  const handleJumpToReady = (groupId, itemId) => {
    setActiveSelection({ groupId, itemId });
  };

  return (
    <section className="splash-view" aria-label="Splash playground">
      {!activeStage ? (
        <>
          <div className="splash-group-grid">
            {SPLASH_GROUPS.map((group, idx) => (
              <motion.button
                key={group.id}
                type="button"
                className="glass-card splash-group-card"
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: reduceMotion ? 0 : idx * 0.05,
                  duration: reduceMotion ? 0.01 : 0.3,
                  ease: [0.22, 1, 0.36, 1],
                }}
                onClick={() => setDialGroupId(group.id)}
              >
                <span className="splash-card-crosshair is-tr" aria-hidden="true">+</span>
                <span className="splash-card-crosshair is-bl" aria-hidden="true">+</span>

                <div className="splash-group-head">
                  <span className="splash-group-index">
                    {group.index} · {group.tag.toUpperCase()}
                  </span>
                  <span className="splash-group-icon">{group.icon}</span>
                </div>

                <div className="splash-group-body">
                  <h2>{group.title}</h2>
                  <p className="splash-group-sub">{group.subtitle}</p>
                  <p className="splash-group-summary">{group.summary}</p>
                </div>

                <div className="splash-group-pills">
                  {group.items.map((item) => (
                    <span
                      key={item.id}
                      className={`splash-mini-pill${item.ready ? ' is-ready' : ''}`}
                    >
                      <i aria-hidden="true" />
                      {item.shortName}
                    </span>
                  ))}
                </div>

                <div className="splash-group-cta">
                  <span>Mở vòng chọn</span>
                  <span aria-hidden="true">→</span>
                </div>
              </motion.button>
            ))}
          </div>

          <section className="glass-card splash-log" aria-label="Lịch sử chơi gần đây">
            <div className="splash-log-head">
              <div>
                <span className="splash-control-label">LUCKY LOG</span>
                <h3>Kết quả gần đây</h3>
              </div>
              {history.length > 0 && (
                <button type="button" className="quiet-button" onClick={handleClearHistory}>
                  Xóa lịch sử
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <p className="splash-log-empty">
                Chưa có lượt chơi nào — thử quay Wheel of Fishes hoặc chia đội ngay nhé.
              </p>
            ) : (
              <ul className="splash-log-list">
                {history.map((item) => (
                  <li key={item.id}>
                    <span className="splash-log-time">{item.time}</span>
                    <span className="splash-log-text">{item.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : (
        <div className="splash-stage">
          <div className="splash-stage-bar glass-card">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setActiveSelection(null)}
            >
              ← Quay lại Splash
            </button>

            <div className="splash-stage-title">
              <span>
                {activeStage.group.index} · {activeStage.group.title} ({activeStage.group.tag})
              </span>
              <h2>
                {activeStage.item.name} <em>· {activeStage.item.viTitle}</em>
              </h2>
            </div>

            <button
              type="button"
              className="button button-primary"
              onClick={() => setDialGroupId(activeStage.group.id)}
            >
              Đổi trò trong nhóm
            </button>
          </div>

          {activeStage.item.id === 'wheel' && (
            <WheelOfFishesStage members={members} onLog={appendLog} />
          )}
          {activeStage.item.id === 'teams' && (
            <TeamShufflerStage members={members} onLog={appendLog} />
          )}
          {activeStage.item.id === 'secret-draw' && (
            <SecretDrawStage onLog={appendLog} />
          )}
          {activeStage.item.id === 'truth-dare' && (
            <TruthOrDareStage members={members} onLog={appendLog} />
          )}
          {activeStage.item.id === 'undercover' && (
            <UndercoverStage members={members} onLog={appendLog} />
          )}
          {activeStage.item.id === 'most-likely' && (
            <MostLikelyStage members={members} onLog={appendLog} />
          )}
          {activeStage.item.id === 'blind-rank' && (
            <BlindRankStage outings={outings} onLog={appendLog} />
          )}
          {activeStage.item.id === 'memory-quiz' && (
            <MemoryQuizStage
              outings={outings}
              ripples={ripples}
              members={members}
              onLog={appendLog}
            />
          )}
          {activeStage.item.id === 'fortune' && (
            <DailyFortuneStage
              members={members}
              currentMember={currentMember}
              onLog={appendLog}
            />
          )}
          {activeStage.item.id === 'coin-flip' && (
            <CoinFlipStage onLog={appendLog} />
          )}
          {activeStage.item.id === 'dice-roll' && (
            <DiceRollStage onLog={appendLog} />
          )}
          {activeStage.item.id === 'countdown' && (
            <CountdownStage onLog={appendLog} />
          )}
          {!activeStage.item.ready && (
            <UpcomingFeatureStage
              item={activeStage.item}
              group={activeStage.group}
              onOpenDial={() => setDialGroupId(activeStage.group.id)}
              onJumpToReady={handleJumpToReady}
            />
          )}
        </div>
      )}

      <CircularNavigation
        group={activeDialGroup}
        items={activeDialGroup?.items || []}
        isOpen={Boolean(activeDialGroup)}
        onClose={() => setDialGroupId(null)}
        onSelect={handleSelectFromDial}
      />
    </section>
  );
}
