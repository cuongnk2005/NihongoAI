import { describe, it, expect } from 'vitest';
import {
  detectDelimiter,
  parseAnkiCsv,
  sanitizeAnkiField,
  exportCardsToDelimited,
  ExportableCard
} from './csvParser';

describe('csvParser & Anki CSV/TSV round-trip', () => {
  it('detects comma, tab, semicolon, and Anki #separator directives', () => {
    expect(detectDelimiter('a,b,c')).toBe(',');
    expect(detectDelimiter('a\tb\tc')).toBe('\t');
    expect(detectDelimiter('a;b;c')).toBe(';');
    expect(detectDelimiter('\uFEFF#separator:tab\n#html:false\n食べる\tたべる\tăn')).toBe('\t');
  });

  it('strips UTF-8 BOM, handles quotes, commas, and multiline cells', () => {
    const raw =
      '\uFEFFKanji,Hiragana,Ý nghĩa\r\n' +
      '約束,やくそく,"lời ""hứa"", cuộc hẹn"\r\n' +
      '図書館,としょかん,"thư viện\nđể đọc sách"';

    const parsed = parseAnkiCsv(raw, 'auto');
    expect(parsed.detectedDelimiter).toBe(',');
    expect(parsed.rows).toEqual([
      ['Kanji', 'Hiragana', 'Ý nghĩa'],
      ['約束', 'やくそく', 'lời "hứa", cuộc hẹn'],
      ['図書館', 'としょかん', 'thư viện\nđể đọc sách']
    ]);
  });

  it('sanitizes dangerous Anki HTML while preserving Japanese and Vietnamese text', () => {
    const dirty = '<div><b>食べる</b><br><script>alert(1)</script>ăn cơm</div>';
    expect(sanitizeAnkiField(dirty)).toBe('食べる\năn cơm');
  });

  it('round-trips cards cleanly in both CSV (with BOM) and TSV (Anki headers)', () => {
    const cards: ExportableCard[] = [
      {
        word: '電車',
        reading: 'でんしゃ',
        meaningVi: 'tàu điện, xe điện',
        sinoVietnamese: 'ĐIỆN XA',
        exampleSentenceJa: '毎日電車で会社へ行きます。',
        exampleSentenceVi: 'Mỗi ngày tôi đi làm bằng tàu điện.',
        jlptLevel: 'N5'
      },
      {
        word: '約束',
        reading: 'やくそく',
        meaningVi: 'lời "hứa"\ncuộc hẹn',
        sinoVietnamese: 'ƯỚC THÚC',
        exampleSentenceJa: '友達と約束があります。',
        exampleSentenceVi: 'Tôi có cuộc hẹn với bạn.',
        jlptLevel: 'N4'
      }
    ];

    // CSV round-trip
    const csv = exportCardsToDelimited(cards, { format: 'csv', includeBom: true });
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const parsedCsv = parseAnkiCsv(csv, 'auto');
    expect(parsedCsv.rows.length).toBe(3); // header + 2 rows
    expect(parsedCsv.rows[1][0]).toBe('電車');
    expect(parsedCsv.rows[1][2]).toBe('tàu điện, xe điện');
    expect(parsedCsv.rows[2][2]).toBe('lời "hứa"\ncuộc hẹn');

    // TSV round-trip
    const tsv = exportCardsToDelimited(cards, { format: 'tsv', includeAnkiHeaders: true });
    expect(tsv.startsWith('#separator:tab')).toBe(true);
    const parsedTsv = parseAnkiCsv(tsv, 'auto');
    expect(parsedTsv.detectedDelimiter).toBe('\t');
    expect(parsedTsv.skippedCommentLines).toBe(2);
    expect(parsedTsv.rows.length).toBe(3);
    expect(parsedTsv.rows[2][0]).toBe('約束');
    expect(parsedTsv.rows[2][6]).toBe('N4');
  });
});
