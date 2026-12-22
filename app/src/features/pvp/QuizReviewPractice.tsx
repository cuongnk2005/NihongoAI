import { useEffect, useRef, useState } from 'react';
import { QuestionText } from './exams/QuestionText';
import type { QuizReviewQuestion } from './useQuizReviewDeck';

export function QuizReviewPractice<T extends QuizReviewQuestion>({ questions, label }: {
  questions: T[];
  label?: (question: T) => string;
}) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const question = questions[index];

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  function restart() {
    setIndex(0);
    setAnswer(null);
    setScore(0);
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }

  return (
    <article className="pvp-card review-item">
      <div className="review-item-heading">
        <b>Ôn {index + 1}/{questions.length}</b>
        {label && <span>{label(question)}</span>}
      </div>
      <h2 className="review-question" ref={heading} tabIndex={-1}><QuestionText text={question.question} /></h2>
      <div className="review-options">
        {question.options.map((option, i) => (
          <button key={i} disabled={answer !== null}
            className={answer === null ? '' : i === question.correct ? 'is-correct' : answer === i ? 'is-wrong' : ''}
            onClick={() => {
              setAnswer(i);
              if (i === question.correct) setScore(n => n + 1);
            }}>
            <b>{'ABCD'[i]}</b><span>{option}</span>
          </button>
        ))}
      </div>
      {answer !== null && (
        <p className="review-practice-feedback" role="status">
          {answer === question.correct ? 'Chính xác!' : `Chưa đúng. Đáp án: ${'ABCD'[question.correct]} — ${question.options[question.correct]}`}
        </p>
      )}
      <div className="match-review-actions review-practice-actions">
        {index < questions.length - 1 ? (
          <button className="btn-tactile primary" disabled={answer === null} onClick={() => {
            setAnswer(null);
            setIndex(n => n + 1);
          }}>Câu tiếp theo</button>
        ) : answer !== null && (
          <>
            <p role="status">Đã ôn xong: đúng {score}/{questions.length} câu.</p>
            <button className="btn-tactile" onClick={restart}>Ôn lại lần nữa</button>
          </>
        )}
      </div>
    </article>
  );
}
