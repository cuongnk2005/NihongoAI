import { BASE_URL } from '../../services/apiConfig';
import { AnkiCardState } from '../../types';

export interface CardReviewState {
  cardId: number;
  frontContent: string;
  state: string;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  due: string;
  lastReview: string | null;
}

export interface SubmitFlashcardReviewRequest {
  cardId?: number;
  deckName: string;
  word: string;
  reading?: string;
  meaningVi?: string;
  jlptLevel?: string;
  rating: 'AGAIN' | 'HARD' | 'GOOD' | 'EASY';
  durationMs: number;
}

export interface ReviewAnswerResponse {
  cardId: number;
  state: string;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  scheduledDays: number;
  nextDue: string;
}

export function normalizeCardState(rawState?: string): AnkiCardState {
  const normalized = (rawState || 'new').toLowerCase();
  if (normalized === 'learning' || normalized === 'review' || normalized === 'relearning') {
    return normalized;
  }
  return 'new';
}

export async function getDeckReviewStates(deckName: string): Promise<CardReviewState[]> {
  const response = await fetch(`${BASE_URL}/reviews/states?deckName=${encodeURIComponent(deckName)}`);
  if (!response.ok) {
    throw new Error('Không thể tải trạng thái FSRS của bộ thẻ.');
  }
  return response.json();
}

export async function submitFlashcardReview(
  payload: SubmitFlashcardReviewRequest
): Promise<ReviewAnswerResponse> {
  const response = await fetch(`${BASE_URL}/reviews/answer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      durationMs: Math.min(86_400_000, Math.max(0, Math.round(payload.durationMs)))
    })
  });
  if (!response.ok) {
    throw new Error('Chưa lưu được lượt ôn FSRS. Kiểm tra kết nối backend rồi thử lại.');
  }
  return response.json();
}

export async function undoFlashcardReview(cardId: number): Promise<{ success: boolean }> {
  const response = await fetch(`${BASE_URL}/reviews/undo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cardId })
  });
  if (!response.ok) {
    throw new Error('Chưa hoàn tác được lượt ôn. Vui lòng thử lại.');
  }
  return response.json();
}
