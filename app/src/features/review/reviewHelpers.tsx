import React from 'react';
import { Flashcard } from '../../types';

export const defaultCards: Flashcard[] = [
  {
    id: 1,
    word: '食べる',
    reading: 'たべる',
    meaningVi: 'ăn (dùng bữa, dùng cơm)',
    sinoVietnamese: 'THỰC',
    partOfSpeech: 'Động từ nhóm 2',
    jlptLevel: 'N5',
    exampleSentenceJa: '毎朝、パンと卵を食べます。',
    exampleSentenceVi: 'Mỗi sáng tôi đều ăn bánh mì và trứng.',
    intervalDays: 0,
    reps: 0
  },
  {
    id: 2,
    word: '見る',
    reading: 'みる',
    meaningVi: 'nhìn, xem, ngắm',
    sinoVietnamese: 'KIẾN',
    partOfSpeech: 'Động từ nhóm 2',
    jlptLevel: 'N5',
    exampleSentenceJa: '昨日、友達と映画を見ました。',
    exampleSentenceVi: 'Hôm qua tôi đã xem phim với bạn bè.',
    intervalDays: 0,
    reps: 0
  },
  {
    id: 3,
    word: '～たことがある',
    reading: '～たことがある',
    meaningVi: 'đã từng làm gì đó (biểu thị kinh nghiệm)',
    partOfSpeech: 'Mẫu ngữ pháp',
    jlptLevel: 'N4',
    exampleSentenceJa: '日本へ行ったことがありますか。',
    exampleSentenceVi: 'Bạn đã từng đi Nhật Bản bao giờ chưa?',
    intervalDays: 0,
    reps: 0
  },
  {
    id: 4,
    word: '約束',
    reading: 'やくそく',
    meaningVi: 'lời hứa, cuộc hẹn',
    sinoVietnamese: 'ƯỚC THÚC',
    partOfSpeech: 'Danh từ',
    jlptLevel: 'N4',
    exampleSentenceJa: '友達と約束があります。',
    exampleSentenceVi: 'Tôi có một cuộc hẹn với bạn bè.',
    intervalDays: 3,
    reps: 4
  },
  {
    id: 5,
    word: '美しい',
    reading: 'うつくしい',
    meaningVi: 'đẹp đẽ, tuyệt mỹ, thanh khiết',
    sinoVietnamese: 'MỸ',
    partOfSpeech: 'Tính từ đuôi い',
    jlptLevel: 'N3',
    exampleSentenceJa: '富士山の夕焼けは本当に美しいです。',
    exampleSentenceVi: 'Hoàng hôn trên núi Phú Sĩ thực sự rất đẹp.',
    intervalDays: 7,
    reps: 8
  }
];

export const renderClozeFront = (text: string, hint?: string): string => {
  return text.replace(/\{\{c\d+::(.*?)\}\}/g, () => `[${hint || '...'}]`);
};

export const renderClozeBack = (text: string): React.ReactNode => {
  const parts: React.ReactNode[] = [];
  const regex = /\{\{c\d+::(.*?)\}\}/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }
    parts.push(
      <span
        key={match.index}
        style={{
          backgroundColor: '#FEF08A',
          color: '#713F12',
          padding: '2px 8px',
          borderRadius: '4px',
          fontWeight: 700,
          border: '1.5px solid #713F12',
          margin: '0 4px'
        }}
      >
        {match[1]}
      </span>
    );
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }
  return parts;
};

/**
 * Helper to normalize reading/word for answer comparison
 * (strips extra romaji notes like "たべる • taberu" -> "たべる")
 */
export const extractCleanHiragana = (rawReading?: string): string => {
  if (!rawReading) return '';
  return rawReading.split('•')[0].split('(')[0].trim().toLowerCase();
};
