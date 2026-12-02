import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const BLIND_RANK_TOPICS = [
  {
    id: 'food',
    label: 'Đồ ăn tụ tập',
    items: [
      'Lẩu Thái chua cay',
      'Thịt nướng BBQ',
      'Bún bò Huế',
      'Sushi & Sashimi',
      'Gà rán phô mai',
      'Cơm tấm sườn bì',
      'Mì cay 7 cấp độ',
      'Bánh tráng nướng',
      'Ốc & hải sản',
      'Phở bò tái nạm',
    ],
  },
  {
    id: 'hangout',
    label: 'Kèo đi chơi',
    items: [
      'Roadtrip Đà Lạt',
      'Cắm trại qua đêm',
      'Đi biển Vũng Tàu',
      'Karaoke thâu đêm',
      'Board game quán quen',
      'Xem phim rạp suất khuya',
      'Food tour đêm',
      'Cà phê chill cuối tuần',
      'Chơi cầu lông / thể thao',
      'Homestay nấu ăn chung',
    ],
  },
  {
    id: 'drinks',
    label: 'Thức uống',
    items: [
      'Trà sữa trân châu đường đen',
      'Cà phê muối',
      'Trà đào cam sả',
      'Matcha Latte',
      'Sinh tố bơ',
      'Trà chanh giã tay',
      'Nước ép dưa hấu',
      'Sữa tươi trân châu',
      'Americano đá',
      'Trà ổi hồng',
    ],
  },
];

const FALLBACK_QUIZ_BANK = [
  {
    question: 'Tên gọi chính thức của nhóm 7 thành viên trên ứng dụng này là gì?',
    options: ['Fish Upon The Sky', 'Ocean Seven', 'Skyward Pond', 'Blue Reef Club'],
    correctIndex: 0,
    note: 'Đàn cá giữa bầu trời — Fish Upon The Sky.',
  },
  {
    question: 'Khu vực nào trong app dùng để lưu trữ ảnh và kỷ niệm sau mỗi chuyến đi?',
    options: ['Trip Vault', 'My tasks', 'Calendar', 'Splash'],
    correctIndex: 0,
    note: 'Trip Vault giữ toàn bộ album và ghi chú chuyến đi.',
  },
  {
    question: 'Tính năng nào giúp cả nhóm thả nhanh khoảnh khắc và cảm xúc trong ngày?',
    options: ['Ripples', 'Outings', 'Vault', 'Fishes'],
    correctIndex: 0,
    note: 'Mỗi gợn sóng nhỏ đều được lưu tại Ripples.',
  },
  {
    question: 'Nhóm Fish Upon The Sky có tổng cộng bao nhiêu thành viên?',
    options: ['7 thành viên', '5 thành viên', '6 thành viên', '8 thành viên'],
    correctIndex: 0,
    note: 'Bảo, Hằng, Diễm, Quỳnh, Quốc Anh, Thư và Thiên.',
  },
  {
    question: 'Màu điểm nhấn năng lượng cao đặc trưng của giao diện Dark Mode là màu gì?',
    options: ['Citrus (#F1FF62)', 'Đỏ san hô', 'Tím lavender', 'Cam đất'],
    correctIndex: 0,
    note: 'Vàng chanh Citrus (#F1FF62) trên nền xanh thẫm Deep.',
  },
  {
    question: 'Trong Tab Splash, module nào chứa Vòng quay định mệnh và Bốc thăm bí mật?',
    options: ['01 · Vòng Xoáy', '02 · Sóng Nhóm', '03 · Hồi Ức', '04 · Tia Nước'],
    correctIndex: 0,
    note: 'Module 01 · Vòng Xoáy (Fate) chuyên chốt kèo nhanh.',
  },
];

const FORTUNE_BANK = [
  {
    tier: 'ĐẠI CÁT',
    score: 96,
    advice: 'Hôm nay nhân phẩm chạm nóc — nếu có ai rủ quay Wheel of Fishes trả tiền, mạnh dạn nhận kèo!',
    food: 'Trà sữa full topping',
    color: 'Citrus (#F1FF62)',
  },
  {
    tier: 'ĐẠI CÁT',
    score: 92,
    advice: 'Năng lượng tích cực lan tỏa cả đàn cá. Thích hợp để đề xuất một chuyến Outings mới.',
    food: 'Lẩu Thái chua cay',
    color: 'Sea Blue (#0192C6)',
  },
  {
    tier: 'TRUNG CÁT',
    score: 85,
    advice: 'Mọi việc trôi chảy nhẹ nhàng như nước. Nên nhắn tin hỏi thăm một người bạn lâu chưa gặp.',
    food: 'Cà phê muối',
    color: 'Cream (#D4EAFF)',
  },
  {
    tier: 'TRUNG CÁT',
    score: 81,
    advice: 'Cẩn thận chiếc ví vào buổi tối kẻo bị đồng đội rủ đi ăn đêm bất ngờ.',
    food: 'Bún bò Huế',
    color: 'Amalfi (#004499)',
  },
  {
    tier: 'ĐẠI CÁT',
    score: 94,
    advice: 'Ý tưởng hôm nay cực bén, làm việc hay lên kế hoạch cho nhóm đều chốt gọn trong một nốt nhạc.',
    food: 'Sushi & Matcha',
    color: 'Citrus (#F1FF62)',
  },
  {
    tier: 'TIỂU CÁT',
    score: 72,
    advice: 'Ngày bình yên để sạc pin. Tránh ngồi quá gần người hay rủ chơi Truth or Dare.',
    food: 'Bánh mì & trà đào',
    color: 'White Solid (#F4F5FA)',
  },
  {
    tier: 'TRUNG CÁT',
    score: 88,
    advice: 'Có tin vui nhỏ từ nhóm hoặc một bức ảnh dìm hàng cũ bất ngờ được đào lại.',
    food: 'Gà rán giòn cay',
    color: 'Sea Blue (#0192C6)',
  },
  {
    tier: 'TIỂU CÁT',
    score: 68,
    advice: 'Nhớ kiểm tra kỹ đồ đạc trước khi ra khỏi nhà kẻo lại quên ví hoặc tai nghe.',
    food: 'Cơm tấm sườn bì',
    color: 'Deep Navy (#112358)',
  },
  {
    tier: 'ĐẠI CÁT',
    score: 98,
    advice: 'Hào quang nhân vật chính! Tung xu hay đổ xúc xắc hôm nay tỉ lệ thắng rất cao.',
    food: 'Nướng BBQ',
    color: 'Citrus (#F1FF62)',
  },
  {
    tier: 'TRUNG CÁT',
    score: 79,
    advice: 'Một buổi chiều chill với âm nhạc và đồ uống mát sẽ giúp đầu óc sáng suốt bất ngờ.',
    food: 'Trà ổi hồng',
    color: 'Cream (#D4EAFF)',
  },
  {
    tier: 'TIỂU CÁT',
    score: 74,
    advice: 'Nếu phân vân chưa biết ăn gì, đừng tự chọn — cứ mở Wheel of Fishes lên quay cho nhanh.',
    food: 'Mì cay hải sản',
    color: 'Amalfi (#004499)',
  },
  {
    tier: 'TRUNG CÁT',
    score: 83,
    advice: 'Rất hợp để mở Trip Vault xem lại ảnh cũ và thả một Ripple mới cho cả nhóm.',
    food: 'Kem tươi & bánh ngọt',
    color: 'Sea Blue (#0192C6)',
  },
  {
    tier: 'ĐẠI CÁT',
    score: 91,
    advice: 'Quý nhân phù trợ đang ở ngay trong nhóm 7 người — có việc khó cứ ới một tiếng là xong.',
    food: 'Ốc & hải sản',
    color: 'Citrus (#F1FF62)',
  },
  {
    tier: 'TIỂU CÁT',
    score: 66,
    advice: 'Hôm nay nên đi ngủ sớm hơn 30 phút, đừng thức khuya lướt điện thoại quá đà nhé.',
    food: 'Sữa ấm / Trà hoa cúc',
    color: 'Cream (#D4EAFF)',
  },
];

function shuffleList(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function hashString(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function BlindRankStage({ outings = [], onLog }) {
  const reduceMotion = useReducedMotion();

  const topics = useMemo(() => {
    const tripNames = outings
      .map((o) => o?.title?.trim())
      .filter(Boolean);
    if (tripNames.length >= 5) {
      return [
        ...BLIND_RANK_TOPICS,
        { id: 'trips', label: 'Chuyến đi của nhóm', items: tripNames },
      ];
    }
    return BLIND_RANK_TOPICS;
  }, [outings]);

  const [topicId, setTopicId] = useState(topics[0].id);
  const [roundItems, setRoundItems] = useState(() =>
    shuffleList(topics[0].items).slice(0, 5),
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [slots, setSlots] = useState([null, null, null, null, null]);
  const [copied, setCopied] = useState(false);

  const activeTopic = topics.find((t) => t.id === topicId) || topics[0];
  const isComplete = stepIndex >= 5 || slots.every(Boolean);
  const currentItem = !isComplete ? roundItems[stepIndex] : null;

  const startNewRound = (nextTopicId = topicId) => {
    const chosen = topics.find((t) => t.id === nextTopicId) || topics[0];
    setTopicId(chosen.id);
    setRoundItems(shuffleList(chosen.items).slice(0, 5));
    setStepIndex(0);
    setSlots([null, null, null, null, null]);
    setCopied(false);
  };

  const handlePlaceSlot = (slotIdx) => {
    if (isComplete || slots[slotIdx] || !currentItem) return;
    const nextSlots = slots.map((val, idx) => (idx === slotIdx ? currentItem : val));
    const nextStep = stepIndex + 1;
    setSlots(nextSlots);
    setStepIndex(nextStep);

    if (nextStep >= 5) {
      onLog?.(`Blind Rank (${activeTopic.label}): #1 ${nextSlots[0]}`);
    }
  };

  const handleCopyBoard = async () => {
    if (!isComplete) return;
    const text = [
      `Blind Rank · ${activeTopic.label}`,
      ...slots.map((item, idx) => `#${idx + 1}: ${item}`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="splash-party-stage">
      <div className="glass-card splash-teams-controls">
        <div className="splash-control-block">
          <span className="splash-control-label">CHỦ ĐỀ XẾP HẠNG MÙ</span>
          <div className="splash-chip-row">
            {topics.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`splash-chip${topicId === t.id ? ' is-selected' : ''}`}
                onClick={() => startNewRound(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!isComplete && currentItem && (
        <motion.div
          key={`${stepIndex}-${currentItem}`}
          className="glass-card splash-rank-current"
          initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: reduceMotion ? 0.01 : 0.22 }}
        >
          <span className="splash-control-label">
            LƯỢT {stepIndex + 1}/5 · CHỌN VỊ TRÍ ĐỂ XẾP
          </span>
          <strong>{currentItem}</strong>
        </motion.div>
      )}

      <div className="splash-rank-list">
        {slots.map((val, idx) => (
          <button
            key={idx}
            type="button"
            className={`glass-card splash-rank-slot${val ? ' is-filled' : ''}${idx === 0 && val ? ' is-top-slot' : ''}`}
            onClick={() => handlePlaceSlot(idx)}
            disabled={Boolean(val) || isComplete}
          >
            <span className="splash-rank-num">#{String(idx + 1).padStart(2, '0')}</span>
            <span className="splash-rank-val">
              {val || 'Chạm để đặt vào hạng này'}
            </span>
          </button>
        ))}
      </div>

      {isComplete && (
        <div className="splash-party-actions">
          <button type="button" className="button button-secondary" onClick={handleCopyBoard}>
            {copied ? 'Đã sao chép ✓' : 'Sao chép bảng xếp hạng'}
          </button>
          <button type="button" className="button button-primary" onClick={() => startNewRound()}>
            Chơi ván mới
          </button>
        </div>
      )}
    </div>
  );
}

function buildQuizDeck(outings, ripples, members) {
  const generated = [];
  const memberNameById = Object.fromEntries(
    members.map((m) => [m.id, m.nickname || m.name]),
  );
  const allNames = members.map((m) => m.nickname || m.name);

  if (allNames.length >= 4) {
    for (const ripple of shuffleList(ripples)) {
      if (generated.length >= 2) break;
      const authorName = memberNameById[ripple.memberId];
      if (!authorName || (!ripple.caption && !ripple.imageUrl)) continue;

      const distractors = shuffleList(allNames.filter((n) => n !== authorName)).slice(0, 3);
      const options = shuffleList([authorName, ...distractors]);
      generated.push({
        question: ripple.caption
          ? `Ai là người đã thả Ripple: "${ripple.caption}"?`
          : 'Ai là người đã đăng khoảnh khắc Ripple này?',
        imageUrl: ripple.imageUrl || '',
        options,
        correctIndex: options.indexOf(authorName),
        note: ripple.place ? `Địa điểm: ${ripple.place}` : `Tác giả: ${authorName}`,
      });
    }
  }

  const placePool = outings.map((o) => o?.place?.trim()).filter(Boolean);
  if (placePool.length >= 3) {
    for (const outing of shuffleList(outings)) {
      if (generated.length >= 4) break;
      const title = outing?.title?.trim();
      const place = outing?.place?.trim();
      if (!title || !place) continue;

      const distractors = shuffleList(
        Array.from(new Set(placePool.filter((p) => p !== place))),
      ).slice(0, 3);
      if (distractors.length < 3) continue;
      const options = shuffleList([place, ...distractors]);
      generated.push({
        question: `Chuyến đi "${title}" gắn với địa điểm nào?`,
        options,
        correctIndex: options.indexOf(place),
        note: outing.date ? `Thời gian: ${outing.date}` : `Địa điểm: ${place}`,
      });
    }
  }

  if (allNames.length >= 4) {
    for (const member of shuffleList(members)) {
      if (generated.length >= 5) break;
      const bday = member?.birthday?.trim();
      const name = member.nickname || member.name;
      if (!bday || !name) continue;
      const distractors = shuffleList(allNames.filter((n) => n !== name)).slice(0, 3);
      const options = shuffleList([name, ...distractors]);
      generated.push({
        question: `Ai trong đàn cá có sinh nhật vào ngày ${bday}?`,
        options,
        correctIndex: options.indexOf(name),
        note: `Sinh nhật của ${name}: ${bday}`,
      });
    }
  }

  const fallbackShuffled = shuffleList(FALLBACK_QUIZ_BANK);
  while (generated.length < 5 && fallbackShuffled.length > 0) {
    generated.push(fallbackShuffled.shift());
  }

  return shuffleList(generated).slice(0, 5);
}

export function MemoryQuizStage({ outings = [], ripples = [], members = [], onLog }) {
  const [deck, setDeck] = useState(() => buildQuizDeck(outings, ripples, members));
  const [qIndex, setQIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const currentQ = deck[qIndex];

  const handleSelectOption = (idx) => {
    if (selectedIdx !== null || !currentQ) return;
    setSelectedIdx(idx);
    if (idx === currentQ.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    if (qIndex + 1 >= deck.length) {
      setFinished(true);
      onLog?.(`Memory Quiz: Đạt ${score}/${deck.length} điểm`);
    } else {
      setQIndex((i) => i + 1);
      setSelectedIdx(null);
    }
  };

  const handleRestart = () => {
    setDeck(buildQuizDeck(outings, ripples, members));
    setQIndex(0);
    setSelectedIdx(null);
    setScore(0);
    setFinished(false);
  };

  if (finished) {
    const rankTitle =
      score === deck.length
        ? 'Huyền thoại đàn cá!'
        : score >= 3
          ? 'Trí nhớ siêu phàm'
          : 'Cá vàng đáng yêu';

    return (
      <div className="splash-party-stage">
        <div className="glass-card splash-party-card">
          <span className="splash-control-label">TỔNG KẾT MEMORY QUIZ</span>
          <div className="splash-winner-banner">
            <span className="splash-winner-eyebrow">{rankTitle.toUpperCase()}</span>
            <strong>
              {score} / {deck.length} câu đúng
            </strong>
          </div>
          <div className="splash-party-actions">
            <button type="button" className="button button-primary" onClick={handleRestart}>
              Chơi bộ câu mới
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="splash-party-stage">
      <div className="glass-card splash-party-card">
        <div className="splash-teams-result-head">
          <span>
            CÂU {String(qIndex + 1).padStart(2, '0')} / {String(deck.length).padStart(2, '0')}
          </span>
          <span>ĐIỂM: {score}</span>
        </div>

        {currentQ?.imageUrl && (
          <img
            className="splash-quiz-photo"
            src={currentQ.imageUrl}
            alt="Khoảnh khắc Ripple của nhóm"
            loading="lazy"
          />
        )}

        <p className="splash-party-prompt">{currentQ?.question}</p>

        <div className="splash-quiz-options">
          {currentQ?.options.map((opt, idx) => {
            const answered = selectedIdx !== null;
            const isCorrect = answered && idx === currentQ.correctIndex;
            const isWrong = answered && idx === selectedIdx && idx !== currentQ.correctIndex;

            return (
              <button
                key={`${idx}-${opt}`}
                type="button"
                className={`splash-quiz-option${isCorrect ? ' is-correct' : ''}${isWrong ? ' is-wrong' : ''}`}
                onClick={() => handleSelectOption(idx)}
                disabled={answered}
              >
                <span>{String.fromCharCode(65 + idx)}.</span>
                <strong>{opt}</strong>
              </button>
            );
          })}
        </div>

        {selectedIdx !== null && (
          <div className="splash-party-prompt-wrap">
            {currentQ?.note && <p className="splash-helper-note">{currentQ.note}</p>}
            <button type="button" className="button button-primary" onClick={handleNext}>
              {qIndex + 1 >= deck.length ? 'Xem tổng kết →' : 'Câu tiếp theo →'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function DailyFortuneStage({ members = [], currentMember, onLog }) {
  const reduceMotion = useReducedMotion();
  const [selectedId, setSelectedId] = useState(
    () => currentMember?.id || members[0]?.id || 'bao',
  );
  const [revealed, setRevealed] = useState(false);
  const [customOffset, setCustomOffset] = useState(0);

  const selectedMember =
    members.find((m) => m.id === selectedId) || currentMember || members[0];
  const memberName = selectedMember?.nickname || selectedMember?.name || 'Cá';

  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const fortune = useMemo(() => {
    const seed = hashString(`${todayStr}:${selectedId}`) + customOffset;
    const picked = FORTUNE_BANK[seed % FORTUNE_BANK.length];
    const others = members.filter((m) => m.id !== selectedId);
    const buddy = others.length > 0
      ? (others[seed % others.length].nickname || others[seed % others.length].name)
      : 'Cả đàn cá';
    return { ...picked, buddy };
  }, [todayStr, selectedId, customOffset, members]);

  const handleSelectMember = (id) => {
    setSelectedId(id);
    setCustomOffset(0);
    setRevealed(false);
  };

  const handleDrawDaily = () => {
    setCustomOffset(0);
    setRevealed(true);
    onLog?.(`Quẻ cá hôm nay (${memberName}): ${fortune.tier} · ${fortune.score}%`);
  };

  const handleShakeRandom = () => {
    const nextOffset = customOffset + 1 + Math.floor(Math.random() * 5);
    setCustomOffset(nextOffset);
    setRevealed(true);
  };

  return (
    <div className="splash-party-stage">
      <div className="glass-card splash-teams-controls">
        <div className="splash-control-block">
          <span className="splash-control-label">XEM QUẺ CHO THÀNH VIÊN</span>
          <div className="splash-chip-row">
            {members.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`splash-chip${selectedId === m.id ? ' is-selected' : ''}`}
                onClick={() => handleSelectMember(m.id)}
              >
                {m.nickname || m.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="glass-card splash-fortune-card">
        <span className="splash-control-label">
          QUẺ NGÀY {todayStr} · {memberName.toUpperCase()}
        </span>

        {!revealed ? (
          <div className="splash-secret-word-wrap">
            <p className="splash-helper-note">
              Bấm nút bên dưới để mở quẻ nhân phẩm hôm nay dành riêng cho <strong>{memberName}</strong>.
            </p>
            <button type="button" className="button button-primary" onClick={handleDrawDaily}>
              Rút quẻ hôm nay
            </button>
          </div>
        ) : (
          <motion.div
            key={`${selectedId}-${customOffset}`}
            className="splash-fortune-result"
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0.01 : 0.25 }}
          >
            <div className="splash-fortune-header">
              <span className="splash-fortune-tier">{fortune.tier}</span>
              <strong className="splash-fortune-score">{fortune.score}% MAY MẮN</strong>
            </div>

            <div className="splash-fortune-meter" aria-hidden="true">
              <div
                className="splash-fortune-bar"
                style={{ width: `${fortune.score}%` }}
              />
            </div>

            <p className="splash-party-prompt">{fortune.advice}</p>

            <div className="splash-fortune-tags">
              <span className="splash-mini-pill is-ready">
                <i aria-hidden="true" />
                Món hợp: {fortune.food}
              </span>
              <span className="splash-mini-pill is-ready">
                <i aria-hidden="true" />
                Màu may: {fortune.color}
              </span>
              <span className="splash-mini-pill is-ready">
                <i aria-hidden="true" />
                Cạ cứng hôm nay: {fortune.buddy}
              </span>
            </div>

            <div className="splash-party-actions">
              <button
                type="button"
                className="button button-secondary"
                onClick={handleShakeRandom}
              >
                Lắc quẻ ngẫu nhiên
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
