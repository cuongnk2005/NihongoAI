import { useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, LockKeyhole, CheckCircle2, Eye, Gamepad2, Ticket, Swords, Trophy, Users, Zap, Copy, ArrowRight, Volume2, VolumeX, Pause, Play } from 'lucide-react';
import { BASE_URL, request, Room, RoomRequestError, Session } from './api';
import './pvp.css';
import './arena.css';
import { AVATARS, avatarIcon, Leaderboard, rankedPlayers } from './Leaderboard';
import { AnswerActivity } from './AnswerActivity';
import { useAnswerSound } from './useAnswerSound';
import { initialDecks } from '../decks/pages/DecksPage';
import { useSavedDecks } from '../decks/useSavedDecks';
import { deckChoices } from './deckSource';
import { useExamLibrary } from './exams/useExamLibrary';
import { ExamImportModal } from './exams/ExamImportModal';
import { exportExamCsv, type QuizExam } from './exams/quizImport';
import { QuestionText } from './exams/QuestionText';
import { MatchReview } from './MatchReview';
import { RoomPlayersDialog } from './RoomPlayersDialog';
import { buildRoomInvite, readRoomInvite } from './roomInvite';

interface Saved { base: string; token: string; code: string }
function savedSession(): Saved | null {
  try { return JSON.parse(sessionStorage.getItem('pvp-session') || 'null'); } catch { return null; }
}
export function PvpPage() {
  const [invitation] = useState(() => readRoomInvite(window.location.href, BASE_URL));
  const [inviteDismissed, setInviteDismissed] = useState(false);
  const invited = inviteDismissed ? null : invitation.invite;
  const [session, setSession] = useState<Saved | null>(() => {
    const previous = savedSession();
    return invitation.invite && (previous?.code !== invitation.invite.code || previous.base.replace(/\/$/, '') !== invitation.invite.base) ? null : previous;
  });
  const [base, setBase] = useState(invited?.base || session?.base || BASE_URL);
  const [name, setName] = useState('');
  const [code, setCode] = useState(invited?.code || '');
  const [count, setCount] = useState(10);
  const [mode, setMode] = useState<'DUEL' | 'QUIZ'>('QUIZ');
  const [avatar, setAvatar] = useState('fox');
  const [duration, setDuration] = useState(15);
  const { decks, loaded: decksLoaded, error: deckError, retry: retryDecks } = useSavedDecks(initialDecks);
  const sources = useMemo(() => deckChoices(decks), [decks]);
  const [sourceId, setSourceId] = useState('');
  const selectedSource = sources.find(source => source.id === sourceId) ?? sources[0];
  const library = useExamLibrary();
  const [sourceKind, setSourceKind] = useState<'DECK' | 'EXAM'>('DECK');
  const [examId, setExamId] = useState('');
  const [examSection, setExamSection] = useState('');
  const [examCount, setExamCount] = useState(0);
  const [shuffleExam, setShuffleExam] = useState(false);
  const [examEditor, setExamEditor] = useState<QuizExam | null | undefined>(undefined);
  const selectedExam = library.exams.find(exam => exam.id === examId) ?? library.exams[0];
  const examSections = [...new Set(selectedExam?.questions.map(q => q.section).filter(Boolean) || [])];
  const examQuestions = selectedExam?.questions.filter(q => !examSection || q.section === examSection) || [];
  const [explain, setExplain] = useState(false);
  const showExplanations = sourceKind === 'EXAM' && mode === 'QUIZ' && explain;
  const pool = shuffleExam || !examCount ? examQuestions : examQuestions.slice(0, examCount);
  const missingExplanation = showExplanations && pool.find(q => !q.explanation?.trim());
  const [room, setRoom] = useState<Room | null>(null);
  const { soundEnabled, toggleSound } = useAnswerSound(room);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(invitation.error);
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [showPlayers, setShowPlayers] = useState(false);
  const [resultTab, setResultTab] = useState<'ranking' | 'review'>('ranking');
  const [now, setNow] = useState(Date.now());
  const [selection, setSelection] = useState<{ key: string; choice: number; points: number } | null>(null);
  const offset = useRef(0);
  const activeSession = useRef(session);
  const latestRoom = useRef<Room | null>(null);
  const playArea = useRef<HTMLDivElement>(null);
  const rankingButton = useRef<HTMLButtonElement>(null);
  const showReview = room?.phase === 'FINISHED' && resultTab === 'review';
  useEffect(() => {
    if (!session || showReview) return;
    window.scrollTo(0, 0);
    const fit = () => {
      const element = playArea.current;
      if (element) {
        const viewport = window.visualViewport;
        const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
        element.style.setProperty('--quiz-height', `${Math.max(280, bottom - element.getBoundingClientRect().top - 12)}px`);
      }
    };
    fit(); window.addEventListener('resize', fit);
    window.visualViewport?.addEventListener('resize', fit);
    const observer = new ResizeObserver(fit);
    const header = document.querySelector('.app-header');
    if (header) observer.observe(header);
    return () => { window.removeEventListener('resize', fit); window.visualViewport?.removeEventListener('resize', fit); observer.disconnect(); };
  }, [session, showReview]);
  useEffect(() => {
    if (room?.phase === 'FINISHED' && !showReview) rankingButton.current?.focus({ preventScroll: true });
  }, [room?.phase, showReview]);
  const accept = (value: Room) => {
    if (latestRoom.current?.code === value.code && latestRoom.current.serverTime > value.serverTime) return;
    latestRoom.current = value;
    offset.current = value.serverTime - Date.now();
    setRoom(value);
  };
  useEffect(() => {
    if (!session) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let pollError = '';
    const poll = async () => {
      try {
        const value = await request<Room>(session.base, `/${session.code}`, session.token);
        if (stopped || activeSession.current !== session) return;
        accept(value);
        if (pollError) {
          const recoveredError = pollError;
          setError(current => current === recoveredError ? '' : current);
          pollError = '';
        }
        if (value.phase === 'FINISHED') return;
      } catch (e) {
        if (stopped || activeSession.current !== session) return;
        if (e instanceof RoomRequestError && e.status === 401) {
          endSession('Bạn đã bị mời ra khỏi phòng hoặc phiên chơi không còn hợp lệ.');
          return;
        }
        const connectionError = e instanceof Error ? e.message : 'Mất kết nối. Đang thử lại…';
        const previousError = pollError;
        setError(current => !current || current === previousError ? connectionError : current);
        pollError = connectionError;
      }
      if (!stopped) timer = setTimeout(poll, 500);
    };
    void poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [session]);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(timer); }, []);
  async function enter(join: boolean) {
    setBusy(true); setError('');
    try {
      if (!join && sourceKind === 'DECK' && (!decksLoaded || !selectedSource)) throw new Error('Hãy tạo hoặc import một bộ thẻ trước khi tạo phòng.');
      if (!join && sourceKind === 'EXAM' && (!library.loaded || !selectedExam || !examQuestions.length)) throw new Error('Hãy nhập và chọn bộ đề có câu hỏi hợp lệ.');
      const source = !join && sourceKind === 'DECK' && selectedSource ? { name: selectedSource.label, cards: selectedSource.cards } : undefined;
      const exam = !join && sourceKind === 'EXAM' && selectedExam ? { name: `${selectedExam.name}${examSection ? ` / ${examSection}` : ''}`.slice(0, 200), questions: pool.map(q => showExplanations ? q : { ...q, explanation: undefined }), shuffle: shuffleExam, showExplanations } : undefined;
      const result = await request<Session>(base, join ? `/${encodeURIComponent(code.trim().toUpperCase())}/join` : '', undefined,
        { name, count: sourceKind === 'EXAM' ? examCount || examQuestions.length : count, mode, avatar, seconds: duration, source, exam });
      const saved = { base, token: result.token, code: result.room.code };
      activeSession.current = saved;
      sessionStorage.setItem('pvp-session', JSON.stringify(saved)); accept(result.room); setSession(saved);
      setLinkCopied(false); setCopied(false);
      setResultTab('ranking');
    } catch (e) { setError(e instanceof Error ? e.message : 'Không kết nối được máy chủ.'); }
    finally { setBusy(false); }
  }
  async function action(path: string, body: unknown) {
    if (!session) return;
    setBusy(true); setError('');
    try {
      const value = await request<Room>(session.base, `/${session.code}/${path}`, session.token, body);
      if (activeSession.current !== session) return false;
      accept(value);
      return true;
    } catch (e) {
      if (activeSession.current === session) {
        if (e instanceof RoomRequestError && e.status === 401) endSession('Bạn đã bị mời ra khỏi phòng hoặc phiên chơi không còn hợp lệ.');
        else setError(e instanceof Error ? e.message : 'Không gửi được yêu cầu.');
      }
      return false;
    }
    finally { if (activeSession.current === session) setBusy(false); }
  }
  function endSession(message = '') {
    activeSession.current = null;
    latestRoom.current = null;
    sessionStorage.removeItem('pvp-session');
    setSession(null);
    setRoom(null);
    setBusy(false);
    setShowPlayers(false);
    dismissInvite();
    setError(message);
  }
  const leave = () => endSession();
  const paused = room?.pausedAt != null;
  const gameTime = room?.pausedAt ?? now + offset.current;
  const seconds = room ? Math.max(0, (room.deadline - gameTime) / 1000) : 15;
  const revealed = room?.phase === 'REVEAL' || room?.phase === 'EXPLANATION' || room?.phase === 'RANKING' || room?.phase === 'FINISHED';
  const me = room?.players.find(player => player.id === room.you);
  const finished = room?.phase === 'FINISHED';
  const questionInstruction = room?.question?.type === 'IMPORTED'
    ? `${room.question.section ? `${room.question.section} · ` : ''}Chọn đáp án đúng`
    : room?.question?.type === 'VIETNAMESE_TO_JAPANESE'
    ? 'Chọn từ tiếng Nhật tương ứng với nghĩa tiếng Việt'
    : room?.question?.type === 'KANJI_TO_HIRAGANA'
      ? 'Chọn cách đọc Hiragana của từ Kanji'
      : 'Chọn nghĩa tiếng Việt của từ tiếng Nhật';
  const isQuiz = room?.mode === 'QUIZ';
  const isHost = isQuiz && room?.you === 0;
  const participants = room ? rankedPlayers(room) : [];
  const answered = participants.filter(p => p.answered).length;
  const leaders = participants.filter(p => p.score === participants[0]?.score);
  const next = () => void action('next', { round: room?.round, phase: room?.phase });
  const nextIn = room ? Math.max(0, Math.ceil((room.nextAt - gameTime) / 1000)) : 0;
  const inviteLink = room && session ? buildRoomInvite(window.location.href, room.code, session.base, BASE_URL) : '';
  async function copyInvite() {
    try { await navigator.clipboard.writeText(inviteLink); setLinkCopied(true); }
    catch { setError('Không sao chép tự động được. Bạn có thể chọn và sao chép link bằng tay.'); }
  }
  function dismissInvite() {
    setInviteDismissed(true); setError('');
    const url = new URL(window.location.href); url.searchParams.delete('room'); url.searchParams.delete('api');
    window.history.replaceState(null, '', url);
  }
  const roundKey = room ? `${room.code}:${room.round}` : '';
  const currentSelection = selection?.key === roundKey ? selection : null;
  const selectedChoice = me?.choice ?? currentSelection?.choice;
  const isCorrect = me?.choice != null && me.choice === room?.question?.correct;
  const StatusIcon = revealed ? (isCorrect ? CheckCircle2 : Eye) : me?.answered ? LockKeyhole : Zap;
  const speedPoints = room ? Math.min(1000, 500 + Math.floor(500 * seconds / room.seconds)) : 1000;
  const lockedPoints = room && me?.elapsedMs != null
    ? 500 + Math.floor(500 * Math.max(0, room.seconds * 1000 - me.elapsedMs) / (room.seconds * 1000))
    : currentSelection?.points ?? speedPoints;
  async function chooseAnswer(choice: number) {
    if (!room || busy || paused || room.phase !== 'PLAYING' || me?.answered) return;
    const key = roundKey;
    setSelection({ key, choice, points: speedPoints });
    const accepted = await action('answers', { round: room.round, choice });
    if (!accepted) setSelection(previous => previous?.key === key ? null : previous);
  }
  async function saveExam(exam: QuizExam) {
    await library.save(exam); setExamId(exam.id); setSourceKind('EXAM'); setExamSection(''); setExamCount(0);
  }
  function downloadExam() {
    if (!selectedExam) return;
    const url = URL.createObjectURL(new Blob([exportExamCsv(selectedExam)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `${selectedExam.name.replace(/[^\p{L}\p{N}_-]/gu, '_')}.csv`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const invalidSource = sourceKind === 'DECK'
    ? !decksLoaded || !selectedSource || selectedSource.cards.length < 5 || selectedSource.cards.length > 5000
    : !library.loaded || !selectedExam || !examQuestions.length || !!missingExplanation;

  if (room && showReview) {
    return <div className="pvp-page pvp-review-page">
      <MatchReview key={room.code} items={room.review || []} onBack={() => setResultTab('ranking')} />
    </div>;
  }

  return <div ref={playArea} className={`pvp-page ${session ? 'quiz-in-game' : ''}`}>
    <header className="pvp-heading">
      <div>
        <span className="pvp-eyebrow"><Zap size={15} fill="currentColor" /> NIHONGO ARENA</span>
        <h1>Đấu trường từ vựng</h1>
        <p>Đua tốc độ cùng bạn bè, giành tới 1.000 điểm mỗi câu!</p>
      </div>
      {me ? <div className="quiz-my-score" aria-label="Tổng điểm của bạn"><span>{avatarIcon(me.avatar)}</span><div><small>Tổng điểm của bạn</small><strong>{me.score.toLocaleString()} <span>điểm</span></strong></div></div> :
        <div className="arena-art" aria-hidden="true"><i>あ</i><Trophy size={104} strokeWidth={1.6} /><i>漢</i></div>}
    </header>
    {error && <div className="pvp-error" role="alert">{error}</div>}
    {!session ? <>
      <div className={invited ? 'arena-invite' : 'pvp-columns'}>
        <section className="pvp-card arena-player">
          <h2><Gamepad2 /> {invited ? 'Tham gia phòng ' + invited.code : 'Người chơi'}</h2>
          <label>Tên hiển thị<input autoFocus={!!invited} maxLength={24} placeholder="Bạn tên là gì?" value={name} onChange={e => setName(e.target.value)} /></label>
          <fieldset className="quiz-avatar-picker">
            <legend>Chọn linh vật</legend>
            {AVATARS.map(([id, icon, label]) => <button type="button" key={id} title={label} aria-label={label} aria-pressed={avatar === id} className={avatar === id ? 'selected' : ''} onClick={() => setAvatar(id)}>{icon}</button>)}
          </fieldset>
          {!invited && <>
            <h2 className="arena-join"><Ticket /> Vào phòng</h2>
            <input aria-label="Mã phòng" className="pvp-code-input" maxLength={6} placeholder="Mã phòng 6 ký tự" value={code} onChange={e => setCode(e.target.value.toUpperCase())} />
          </>}
          <button className="btn-tactile arena-enter" disabled={busy || !name.trim() || code.trim().length !== 6 || !base.trim()} onClick={() => void enter(true)}>Vào phòng <ArrowRight size={18} /></button>
          {invited && <button className="btn-tactile" disabled={busy} onClick={dismissInvite}>Về màn tạo phòng</button>}
        </section>
        {!invited && <section className="pvp-card arena-create">
          <h2><Users /> Tạo phòng chơi</h2>
          <div className="quiz-mode-picker">
            <button aria-pressed={mode === 'QUIZ'} className={mode === 'QUIZ' ? 'selected' : ''} onClick={() => setMode('QUIZ')}><Users size={17}/> Quiz nhóm</button>
            <button aria-pressed={mode === 'DUEL'} className={mode === 'DUEL' ? 'selected' : ''} onClick={() => setMode('DUEL')}><Swords size={17}/> Đối kháng 1–1</button>
          </div>
          <p>{mode === 'QUIZ' ? 'Bạn làm chủ phòng và chơi cùng tối đa 50 bạn khác.' : 'Hai người thi đấu. Tự chuyển câu sau 5 giây hiện đáp án.'}</p>
          <label className="quiz-deck-source">Nguồn câu hỏi<select value={sourceKind} onChange={e => setSourceKind(e.target.value as 'DECK' | 'EXAM')}><option value="DECK">Bộ thẻ từ vựng</option><option value="EXAM">Bộ đề CSV đã nhập</option></select></label>
          <div className="quiz-settings"><label>Số câu{sourceKind === 'DECK' ? <select value={count} onChange={e => setCount(Number(e.target.value))}>{[5, 10, 15, 20].map(n => <option key={n} value={n}>{n} câu</option>)}</select> : <select value={examCount} onChange={e => setExamCount(Number(e.target.value))}><option value={0}>Toàn bộ ({examQuestions.length} câu)</option>{[5, 10, 20, 30, 50].map(n => <option key={n} value={n} disabled={n > examQuestions.length}>{n} câu</option>)}</select>}</label><label>Thời gian mỗi câu<select value={duration} onChange={e => setDuration(Number(e.target.value))}>{[15, 20, 30, 60].map(n => <option key={n} value={n}>{n} giây</option>)}</select></label></div>
          {sourceKind === 'DECK' ? <>
          <label className="quiz-deck-source">Bộ thẻ làm câu hỏi
            <select value={selectedSource?.id || ''} disabled={!decksLoaded || sources.length === 0} onChange={event => setSourceId(event.target.value)}>
              {!decksLoaded ? <option value="">Đang tải bộ thẻ…</option> : sources.length === 0 ? <option value="">Chưa có bộ thẻ</option> : sources.map(source => <option key={source.id} value={source.id}>{source.label} ({source.cards.length} từ)</option>)}
            </select>
          </label>
          {deckError && <p role="alert">{deckError} <button className="btn-tactile sm" onClick={retryDecks}>Thử lại</button></p>}
          <small>Cần 5–5.000 từ có nghĩa Việt và ít nhất 4 đáp án khác nhau.</small>
          </> : <div className="exam-source-picker"><label>Bộ đề<select disabled={!library.loaded || !library.exams.length} value={selectedExam?.id || ''} onChange={e => { setExamId(e.target.value); setExamSection(''); setExamCount(0); }}>{!library.exams.length && <option value="">Chưa có bộ đề</option>}{library.exams.map(exam => <option key={exam.id} value={exam.id}>{exam.name} ({exam.questions.length} câu)</option>)}</select></label>
            <div className="exam-source-actions"><button className="btn-tactile sm" onClick={() => setExamEditor(null)}>Nhập CSV</button><button className="btn-tactile sm" disabled={!selectedExam} onClick={() => setExamEditor(selectedExam)}>Xem / sửa</button><button className="btn-tactile sm" disabled={!selectedExam} onClick={downloadExam}>Xuất CSV</button></div>
            {library.error && <p role="alert">{library.error} <button className="btn-tactile sm" onClick={library.retry}>Thử lại</button></p>}
            <label>Nhóm câu hỏi<select value={examSection} onChange={e => { setExamSection(e.target.value); setExamCount(0); }}><option value="">Tất cả các nhóm</option>{examSections.map(section => <option key={section} value={section}>{section}</option>)}</select></label>
            <label className="exam-shuffle"><input type="checkbox" checked={shuffleExam} onChange={e => setShuffleExam(e.target.checked)} />Xáo trộn câu hỏi</label><small>{shuffleExam ? 'Lấy ngẫu nhiên số câu đã chọn.' : 'Theo thứ tự trong file.'} Giữ nguyên thứ tự A–D và đáp án đã xác nhận.</small>
            {mode === 'QUIZ' && <>
              <label className="exam-shuffle"><input type="checkbox" checked={explain} onChange={e => setExplain(e.target.checked)} />Giải thích sau mỗi câu</label>
              {missingExplanation
                ? <small role="alert">Câu {missingExplanation.number} thiếu lời giải. Chọn “Xem / sửa” hoặc bổ sung cột explanation trong CSV.{shuffleExam && ' Khi xáo trộn, mọi câu trong nhóm đều cần lời giải.'}</small>
                : <small>{explain ? 'Sau 5 giây hiện đáp án, cả phòng xem lời giải đến khi host chuyển tiếp.' : 'Dùng lời giải từ cột explanation trong CSV.'}</small>}
            </>}
          </div>}
          <button className="btn-tactile primary" disabled={busy || !name.trim() || !base.trim() || invalidSource} onClick={() => void enter(false)}>Tạo phòng <ArrowRight size={16} /></button><small>Chỉ gửi bộ đã chọn. Bản gốc vẫn lưu trên máy.</small>
        </section>}
      </div>
      {!invited && <details className="arena-settings">
        <summary>Cài đặt kết nối</summary>
        <label>Địa chỉ API<input type="url" value={base} onChange={e => setBase(e.target.value)} /></label>
      </details>}
    </> : !room ? <section className="pvp-card"><p>Đang kết nối lại phòng {session.code}…</p><button className="btn-tactile" onClick={leave}>Quay lại</button></section> : <>
      <div className="pvp-room-line"><button className="btn-tactile sm quiz-sound-toggle" onClick={toggleSound} aria-label={soundEnabled ? 'Tắt âm thanh trả lời' : 'Bật âm thanh trả lời'} aria-pressed={soundEnabled} title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}>{soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}</button><span>{isQuiz ? 'QUIZ' : '1 VS 1'} · PHÒNG <strong>{room.code}</strong></span><button className="btn-tactile sm" onClick={async () => { try { await navigator.clipboard.writeText(room.code); setCopied(true); } catch { setError(`Mã phòng: ${room.code}`); } }}><Copy size={14} />{copied ? 'Đã sao chép' : 'Sao chép mã'}</button><button className="btn-tactile sm" onClick={leave}>{finished ? 'Trận mới' : 'Rời màn hình'}</button></div>
      {isQuiz && <div className="quiz-host-badge">
        <div className="quiz-host-name">{avatarIcon(room.players[0].avatar)} Host: <strong>{room.players[0].name}</strong></div>
        {isHost && !finished && <div className="quiz-room-controls">
          <button className="btn-tactile sm" onClick={() => setShowPlayers(true)}><Users size={15} /> Người chơi ({room.players.length})</button>
          {room.phase !== 'WAITING' && (
            <button className="btn-tactile sm" disabled={busy}
              onClick={() => void action('pause', { round: room.round, phase: room.phase, paused: !paused })}>
              {paused ? <Play size={15} /> : <Pause size={15} />}{paused ? 'Tiếp tục' : 'Tạm dừng'}
            </button>
          )}
        </div>}
      </div>}
      {paused && <div className="quiz-paused-banner" role="status"><Pause size={16} />{isHost ? 'Trận đấu đang tạm dừng.' : 'Chủ phòng đã tạm dừng trận đấu.'}</div>}
      {room.phase === 'WAITING' && <><div className="quiz-invite-link"><label>Link mời vào phòng<input aria-label="Link mời vào phòng" value={inviteLink} readOnly onFocus={e => e.target.select()} /></label><button className="btn-tactile sm" onClick={() => void copyInvite()}><Copy size={14} />{linkCopied ? 'Đã sao chép link' : 'Sao chép link mời'}</button></div><Leaderboard room={room} /></>}
      {room.phase === 'WAITING' ? <section className="pvp-card pvp-center"><Users size={40} /><h2>{isQuiz ? 'Sảnh chờ Quiz' : room.players.length === 2 ? 'Đối thủ đã sẵn sàng!' : 'Chờ người thứ hai vào phòng'}</h2><p>Gửi link mời cho bạn bè, hoặc chia sẻ mã <strong>{room.code}</strong>.<br />{room.sourceName}<br />{room.total} câu · {room.seconds} giây / câu · {participants.length}{isQuiz ? '/51 người chơi (gồm host)' : '/2 người chơi'}</p>{room.you === 0 ? <button className="btn-tactile primary" disabled={busy || room.players.length < 2} onClick={() => void action('start', {})}>Bắt đầu {isQuiz ? 'Quiz' : 'trận đấu'}</button> : <p>Đã vào phòng! Đang chờ host bắt đầu…</p>}</section>
      : finished ? <><section className="pvp-card pvp-center"><Trophy size={52} /><span className="pvp-eyebrow">KẾT THÚC TRẬN ĐẤU</span><h2>{leaders.length > 1 ? `${leaders.length} người đồng hạng nhất!` : `${leaders[0]?.name} chiến thắng!`}</h2><p>Đã hoàn thành {room.total} câu. Cảm ơn mọi người đã tham gia!</p><div className="pvp-result-actions"><button ref={rankingButton} className="btn-tactile primary" onClick={() => setResultTab('review')}>Xem câu sai ({(room.review || []).filter(q => q.choice !== q.correct).length})</button><button className="btn-tactile" onClick={leave}>Tạo trận mới</button></div></section><Leaderboard room={room} results /></>
      : room.phase === 'EXPLANATION' && room.question?.correct != null ?
        <section className="pvp-card explanation-panel" aria-labelledby="explanation-title">
          <div className="explanation-body">
            <span className="pvp-eyebrow">Câu {room.round} / {room.total} {room.question.section && ' · ' + room.question.section}</span>
            <h2><QuestionText text={room.question.word} /></h2>
            <div className="explanation-answer"><CheckCircle2 size={22} />{'ABCD'[room.question.correct]} · {room.question.options[room.question.correct]}</div>
            <h3 id="explanation-title"><Lightbulb size={22} />Vì sao đáp án này đúng?</h3>
            <p>{room.question.explanation}</p>
          </div>
          <div className="quiz-host-controls">
            {isHost ? <>
              <button className="btn-tactile" disabled={busy || paused} onClick={() => void action('next', { round: room.round, phase: room.phase, ranking: true })}>Xem bảng xếp hạng</button>
              <button className="btn-tactile primary" disabled={busy || paused} onClick={next}>{room.round === room.total ? 'Xem kết quả' : 'Câu tiếp theo'} <ArrowRight size={16} /></button>
            </> : <span>Đang chờ host chuyển tiếp…</span>}
          </div>
        </section>
      : room.phase === 'RANKING' ? <><Leaderboard room={room} results /><div className="quiz-host-controls"><p>Kết quả sau câu {room.round} / {room.total}</p>{isHost ? <button className="btn-tactile primary" disabled={busy || paused} onClick={next}>{room.round === room.total ? 'Kết thúc & vinh danh' : 'Câu tiếp theo'} <ArrowRight size={16} /></button> : <p>Đang chờ host {room.round === room.total ? 'kết thúc trận' : 'chuyển câu'}…</p>}</div></>
      : <section className="pvp-card pvp-question"><div className="pvp-question-meta"><span>Câu {room.round} / {room.total}</span><b>{revealed ? "Đáp án" : Math.ceil(seconds) + "s"}</b><strong>{revealed ? `+${me?.earned || 0} điểm` : `${me?.answered || currentSelection ? lockedPoints : seconds > 0 ? speedPoints : 0} điểm nếu đúng`}</strong></div><div className="pvp-timer"><div style={{ width: `${Math.min(100, seconds / room.seconds * 100)}%` }} /></div><p>{questionInstruction}</p><h2 className={room.question?.type === 'IMPORTED' ? 'exam-prompt' : ''} lang={room.question?.type === 'VIETNAMESE_TO_JAPANESE' ? 'vi' : 'ja'}><QuestionText text={room.question?.word || ''} /></h2>
        <div className="pvp-options" data-revealed={revealed}>{room.question?.options.map((option, i) => <button lang={room.question?.type === 'JAPANESE_TO_VIETNAMESE' ? 'vi' : 'ja'} key={i} aria-pressed={selectedChoice === i} disabled={busy || paused || revealed || !!me?.answered || seconds <= 0} className={`${!revealed && selectedChoice === i ? 'answer-selected' : ''} ${!revealed && selectedChoice !== undefined && selectedChoice !== i ? 'answer-dimmed' : ''} ${revealed && room.question?.correct === i ? 'correct' : ''} ${revealed && selectedChoice === i && room.question?.correct !== i ? 'wrong' : ''}`} onClick={() => void chooseAnswer(i)}><span>{revealed && room.question?.correct === i ? '✓' : revealed && selectedChoice === i ? '✕' : 'ABCD'[i]}</span><span className="quiz-option-text">{option}</span>{revealed && <small>{participants.filter(p => p.choice === i).length} chọn</small>}</button>)}</div>
        <div className="answer-summary" data-state={revealed ? (isCorrect ? 'success' : 'review') : 'playing'}>
          <div className="answer-status" role="status">
            <span className="answer-icon"><StatusIcon size={21} aria-hidden="true" /></span>
            <div>
              <strong>{revealed ? `${isCorrect ? 'Chính xác!' : me?.answered ? 'Chưa đúng' : 'Chưa trả lời'} · Đáp án ${'ABCD'[room.question!.correct!]}` : me?.answered ? 'Đã khóa đáp án' : 'Chọn đáp án'}</strong>
              <small>{revealed ? `+${me?.earned ?? 0} điểm${me?.elapsedMs != null ? ' · ' + (me.elapsedMs / 1000).toFixed(1).replace('.', ',') + ' giây' : ''}` : me?.answered ? 'Đang chờ mọi người…' : 'Trả lời nhanh để ghi thêm điểm'}</small>
            </div>
          </div>
          <div className="answer-meter">
            <span><b>{answered}/{participants.length}</b> đã trả lời</span>
            <progress aria-label="Số người đã trả lời" value={answered} max={Math.max(1, participants.length)} />
          </div>
          <AnswerActivity room={room} />
        </div>
        <div className="quiz-host-controls">
          {revealed && !paused && <span className="pvp-feedback">Tự chuyển {room.showExplanations ? 'đến lời giải' : room.round === room.total ? 'đến kết quả' : 'câu'} sau {nextIn} giây…</span>}
          {isHost && !(revealed && room.showExplanations) && <button className="btn-tactile primary" disabled={busy || paused} onClick={next}>{revealed ? 'Xem bảng xếp hạng' : 'Kết thúc câu & hiện đáp án'} <ArrowRight size={16} /></button>}
        </div>
      </section>}
    </>}
    {showPlayers && room && isHost && !finished && (
      <RoomPlayersDialog room={room} inviteLink={inviteLink} copied={linkCopied} busy={busy} error={error}
        onCopy={() => void copyInvite()} onKick={playerId => void action('kick', { playerId })}
        onClose={() => setShowPlayers(false)} />
    )}
    {examEditor !== undefined && <ExamImportModal initial={examEditor || undefined} onClose={() => setExamEditor(undefined)} onSave={saveExam} />}
  </div>;
}
