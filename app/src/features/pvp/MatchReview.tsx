import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, RotateCcw, Save, Star } from 'lucide-react';
import type { ReviewItem } from './api';
import { QuestionText } from './exams/QuestionText';
import { QuizReviewPractice } from './QuizReviewPractice';
import { quizReviewQuestionId, useQuizReviewDeck } from './useQuizReviewDeck';

export function MatchReview({ items, onBack }: {
  items: ReviewItem[];
  onBack: () => void;
}) {
  const wrong = useMemo(() => items.filter(item => item.choice !== item.correct)
    .map(item => ({ ...item, savedId: quizReviewQuestionId(item) })), [items]);
  const missed = wrong.filter(item => item.choice === null).length;
  const [practice, setPractice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  const deck = useQuizReviewDeck();
  const savedIds = useMemo(() => new Set(deck.questions?.map(question => question.id)), [deck.questions]);
  const allSaved = wrong.every(question => savedIds.has(question.savedId));

  useEffect(() => {
    if (practice) return;
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [practice]);

  async function save(questions: ReviewItem[], message: string) {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await deck.save(questions);
      setNotice(message);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không lưu được bộ ôn tập.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="match-review" aria-labelledby="match-review-title">
      <header className="pvp-card match-review-header">
        <button className="btn-tactile match-review-back" onClick={onBack}>
          <ArrowLeft size={16} /> Về bảng xếp hạng
        </button>
        <div className="match-review-heading">
          <div>
            <h1 id="match-review-title" ref={title} tabIndex={-1}>
              {practice ? 'Ôn câu sai' : 'Xem lại câu sai'}
            </h1>
            {items.length > 0 && <p>{items.length - wrong.length}/{items.length} câu đúng · {wrong.length - missed} câu sai · {missed} câu chưa trả lời</p>}
          </div>
          {wrong.length > 0 && (
            <div className="match-review-actions">
              {practice
                ? <button className="btn-tactile" onClick={() => setPractice(false)}>Xem danh sách</button>
                : <button className="btn-tactile primary" onClick={() => setPractice(true)}><RotateCcw size={16} /> Làm lại câu sai</button>}
              <button className="btn-tactile" disabled={saving || !deck.questions || allSaved}
                onClick={() => void save(wrong, 'Đã lưu tất cả câu sai vào Bộ thẻ → Ôn lại.')}>
                <Save size={16} /> {allSaved ? 'Đã lưu tất cả câu sai' : saving ? 'Đang lưu…' : 'Lưu tất cả câu sai'}
              </button>
            </div>
          )}
        </div>
        {deck.error && <div className="match-review-actions">
          <p role="alert">{deck.error}</p>
          <button className="btn-tactile" onClick={deck.retry}>Thử lại</button>
        </div>}
        {error && <p role="alert" className="pvp-error">{error}</p>}
        {notice && <p className="match-review-saved" role="status">{notice}</p>}
      </header>

      {wrong.length === 0 ? (
        <div className="pvp-card match-review-empty">
          <Check size={36} />
          <h2>{items.length ? 'Bạn đã đúng tất cả các câu!' : 'Bạn chưa chơi câu nào trong trận này.'}</h2>
          <p>Không có câu sai để ôn lại.</p>
        </div>
      ) : practice ? (
        <QuizReviewPractice questions={wrong} label={q => `Câu ${q.round} trong trận`} />
      ) : wrong.map(q => {
        const saved = savedIds.has(q.savedId);
        const starLabel = saved ? `Đã lưu câu ${q.round} vào bộ Ôn lại` : `Lưu câu ${q.round} vào bộ Ôn lại`;
        return (
          <article className="pvp-card review-item" key={q.round}>
            <div className="review-item-bar">
              <div className="review-item-heading">
                <b>Câu {q.round}{q.section && ` · ${q.section}`}</b>
                <span>{q.choice === null ? 'Chưa trả lời' : 'Trả lời sai'}</span>
              </div>
              <button className="btn-tactile review-star" aria-label={starLabel} aria-pressed={saved} title={starLabel}
                disabled={saving || !deck.questions || saved}
                onClick={() => void save([q], `Đã lưu câu ${q.round} vào Bộ thẻ → Ôn lại.`)}>
                <Star size={21} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />
              </button>
            </div>
            <h2 className="review-question"><QuestionText text={q.question} /></h2>
            <div className="review-options">
              {q.options.map((option, i) => (
                <div key={i} className={i === q.correct ? 'is-correct' : q.choice === i ? 'is-wrong' : ''}>
                  <b>{'ABCD'[i]}</b><span>{option}</span>
                  {i === q.correct && <small>Đáp án đúng</small>}
                  {q.choice === i && <small>Bạn đã chọn</small>}
                </div>
              ))}
            </div>
          </article>
        );
      })}
    </section>
  );
}
