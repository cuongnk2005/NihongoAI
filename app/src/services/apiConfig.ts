import { Vocabulary, Grammar, PracticeQuestion, EvaluationResult, DashboardSummary, StatisticsDetail } from '../types';
import { getNextLocalQuestion, evaluateLocally } from '../features/practice/localPracticeEngine';

export let BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8088/api';
export function setBackendBaseUrl(url: string) {
  if (url && url.trim()) {
    BASE_URL = url.trim().replace(/\/+$/, '');
  }
}
export { evaluateLocally };

export const api = {
  // Vocabulary APIs
  getVocabularies: async (): Promise<Vocabulary[]> => {
    try {
      const res = await fetch(`${BASE_URL}/vocabularies`);
      if (!res.ok) return [];
      return await res.json();
    } catch {
      return [
        { id: 1, word: '映画', reading: 'えいが', meaningVi: 'Bộ phim', jlptLevel: 'N4', partOfSpeech: 'Danh từ' },
        { id: 2, word: '見る', reading: 'みる', meaningVi: 'Xem / Nhìn', jlptLevel: 'N5', partOfSpeech: 'Động từ nhóm 2' },
        { id: 3, word: '友達', reading: 'ともだち', meaningVi: 'Bạn bè', jlptLevel: 'N5', partOfSpeech: 'Danh từ' }
      ];
    }
  },

  createVocabulary: async (vocab: Vocabulary): Promise<Vocabulary> => {
    const res = await fetch(`${BASE_URL}/vocabularies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(vocab)
    });
    return await res.json();
  },

  deleteVocabulary: async (id: number): Promise<void> => {
    await fetch(`${BASE_URL}/vocabularies/${id}`, {
      method: 'DELETE'
    });
  },

  // Grammar APIs
  getGrammars: async (): Promise<Grammar[]> => {
    try {
      const res = await fetch(`${BASE_URL}/grammars`);
      if (!res.ok) return [];
      return await res.json();
    } catch {
      return [
        { id: 1, pattern: '～たことがある', meaningVi: 'Đã từng làm gì', structure: 'V-た + ことがある', jlptLevel: 'N4' },
        { id: 2, pattern: '～つもりです', meaningVi: 'Dự định làm gì', structure: 'V-plain + つもりです', jlptLevel: 'N4' }
      ];
    }
  },

  createGrammar: async (grammar: Partial<Grammar>): Promise<Grammar> => {
    try {
      const res = await fetch(`${BASE_URL}/grammars`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(grammar)
      });
      return await res.json();
    } catch {
      return { id: Date.now(), pattern: grammar.pattern || '', meaningVi: grammar.meaningVi || '', structure: grammar.structure || '', jlptLevel: grammar.jlptLevel || 'N4' };
    }
  },

  deleteGrammar: async (id: number): Promise<void> => {
    try {
      await fetch(`${BASE_URL}/grammars/${id}`, {
        method: 'DELETE'
      });
    } catch {
      console.log('Deleted offline grammar', id);
    }
  },

  // Practice APIs
  generatePractice: async (level: string = 'N4', currentSentenceVi?: string): Promise<PracticeQuestion> => {
    try {
      const res = await fetch(`${BASE_URL}/practice/generate?level=${level}`, { method: 'POST' });
      if (res.ok) {
        const data: PracticeQuestion = await res.json();
        const isLegacyBrokenMock =
          data.sentenceVi.includes('bộ phim') &&
          data.targetVocabulary.some((v) => v.includes('ç´„æŸ'));
        const isDuplicate = currentSentenceVi && data.sentenceVi === currentSentenceVi;
        if (!isLegacyBrokenMock && !isDuplicate) {
          return data;
        }
      }
    } catch {
      // Fallback to curated local bank
    }
    return getNextLocalQuestion(level, currentSentenceVi);
  },

  evaluatePractice: async (userAnswer: string, question: PracticeQuestion): Promise<EvaluationResult> => {
    try {
      const res = await fetch(`${BASE_URL}/practice/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentenceVi: question.sentenceVi,
          exampleAnswerJa: question.exampleAnswerJa,
          userAnswer,
          targetVocabulary: question.targetVocabulary,
          targetGrammar: question.targetGrammar,
          difficulty: question.difficulty
        })
      });
      if (res.ok) {
        const data: EvaluationResult = await res.json();
        if (data.grammarErrors !== undefined) {
          return data;
        }
      }
    } catch {
      // Fallback to local linguistic evaluator
    }
    return evaluateLocally(userAnswer, question);
  },

  // Kaiwa APIs
  sendKaiwaMessage: async (userMessage: string, level: string = 'N4'): Promise<{ aiReply: string; correctionVi?: string }> => {
    try {
      const res = await fetch(`${BASE_URL}/kaiwa/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userMessage, level })
      });
      if (res.ok) return await res.json();
    } catch {
      // Fallback response
    }
    return {
      aiReply: '京都へ行ったことがありますか。とてもきれいな街ですよ。',
      correctionVi: 'Câu của bạn khá tốt! AI gợi ý tự nhiên hơn: 「～へ行ったことがありますか」 sử dụng từ vựng đã học 京都.'
    };
  },

  // Settings APIs
  getSettings: async (): Promise<Record<string, string>> => {
    try {
      const res = await fetch(`${BASE_URL}/settings`);
      if (!res.ok) return {};
      const list: Array<{ settingKey: string; settingValue: string }> = await res.json();
      const map: Record<string, string> = {};
      list.forEach((item) => {
        map[item.settingKey] = item.settingValue;
      });
      return map;
    } catch {
      return {};
    }
  },

  saveSetting: async (key: string, value: string): Promise<void> => {
    try {
      await fetch(`${BASE_URL}/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value })
      });
    } catch (e) {
      console.warn('Failed to save setting to backend:', e);
    }
  },

  // AI Kanji & Word Lookup
  lookupKanjiAi: async (word: string): Promise<{
    word: string;
    reading: string;
    sinoVietnamese: string;
    meaningVi: string;
    jlptLevel?: string;
    kanjiList?: Array<{ charStr?: string; char?: string; sino: string; meaning: string }>;
  } | null> => {
    try {
      const res = await fetch(`${BASE_URL}/practice/lookup-kanji?word=${encodeURIComponent(word)}`);
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.warn('AI Kanji lookup failed:', e);
    }
    return null;
  },

  // Grammar Anki SRS APIs
  getGrammarStudySession: async (level: string = 'ALL', limit: number = 5): Promise<any[]> => {
    try {
      const res = await fetch(`${BASE_URL}/grammars/study-session?level=${encodeURIComponent(level)}&limit=${limit}`);
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('Failed to load grammar study session:', e);
    }
    return [];
  },

  submitGrammarReview: async (id: number, rating: string, durationMs?: number): Promise<any> => {
    try {
      const res = await fetch(`${BASE_URL}/grammars/${id}/review?rating=${encodeURIComponent(rating)}${durationMs === undefined ? '' : `&durationMs=${Math.round(durationMs)}`}`, {
        method: 'POST'
      });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('Failed to submit grammar review:', e);
    }
    return null;
  },

  // Bulk Vocabulary and Deck Sync APIs
  bulkImportVocabularies: async (
    items: {
      word: string;
      reading?: string;
      meaningVi: string;
      meaningEn?: string;
      partOfSpeech?: string;
      jlptLevel?: string;
      exampleJa?: string;
      exampleVi?: string;
    }[],
    overwriteExisting: boolean = false
  ): Promise<{ total: number; inserted: number; updated: number; skipped: number; message: string }> => {
    try {
      const res = await fetch(`${BASE_URL}/vocabularies/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, overwriteExisting })
      });
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.warn('Bulk import vocabulary failed:', e);
    }
    return { total: items.length, inserted: items.length, updated: 0, skipped: 0, message: 'Đã lưu cục bộ' };
  },

  syncDeckToBackend: async (deck: {
    name: string;
    description?: string;
    cards: {
      word: string;
      reading?: string;
      meaningVi?: string;
      jlptLevel?: string;
      partOfSpeech?: string;
      exampleSentenceJa?: string;
      exampleSentenceVi?: string;
    }[];
  }): Promise<{ deckId: number; name: string; newCardsInserted: number; message: string } | null> => {
    try {
      const cards = deck.cards.map(c => ({
        word: c.word,
        reading: c.reading || '',
        meaningVi: c.meaningVi || '',
        jlptLevel: c.jlptLevel || 'N5',
        partOfSpeech: c.partOfSpeech,
        exampleJa: c.exampleSentenceJa,
        exampleVi: c.exampleSentenceVi
      }));
      const res = await fetch(`${BASE_URL}/decks/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: deck.name, description: deck.description || '', cards })
      });
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.warn('Sync deck to backend failed:', e);
    }
    return null;
  },

  // Dashboard & Statistics APIs
  getDashboardSummary: async (): Promise<DashboardSummary | null> => {
    try {
      const res = await fetch(`${BASE_URL}/statistics/dashboard`);
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('Failed to load dashboard summary:', e);
    }
    return null;
  },

  getStatisticsDetail: async (): Promise<StatisticsDetail | null> => {
    try {
      const res = await fetch(`${BASE_URL}/statistics/detail`);
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('Failed to load statistics detail:', e);
    }
    return null;
  }
};
