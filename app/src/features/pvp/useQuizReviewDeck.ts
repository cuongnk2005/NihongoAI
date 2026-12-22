import { useEffect, useState } from 'react';
import type { ReviewItem } from './api';

export type QuizReviewQuestion = Pick<ReviewItem, 'question' | 'options' | 'correct'>;
type SavedQuestion = QuizReviewQuestion & { id: string };

export function quizReviewQuestionId(question: QuizReviewQuestion): string {
  const options = question.options.map(option => option.trim().normalize('NFC'));
  const correct = options[question.correct];
  return JSON.stringify([question.question.trim().normalize('NFC'), correct, options.sort()]);
}

async function loadQuizReviewDeck(additions: QuizReviewQuestion[] = []): Promise<SavedQuestion[]> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('nihongoai-quiz-review', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('questions', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Không mở được bộ Ôn lại.'));
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('questions', additions.length ? 'readwrite' : 'readonly');
      const store = tx.objectStore('questions');
      const request = store.getAll();
      const added: SavedQuestion[] = [];
      request.onsuccess = () => {
        const existing = new Set((request.result as SavedQuestion[]).map(question => question.id));
        for (const { question, options, correct } of additions) {
          const id = quizReviewQuestionId({ question, options, correct });
          if (existing.has(id)) continue;
          const saved = { id, question, options, correct };
          store.add(saved);
          existing.add(id);
          added.push(saved);
        }
      };
      tx.oncomplete = () => resolve([...(request.result as SavedQuestion[]), ...added]);
      tx.onabort = () => reject(new Error(additions.length ? 'Không lưu được câu hỏi vào bộ Ôn lại.' : 'Không đọc được bộ Ôn lại.'));
    });
  } finally {
    db.close();
  }
}

export function useQuizReviewDeck() {
  const [questions, setQuestions] = useState<SavedQuestion[] | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let disposed = false;
    setError('');
    void loadQuizReviewDeck().then(items => {
      if (!disposed) setQuestions(items);
    }).catch(() => {
      if (!disposed) setError('Không tải được bộ Ôn lại. Hãy thử lại.');
    });
    return () => { disposed = true; };
  }, [revision]);

  async function save(items: QuizReviewQuestion[]) {
    setQuestions(await loadQuizReviewDeck(items));
  }

  return { questions, error, save, retry: () => setRevision(n => n + 1) };
}
