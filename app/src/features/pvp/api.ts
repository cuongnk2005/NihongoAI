import { BASE_URL } from '../../services/apiConfig';

export { BASE_URL };
export interface ReviewItem {
  round: number; type: string; question: string; options: string[]; correct: number;
  choice: number | null; earned: number; section: string;
}
export interface Room {
  code: string; phase: 'WAITING' | 'PLAYING' | 'REVEAL' | 'EXPLANATION' | 'RANKING' | 'FINISHED';
  showExplanations: boolean;
  pausedAt?: number | null;
  mode: 'DUEL' | 'QUIZ'; seconds: number; sourceName: string;
  round: number; total: number; serverTime: number; deadline: number; nextAt: number; you: number;
  players: { id: number; name: string; avatar: string; score: number; answered: boolean; choice: number | null; earned: number; elapsedMs: number | null }[];
  question: { type: 'JAPANESE_TO_VIETNAMESE' | 'VIETNAMESE_TO_JAPANESE' | 'KANJI_TO_HIRAGANA' | 'IMPORTED'; word: string; options: string[]; correct: number | null; explanation: string | null; section: string } | null;
  review: ReviewItem[];
}
export interface Session { token: string; room: Room }
export class RoomRequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}
export async function request<T>(base: string, path: string, token?: string, body?: unknown): Promise<T> {
  const response = await fetch(`${base.replace(/\/$/, '')}/pvp/rooms${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Player-Token': token } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new RoomRequestError(data.message || data.detail || 'Không thể thao tác với phòng. Kiểm tra mã phòng và kết nối.', response.status);
  }
  return response.json();
}
