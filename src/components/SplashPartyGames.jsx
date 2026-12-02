import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const TRUTH_DARE_BANK = {
  chill: {
    truth: [
      'Món ăn nào bạn có thể ăn 3 ngày liên tiếp mà không ngán?',
      'Lần gần nhất bạn cười ra nước mắt là vì chuyện gì?',
      'Thói quen kỳ lạ nhất của bạn khi ở một mình là gì?',
      'Trong nhóm mình, ai là người bạn nhắn tin nhiều nhất gần đây?',
      'Bài hát nào bạn hay nghe lén một mình nhưng ngại bật trước mặt nhóm?',
      'Nếu ngày mai được nghỉ làm/học đột xuất, việc đầu tiên bạn làm là gì?',
      'Điều nhỏ nhặt gì ở người khác khiến bạn thấy dễ thương ngay lập tức?',
      'Kỷ niệm đi chơi nào với nhóm làm bạn nhớ nhất đến tận bây giờ?',
    ],
    dare: [
      'Đọc to tin nhắn gần nhất bạn gửi cho một người trong nhóm (trừ tin công việc).',
      'Mở lịch sử tìm kiếm gần đây nhất trên YouTube hoặc TikTok cho cả bàn xem.',
      'Khen thật lòng 3 điều ở người ngồi bên trái bạn trong 15 giây.',
      'Giả giọng hoặc điệu bộ đặc trưng của một thành viên trong nhóm để mọi người đoán.',
      'Cho cả nhóm xem bức ảnh gần nhất bạn vừa chụp trong điện thoại.',
      'Uống cạn ly nước của mình bằng tay không thuận.',
      'Đặt biệt danh mới cho người ngồi đối diện và dùng nó suốt 10 phút tới.',
      'Kể một câu chuyện ngắn mà không được dùng từ "tôi", "mình", "tao" hay "em".',
    ],
  },
  spicy: {
    truth: [
      'Ấn tượng đầu tiên của bạn về một người đang ngồi ở đây từng sai bét như thế nào?',
      'Lần gần nhất bạn "bùng kèo" hoặc nói dối để ở nhà ngủ là khi nào?',
      'Bạn từng crush hoặc thích thầm ai đó trong vòng bạn bè chung chưa?',
      'Số tiền lớn nhất bạn từng tiêu cho một món đồ vô dụng là bao nhiêu?',
      'Ai trong nhóm là người bạn sẽ không bao giờ giao ví tiền cho giữ hộ?',
      'Bí mật thời đi học mà đến giờ bạn vẫn chưa từng kể với nhóm là gì?',
      'Nếu phải đổi cuộc sống với một người trong nhóm trong 1 tuần, bạn chọn ai và vì sao?',
      'Tin nhắn nào bạn từng gõ xong rồi xóa đi vì không dám gửi?',
    ],
    dare: [
      'Gọi điện hoặc nhắn tin cho người thứ 3 trong danh sách chat gần đây một câu: "Tối nay bao ăn nhé?".',
      'Để người ngồi bên phải chọn 1 tấm ảnh bất kỳ trong máy bạn và đăng lên story nhóm (hoặc giữ 30 giây).',
      'Tự thú một tật xấu mà bạn biết cả nhóm hay trêu nhưng bạn vẫn chối.',
      'Hát một đoạn điệp khúc bất kỳ theo phong cách cải lương hoặc opera.',
      'Giữ biểu cảm cực kỳ nghiêm túc trong 30 giây trong khi cả nhóm cố chọc cười bạn.',
      'Làm 10 cái squat hoặc plank 20 giây ngay tại chỗ nếu từ chối trả lời câu hỏi tiếp theo.',
      'Đổi chỗ ngồi và bắt chước y hệt tư thế ngồi của người bên cạnh trong 1 lượt.',
      'Để một người trong nhóm đặt câu hỏi phụ bất kỳ và bạn phải trả lời 100% thật.',
    ],
  },
  group: {
    truth: [
      'Trong các chuyến Outings đã qua, khoảnh khắc nào khiến bạn thấy "may mà có tụi nó"?',
      'Ai trong 7 người là người giữ lửa nhất mỗi khi nhóm chuẩn bị rã kèo?',
      'Lần nào bạn thấy nhóm mình "lầy" đến mức khó đỡ nhất?',
      'Địa điểm nào bạn muốn cả nhóm nhất định phải đi chung trong năm nay?',
      'Nếu lập nhóm nhạc 7 người, vai trò của bạn trong nhóm sẽ là gì?',
      'Món ăn "chân ái" mỗi lần cả nhóm tụ tập mà thiếu là thấy sai sai?',
      'Ai là người hay chụp ảnh dìm hàng đồng đội nhất trong Trip Vault?',
      'Một điều bạn muốn cảm ơn cả nhóm nhưng chưa có dịp nói?',
    ],
    dare: [
      'Cả nhóm cùng tạo dáng chụp ngay một tấm ảnh kỷ niệm theo chỉ đạo của bạn.',
      'Kể tên đầy đủ 7 thành viên theo thứ tự chiều cao hoặc ngày sinh trong 10 giây.',
      'Tặng một cái ôm hoặc đập tay thật kêu với tất cả mọi người có mặt hôm nay.',
      'Thả ngay một Ripple mới mô tả đúng tâm trạng cả bàn ngay lúc này.',
      'Đóng vai hướng dẫn viên du lịch giới thiệu chuyến đi tiếp theo của nhóm trong 20 giây.',
      'Chọn 2 người bất kỳ để cùng quay một vòng Wheel of Fishes xem ai đãi nước.',
      'Đọc lại một kỷ niệm cũ trong Trip Vault bằng giọng phát thanh viên thời sự.',
      'Xung phong làm "thủ quỹ" hoặc "nhiếp ảnh gia" cho kèo đi chơi kế tiếp.',
    ],
  },
};

const UNDERCOVER_PAIRS = [
  { topic: 'Đồ ăn', civilian: 'Phở bò', spy: 'Bún bò Huế' },
  { topic: 'Đồ ăn', civilian: 'Trà sữa', spy: 'Cà phê sữa' },
  { topic: 'Đồ ăn', civilian: 'Lẩu Thái', spy: 'Nướng BBQ' },
  { topic: 'Đồ ăn', civilian: 'Bánh mì', spy: 'Xôi mặn' },
  { topic: 'Đồ ăn', civilian: 'Gà rán', spy: 'Pizza' },
  { topic: 'Đồ ăn', civilian: 'Kem tươi', spy: 'Chè thái' },
  { topic: 'Đi chơi', civilian: 'Đà Lạt', spy: 'Sa Pa' },
  { topic: 'Đi chơi', civilian: 'Biển Vũng Tàu', spy: 'Hồ bơi' },
  { topic: 'Đi chơi', civilian: 'Rạp chiếu phim', spy: 'Phòng Karaoke' },
  { topic: 'Đi chơi', civilian: 'Cắm trại', spy: 'Homestay' },
  { topic: 'Đi chơi', civilian: 'Cà phê cóc', spy: 'Quán trà chanh' },
  { topic: 'Đi chơi', civilian: 'Chợ đêm', spy: 'Trung tâm thương mại' },
  { topic: 'Đời sống', civilian: 'Laptop', spy: 'Máy tính bảng' },
  { topic: 'Đời sống', civilian: 'Xe máy', spy: 'Xe đạp điện' },
  { topic: 'Đời sống', civilian: 'Tai nghe', spy: 'Loa Bluetooth' },
  { topic: 'Đời sống', civilian: 'Gối ôm', spy: 'Chăn bông' },
  { topic: 'Đời sống', civilian: 'Đồng hồ', spy: 'Vòng tay' },
  { topic: 'Đời sống', civilian: 'Mưa rào', spy: 'Gió mùa' },
];

const MOST_LIKELY_PROMPTS = [
  'Ai là người dễ đi trễ nhất dù đã hẹn sớm hơn 30 phút?',
  'Ai là người hay quên ví hoặc quên điện thoại nhất khi đi chơi?',
  'Ai là người chụp 100 tấm ảnh mới chọn được 1 tấm ưng ý?',
  'Ai là người dễ chốt kèo đi ăn đêm nhất chỉ sau một tin nhắn?',
  'Ai là người ngủ gật nhanh nhất ngay khi vừa lên xe đi Outings?',
  'Ai là người dễ khóc nhất khi xem một bộ phim cảm động?',
  'Ai là người hay giữ bình tĩnh và giải quyết sự cố tốt nhất nhóm?',
  'Ai là người tiêu tiền "vô tri" cho những món đồ dễ thương nhiều nhất?',
  'Ai là người có khả năng lạc đường ngay cả khi đang bật Google Maps?',
  'Ai là người hay gửi meme hoặc video hài nhiều nhất vào nhóm chat?',
  'Ai là người dễ bị dụ mua thêm topping nhất khi gọi trà sữa?',
  'Ai là người có nhiều ảnh dìm hàng của cả nhóm nhất trong máy?',
  'Ai là người nói "5 phút nữa tới nơi" nhưng thực ra mới đang mặc đồ?',
  'Ai là người hát sung nhất mỗi lần đi karaoke?',
  'Ai là người dễ trở thành "đại gia ngầm" của nhóm trong 5 năm tới?',
  'Ai là người hay lo xa và chuẩn bị đủ thứ đồ dự phòng cho cả nhóm?',
  'Ai là người dễ bật cười trong những tình huống cần nghiêm túc nhất?',
  'Ai là người sẽ lên kế hoạch cho chuyến đi tiếp theo ngay tối nay?',
];

function shuffleList(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function TruthOrDareStage({ members = [], onLog }) {
  const reduceMotion = useReducedMotion();
  const memberNames = useMemo(
    () => members.map((m) => m.nickname || m.name),
    [members],
  );

  const [participants, setParticipants] = useState(() => memberNames);
  const [level, setLevel] = useState('chill');
  const [victim, setVictim] = useState(() => memberNames[0] || '');
  const [card, setCard] = useState(null);
  const [customBank, setCustomBank] = useState({ truth: [], dare: [] });
  const [customType, setCustomType] = useState('truth');
  const [customText, setCustomText] = useState('');

  const toggleParticipant = (name) => {
    setParticipants((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name],
    );
  };

  const pickRandomVictim = () => {
    if (participants.length === 0) return '';
    if (participants.length === 1) {
      setVictim(participants[0]);
      return participants[0];
    }
    const pool = participants.filter((p) => p !== victim);
    const picked = pool[Math.floor(Math.random() * pool.length)];
    setVictim(picked);
    return picked;
  };

  const drawPrompt = (requestedType, targetVictim = victim) => {
    const activeVictim = targetVictim && participants.includes(targetVictim)
      ? targetVictim
      : pickRandomVictim();

    const type = requestedType === 'random'
      ? (Math.random() < 0.5 ? 'truth' : 'dare')
      : requestedType;

    const baseList = TRUTH_DARE_BANK[level]?.[type] || [];
    const merged = [...baseList, ...(customBank[type] || [])];
    const pool = card?.text && merged.length > 1
      ? merged.filter((item) => item !== card.text)
      : merged;
    const text = pool[Math.floor(Math.random() * pool.length)] || 'Hãy tự chọn một thử thách vui!';

    setCard({
      type,
      text,
      level,
      victim: activeVictim || 'Cả nhóm',
      tick: Date.now(),
    });
  };

  const handleComplete = () => {
    if (!card) return;
    const tag = card.type === 'truth' ? 'Thật' : 'Thách';
    onLog?.(`Truth/Dare: ${card.victim} hoàn thành ${tag}`);
    const nextVictim = pickRandomVictim();
    drawPrompt(card.type, nextVictim);
  };

  const handleAddCustom = (e) => {
    e.preventDefault();
    const cleaned = customText.trim();
    if (!cleaned) return;
    setCustomBank((prev) => ({
      ...prev,
      [customType]: [...prev[customType], cleaned],
    }));
    setCustomText('');
  };

  return (
    <div className="splash-party-stage">
      <div className="glass-card splash-teams-controls">
        <div className="splash-control-block">
          <span className="splash-control-label">
            NGƯỜI CHƠI CÓ MẶT ({participants.length})
          </span>
          <div className="splash-chip-row">
            {memberNames.map((name) => (
              <button
                key={name}
                type="button"
                className={`splash-chip${participants.includes(name) ? ' is-selected' : ''}`}
                onClick={() => toggleParticipant(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        <div className="splash-teams-toolbar">
          <div className="splash-segmented" role="group" aria-label="Cấp độ câu hỏi">
            {[
              { id: 'chill', label: 'Chill' },
              { id: 'spicy', label: 'Lầy lội' },
              { id: 'group', label: 'Kỷ niệm nhóm' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`splash-seg-btn${level === opt.id ? ' is-active' : ''}`}
                onClick={() => setLevel(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="button button-secondary"
            onClick={pickRandomVictim}
            disabled={participants.length === 0}
          >
            Chọn nạn nhân: {victim || '—'}
          </button>
        </div>
      </div>

      <div className="glass-card splash-party-card">
        <div className="splash-party-actions">
          <button
            type="button"
            className="button button-primary"
            onClick={() => drawPrompt('truth')}
            disabled={participants.length === 0}
          >
            Thật (Truth)
          </button>
          <button
            type="button"
            className="button button-primary"
            onClick={() => drawPrompt('dare')}
            disabled={participants.length === 0}
          >
            Thách (Dare)
          </button>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => drawPrompt('random')}
            disabled={participants.length === 0}
          >
            Ngẫu nhiên
          </button>
        </div>

        {card ? (
          <motion.div
            key={card.tick}
            className="splash-party-prompt-wrap"
            initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: reduceMotion ? 0.01 : 0.24 }}
          >
            <div className="splash-party-meta">
              <span className={`splash-party-badge is-${card.type}`}>
                {card.type === 'truth' ? 'TRUTH · NÓI THẬT' : 'DARE · THỬ THÁCH'}
              </span>
              <strong className="splash-party-victim">Lượt của {card.victim}</strong>
            </div>
            <p className="splash-party-prompt">{card.text}</p>
            <div className="splash-party-actions">
              <button
                type="button"
                className="button button-secondary"
                onClick={() => drawPrompt(card.type, card.victim)}
              >
                Đổi thẻ khác
              </button>
              <button
                type="button"
                className="button button-primary"
                onClick={handleComplete}
              >
                Hoàn thành →
              </button>
            </div>
          </motion.div>
        ) : (
          <p className="splash-helper-note">
            Chọn nạn nhân rồi bấm <strong>Thật</strong>, <strong>Thách</strong> hoặc{' '}
            <strong>Ngẫu nhiên</strong> để rút lá bài.
          </p>
        )}
      </div>

      <div className="glass-card splash-quick-controls">
        <span className="splash-control-label">THÊM CÂU HỎI / THỬ THÁCH RIÊNG</span>
        <form className="splash-inline-form" onSubmit={handleAddCustom}>
          <div className="splash-segmented" role="group" aria-label="Loại thẻ tùy chỉnh">
            <button
              type="button"
              className={`splash-seg-btn${customType === 'truth' ? ' is-active' : ''}`}
              onClick={() => setCustomType('truth')}
            >
              Truth
            </button>
            <button
              type="button"
              className={`splash-seg-btn${customType === 'dare' ? ' is-active' : ''}`}
              onClick={() => setCustomType('dare')}
            >
              Dare
            </button>
          </div>
          <input
            type="text"
            className="splash-input"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder="Nhập câu hỏi hoặc thử thách nội bộ..."
            maxLength={120}
          />
          <button type="submit" className="button button-secondary">
            Thêm thẻ
          </button>
        </form>
      </div>
    </div>
  );
}

export function UndercoverStage({ members = [], onLog }) {
  const memberNames = useMemo(
    () => members.map((m) => m.nickname || m.name),
    [members],
  );

  const [participants, setParticipants] = useState(() => memberNames);
  const [guestInput, setGuestInput] = useState('');
  const [spyCount, setSpyCount] = useState(1);
  const [topic, setTopic] = useState('Ngẫu nhiên');

  const [phase, setPhase] = useState('setup'); // 'setup' | 'reveal' | 'discuss'
  const [players, setPlayers] = useState([]);
  const [wordPair, setWordPair] = useState(null);
  const [revealIndex, setRevealIndex] = useState(0);
  const [wordVisible, setWordVisible] = useState(false);
  const [firstSpeaker, setFirstSpeaker] = useState('');
  const [winnerSide, setWinnerSide] = useState(null); // 'civilian' | 'spy' | null
  const [showAllAnswers, setShowAllAnswers] = useState(false);

  const toggleParticipant = (name) => {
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

  const startRound = () => {
    if (participants.length < 3) return;
    const effectiveSpyCount = participants.length >= 5 ? Math.min(spyCount, 2) : 1;

    const pool = topic === 'Ngẫu nhiên'
      ? UNDERCOVER_PAIRS
      : UNDERCOVER_PAIRS.filter((p) => p.topic === topic);
    const chosenPair = pool[Math.floor(Math.random() * pool.length)] || UNDERCOVER_PAIRS[0];
    const flipWords = Math.random() < 0.5;
    const civilianWord = flipWords ? chosenPair.civilian : chosenPair.spy;
    const spyWord = flipWords ? chosenPair.spy : chosenPair.civilian;

    const roles = shuffleList([
      ...Array.from({ length: effectiveSpyCount }, () => 'spy'),
      ...Array.from({ length: participants.length - effectiveSpyCount }, () => 'civilian'),
    ]);

    const assigned = participants.map((name, idx) => ({
      name,
      role: roles[idx],
      word: roles[idx] === 'spy' ? spyWord : civilianWord,
      eliminated: false,
    }));

    setWordPair({ topic: chosenPair.topic, civilianWord, spyWord });
    setPlayers(assigned);
    setRevealIndex(0);
    setWordVisible(false);
    setWinnerSide(null);
    setShowAllAnswers(false);
    setFirstSpeaker(assigned[Math.floor(Math.random() * assigned.length)].name);
    setPhase('reveal');
  };

  const handleNextReveal = () => {
    setWordVisible(false);
    if (revealIndex + 1 >= players.length) {
      setPhase('discuss');
    } else {
      setRevealIndex((i) => i + 1);
    }
  };

  const handleEliminate = (targetName) => {
    if (winnerSide) return;
    const updated = players.map((p) =>
      p.name === targetName ? { ...p, eliminated: true } : p,
    );
    setPlayers(updated);

    const aliveSpies = updated.filter((p) => !p.eliminated && p.role === 'spy').length;
    const aliveCivilians = updated.filter((p) => !p.eliminated && p.role === 'civilian').length;

    if (aliveSpies === 0) {
      setWinnerSide('civilian');
      setShowAllAnswers(true);
      onLog?.(`Undercover: Dân thường thắng (${wordPair?.civilianWord})`);
    } else if (aliveSpies >= aliveCivilians) {
      setWinnerSide('spy');
      setShowAllAnswers(true);
      const spyNames = updated.filter((p) => p.role === 'spy').map((p) => p.name).join(', ');
      onLog?.(`Undercover: Gián điệp (${spyNames}) thắng!`);
    }
  };

  const resetGame = () => {
    setPhase('setup');
    setPlayers([]);
    setWordPair(null);
    setWinnerSide(null);
    setShowAllAnswers(false);
  };

  if (phase === 'reveal') {
    const currentPlayer = players[revealIndex];
    return (
      <div className="splash-party-stage">
        <div className="glass-card splash-undercover-box">
          <span className="splash-control-label">
            PHÁT TỪ BÍ MẬT · {revealIndex + 1}/{players.length}
          </span>
          <h3>Chuyền máy cho {currentPlayer?.name}</h3>

          {wordVisible ? (
            <div className="splash-secret-word-wrap">
              <span className="splash-control-label">TỪ KHÓA CỦA BẠN</span>
              <strong className="splash-secret-word">{currentPlayer?.word}</strong>
              <p className="splash-helper-note">
                Ghi nhớ từ này và giữ bí mật nhé. Bấm nút dưới để ẩn trước khi đưa máy cho người tiếp theo.
              </p>
              <button type="button" className="button button-primary" onClick={handleNextReveal}>
                {revealIndex + 1 >= players.length
                  ? 'Đã nhớ · Bắt đầu thảo luận'
                  : 'Đã nhớ · Chuyển người tiếp theo'}
              </button>
            </div>
          ) : (
            <div className="splash-secret-word-wrap">
              <p className="splash-helper-note">
                Đảm bảo chỉ mình <strong>{currentPlayer?.name}</strong> đang nhìn màn hình.
              </p>
              <button
                type="button"
                className="button button-primary"
                onClick={() => setWordVisible(true)}
              >
                Chạm để xem từ
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (phase === 'discuss') {
    return (
      <div className="splash-party-stage">
        <div className="glass-card splash-undercover-box">
          <span className="splash-control-label">
            CHỦ ĐỀ: {wordPair?.topic?.toUpperCase()}
          </span>
          {!winnerSide ? (
            <>
              <h3>Thảo luận & Tìm Gián điệp</h3>
              <p className="splash-helper-note">
                Gợi ý người mở màn mô tả trước: <strong>{firstSpeaker}</strong>. Chạm vào người bị vote để loại khỏi vòng.
              </p>
            </>
          ) : (
            <div className="splash-winner-banner">
              <span className="splash-winner-eyebrow">KẾT THÚC VÁN CHƠI</span>
              <strong>
                {winnerSide === 'civilian' ? 'Dân thường thắng!' : 'Gián điệp thắng!'}
              </strong>
            </div>
          )}

          <div className="splash-suspect-grid">
            {players.map((p) => (
              <button
                key={p.name}
                type="button"
                className={`splash-suspect-card${p.eliminated ? ' is-eliminated' : ''}${showAllAnswers && p.role === 'spy' ? ' is-spy' : ''}`}
                onClick={() => handleEliminate(p.name)}
                disabled={p.eliminated || Boolean(winnerSide)}
              >
                <strong>{p.name}</strong>
                <span>
                  {p.eliminated
                    ? p.role === 'spy'
                      ? 'Gián điệp (Đã loại)'
                      : 'Dân thường (Đã loại)'
                    : showAllAnswers
                      ? p.role === 'spy'
                        ? 'Gián điệp'
                        : 'Dân thường'
                      : 'Chạm để loại'}
                </span>
              </button>
            ))}
          </div>

          {showAllAnswers && wordPair && (
            <div className="splash-undercover-answers">
              <span>
                Từ Dân thường: <strong>{wordPair.civilianWord}</strong>
              </span>
              <span>
                Từ Gián điệp: <strong>{wordPair.spyWord}</strong>
              </span>
            </div>
          )}

          <div className="splash-party-actions">
            {!showAllAnswers && (
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setShowAllAnswers(true)}
              >
                Lộ toàn bộ đáp án
              </button>
            )}
            <button type="button" className="button button-primary" onClick={resetGame}>
              Chơi ván mới
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="splash-party-stage">
      <div className="glass-card splash-teams-controls">
        <div className="splash-control-block">
          <span className="splash-control-label">
            NGƯỜI CHƠI ({participants.length} · TỐI THIỂU 3)
          </span>
          <div className="splash-chip-row">
            {memberNames.map((name) => (
              <button
                key={name}
                type="button"
                className={`splash-chip${participants.includes(name) ? ' is-selected' : ''}`}
                onClick={() => toggleParticipant(name)}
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
                  onClick={() => toggleParticipant(guest)}
                >
                  {guest} ×
                </button>
              ))}
          </div>
        </div>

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

        <div className="splash-control-block">
          <span className="splash-control-label">CHỦ ĐỀ TỪ KHÓA</span>
          <div className="splash-chip-row">
            {['Ngẫu nhiên', 'Đồ ăn', 'Đi chơi', 'Đời sống'].map((t) => (
              <button
                key={t}
                type="button"
                className={`splash-chip${topic === t ? ' is-selected' : ''}`}
                onClick={() => setTopic(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="splash-teams-toolbar">
          <div className="splash-segmented" role="group" aria-label="Số gián điệp">
            {[1, 2].map((count) => (
              <button
                key={count}
                type="button"
                className={`splash-seg-btn${spyCount === count ? ' is-active' : ''}`}
                onClick={() => setSpyCount(count)}
                disabled={count === 2 && participants.length < 5}
              >
                {count} Gián điệp
              </button>
            ))}
          </div>

          <button
            type="button"
            className="button button-primary"
            onClick={startRound}
            disabled={participants.length < 3}
          >
            Phát từ bí mật
          </button>
        </div>
      </div>
    </div>
  );
}

export function MostLikelyStage({ members = [], onLog }) {
  const memberNames = useMemo(
    () => members.map((m) => m.nickname || m.name),
    [members],
  );

  const [deck, setDeck] = useState(() => shuffleList(MOST_LIKELY_PROMPTS));
  const [promptIndex, setPromptIndex] = useState(0);
  const [votes, setVotes] = useState(() => ({}));
  const [lockedWinner, setLockedWinner] = useState(null);
  const [customPrompt, setCustomPrompt] = useState('');

  const currentPrompt = deck[promptIndex] || MOST_LIKELY_PROMPTS[0];

  const handleVote = (name) => {
    if (lockedWinner) return;
    setVotes((prev) => ({ ...prev, [name]: (prev[name] || 0) + 1 }));
  };

  const handleResetVotes = () => {
    setVotes({});
    setLockedWinner(null);
  };

  const handleFinalize = () => {
    const entries = Object.entries(votes).filter(([, count]) => count > 0);
    if (entries.length === 0) return;

    const maxVotes = Math.max(...entries.map(([, count]) => count));
    const winners = entries.filter(([, count]) => count === maxVotes).map(([name]) => name);
    const winnerText = winners.join(', ');

    setLockedWinner({ winners, maxVotes });
    onLog?.(`Most Likely To: ${winnerText} (${maxVotes} phiếu) — "${currentPrompt}"`);
  };

  const handleNextPrompt = () => {
    if (promptIndex + 1 >= deck.length) {
      setDeck(shuffleList(MOST_LIKELY_PROMPTS));
      setPromptIndex(0);
    } else {
      setPromptIndex((i) => i + 1);
    }
    setVotes({});
    setLockedWinner(null);
  };

  const handleAddPrompt = (e) => {
    e.preventDefault();
    const cleaned = customPrompt.trim();
    if (!cleaned) return;
    setDeck((prev) => {
      const next = [...prev];
      next.splice(promptIndex + 1, 0, cleaned);
      return next;
    });
    setPromptIndex((i) => i + 1);
    setVotes({});
    setLockedWinner(null);
    setCustomPrompt('');
  };

  const totalVotes = Object.values(votes).reduce((acc, v) => acc + v, 0);

  return (
    <div className="splash-party-stage">
      <div className="glass-card splash-party-card">
        <span className="splash-control-label">
          CÂU HỎI {String(promptIndex + 1).padStart(2, '0')} / {String(deck.length).padStart(2, '0')}
        </span>
        <p className="splash-party-prompt">{currentPrompt}</p>

        <div className="splash-vote-grid">
          {memberNames.map((name) => {
            const count = votes[name] || 0;
            const isTop = lockedWinner?.winners.includes(name);
            return (
              <button
                key={name}
                type="button"
                className={`splash-vote-card${isTop ? ' is-top' : ''}${count > 0 ? ' has-votes' : ''}`}
                onClick={() => handleVote(name)}
                disabled={Boolean(lockedWinner)}
              >
                <strong>{name}</strong>
                <span>{count} phiếu</span>
              </button>
            );
          })}
        </div>

        {lockedWinner && (
          <div className="splash-winner-banner">
            <span className="splash-winner-eyebrow">NHIỀU PHIẾU NHẤT ({lockedWinner.maxVotes})</span>
            <strong>{lockedWinner.winners.join(' & ')}</strong>
          </div>
        )}

        <div className="splash-party-actions">
          {!lockedWinner ? (
            <button
              type="button"
              className="button button-primary"
              onClick={handleFinalize}
              disabled={totalVotes === 0}
            >
              Chốt bình chọn ({totalVotes})
            </button>
          ) : (
            <button type="button" className="button button-primary" onClick={handleNextPrompt}>
              Câu tiếp theo →
            </button>
          )}
          <button type="button" className="button button-secondary" onClick={handleResetVotes}>
            Đặt lại phiếu
          </button>
          {!lockedWinner && (
            <button type="button" className="button button-secondary" onClick={handleNextPrompt}>
              Đổi câu khác
            </button>
          )}
        </div>
      </div>

      <div className="glass-card splash-quick-controls">
        <span className="splash-control-label">TỰ THÊM CÂU HỎI MỚI</span>
        <form className="splash-inline-form" onSubmit={handleAddPrompt}>
          <input
            type="text"
            className="splash-input"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="VD: Ai là người dễ..."
            maxLength={120}
          />
          <button type="submit" className="button button-secondary">
            Dùng ngay
          </button>
        </form>
      </div>
    </div>
  );
}
