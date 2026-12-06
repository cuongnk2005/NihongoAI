import { describe, it, expect } from 'vitest';
import { applyAnkiRating, getButtonIntervals, resolveCardState } from './ankiScheduler';
import { Flashcard } from '../types';

const makeNewCard = (): Flashcard => ({
  id: 1,
  word: '食べる',
  reading: 'たべる',
  meaningVi: 'ăn',
  reps: 0,
  intervalDays: 0
});

describe('ankiScheduler', () => {
  it('resolves new, learning, and review states accurately', () => {
    expect(resolveCardState(makeNewCard())).toBe('new');
    expect(resolveCardState({ ...makeNewCard(), reps: 1, intervalDays: 0 })).toBe('learning');
    expect(resolveCardState({ ...makeNewCard(), reps: 3, intervalDays: 4 })).toBe('review');
  });

  it('keeps a new card in learning queue on AGAIN/GOOD and graduates immediately on EASY', () => {
    const card = makeNewCard();
    const intervals = getButtonIntervals(card);
    expect(intervals.again).toBeTruthy();
    expect(intervals.easy).toBeTruthy();

    const onAgain = applyAnkiRating(card, 'again');
    expect(onAgain.graduatedForToday).toBe(false);
    expect(onAgain.updatedCard.cardState).toBe('learning');
    expect(onAgain.updatedCard.lapses || 0).toBe(0);

    const onGood = applyAnkiRating(card, 'good');
    expect(onGood.graduatedForToday).toBe(false);
    expect(onGood.updatedCard.cardState).toBe('learning');

    const onEasy = applyAnkiRating(card, 'easy');
    expect(onEasy.graduatedForToday).toBe(true);
    expect(onEasy.updatedCard.cardState).toBe('review');
    expect((onEasy.updatedCard.intervalDays || 0)).toBeGreaterThanOrEqual(1);
  });

  it('expands interval for graduated review cards and relearns on AGAIN', () => {
    const reviewCard: Flashcard = {
      ...makeNewCard(),
      cardState: 'review',
      reps: 4,
      intervalDays: 5,
      stability: 5,
      difficulty: 5
    };

    const onGood = applyAnkiRating(reviewCard, 'good');
    expect(onGood.graduatedForToday).toBe(true);
    expect((onGood.updatedCard.intervalDays || 0)).toBeGreaterThan(5);

    const onAgain = applyAnkiRating(reviewCard, 'again');
    expect(onAgain.graduatedForToday).toBe(false);
    expect(onAgain.updatedCard.cardState).toBe('relearning');
    expect((onAgain.updatedCard.lapses || 0)).toBeGreaterThanOrEqual(1);
  });
});
