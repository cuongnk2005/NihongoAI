package com.nihongoai.backend.anki;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class AnkiDelimitedCodecTest {

    @Test
    void roundTripCsvPreservesJapaneseVietnameseQuotesCommasEmptyAndMultilineFields() {
        List<List<String>> original = List.of(
                List.of("Kanji", "Hiragana", "Ý nghĩa", "Nghĩa Hán Việt", "Ví dụ", "Dịch ví dụ"),
                List.of("電車", "でんしゃ", "tàu điện, xe điện", "ĐIỆN XA", "毎日電車で会社へ行きます。", "Mỗi ngày tôi đi làm bằng tàu điện."),
                List.of("約束", "やくそく", "lời \"hứa\", cuộc hẹn", "", "友達と\n約束があります。", "Tôi có hẹn\nvới bạn bè.")
        );

        String csv = AnkiDelimitedCodec.serialize(original, ',', true, false);
        assertTrue(csv.startsWith(AnkiDelimitedCodec.UTF8_BOM));

        AnkiDelimitedCodec.ParseResult parsed = AnkiDelimitedCodec.parse(csv, null);
        assertEquals(',', parsed.detectedDelimiter());
        assertEquals(original, parsed.rows());
    }

    @Test
    void roundTripTsvWithAnkiHeadersPreservesUnicodeAndSkipsDirectives() {
        List<List<String>> original = List.of(
                List.of("図書館", "としょかん", "thư viện", "ĐỒ THƯ QUÁN"),
                List.of("経験", "けいけん", "kinh nghiệm, trải nghiệm", "KINH NGHIỆM")
        );

        String tsv = AnkiDelimitedCodec.serialize(original, '\t', false, true);
        assertTrue(tsv.startsWith("#separator:tab"));

        AnkiDelimitedCodec.ParseResult parsed = AnkiDelimitedCodec.parse(tsv, null);
        assertEquals('\t', parsed.detectedDelimiter());
        assertEquals(2, parsed.skippedCommentLines());
        assertEquals(original, parsed.rows());
    }

    @Test
    void detectsSemicolonDelimiterAndIgnoresBlankLines() {
        String input = "\uFEFF# Anki export\n食べる;たべる;ăn\n\n見る;みる;nhìn, xem\n";
        AnkiDelimitedCodec.ParseResult parsed = AnkiDelimitedCodec.parse(input, null);

        assertEquals(';', parsed.detectedDelimiter());
        assertEquals(1, parsed.skippedCommentLines());
        assertEquals(2, parsed.rows().size());
        assertEquals(List.of("見る", "みる", "nhìn, xem"), parsed.rows().get(1));
    }
}
