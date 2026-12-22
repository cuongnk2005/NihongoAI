package com.nihongoai.backend.anki;

import java.util.ArrayList;
import java.util.List;

/**
 * RFC-4180 compliant CSV / TSV codec for Anki-compatible deck import and export.
 * Preserves UTF-8 Japanese (Kanji, Kana) and Vietnamese diacritics,
 * strips UTF-8 BOM, handles Anki # directives, escaped quotes (""), and multiline cells.
 */
public final class AnkiDelimitedCodec {

    public static final String UTF8_BOM = "\uFEFF";

    private AnkiDelimitedCodec() {}

    public record ParseResult(
            List<List<String>> rows,
            char detectedDelimiter,
            int maxColumns,
            int skippedCommentLines
    ) {}

    public static char detectDelimiter(String rawText) {
        if (rawText == null || rawText.isEmpty()) {
            return ',';
        }
        String clean = stripBom(rawText);
        String[] lines = clean.split("\\r?\\n");

        for (String rawLine : lines) {
            String trimmed = rawLine.trim();
            if (trimmed.isEmpty()) continue;

            if (trimmed.startsWith("#separator:")) {
                String sep = trimmed.substring("#separator:".length()).trim().toLowerCase();
                if (sep.equals("tab") || sep.equals("\\t")) return '\t';
                if (sep.equals("semicolon") || sep.equals(";")) return ';';
                if (sep.equals("comma") || sep.equals(",")) return ',';
            }
            if (trimmed.startsWith("#")) continue;

            boolean inQuotes = false;
            int tabCount = 0;
            int commaCount = 0;
            int semiCount = 0;

            for (int i = 0; i < rawLine.length(); i++) {
                char ch = rawLine.charAt(i);
                if (ch == '"') {
                    if (inQuotes && i + 1 < rawLine.length() && rawLine.charAt(i + 1) == '"') {
                        i++;
                    } else {
                        inQuotes = !inQuotes;
                    }
                } else if (!inQuotes) {
                    if (ch == '\t') tabCount++;
                    else if (ch == ',') commaCount++;
                    else if (ch == ';') semiCount++;
                }
            }

            if (tabCount > commaCount && tabCount >= semiCount && tabCount > 0) return '\t';
            if (semiCount > commaCount && semiCount > tabCount && semiCount > 0) return ';';
            return ',';
        }
        return ',';
    }

    public static ParseResult parse(String rawText, Character forcedDelimiter) {
        String content = stripBom(rawText == null ? "" : rawText);
        char delimiter = forcedDelimiter != null ? forcedDelimiter : detectDelimiter(content);

        List<List<String>> rows = new ArrayList<>();
        List<String> currentRow = new ArrayList<>();
        StringBuilder currentCell = new StringBuilder();
        boolean inQuotes = false;
        int skippedCommentLines = 0;

        int i = 0;
        int len = content.length();

        while (i < len) {
            if (!inQuotes && currentRow.isEmpty() && currentCell.isEmpty() && content.charAt(i) == '#') {
                skippedCommentLines++;
                while (i < len && content.charAt(i) != '\n') {
                    i++;
                }
                if (i < len && content.charAt(i) == '\n') i++;
                continue;
            }

            char ch = content.charAt(i);

            if (inQuotes) {
                if (ch == '"') {
                    if (i + 1 < len && content.charAt(i + 1) == '"') {
                        currentCell.append('"');
                        i += 2;
                    } else {
                        inQuotes = false;
                        i++;
                    }
                } else {
                    currentCell.append(ch);
                    i++;
                }
            } else {
                if (ch == '"' && currentCell.toString().trim().isEmpty()) {
                    currentCell.setLength(0);
                    inQuotes = true;
                    i++;
                } else if (ch == delimiter) {
                    currentRow.add(currentCell.toString().trim());
                    currentCell.setLength(0);
                    i++;
                } else if (ch == '\r' || ch == '\n') {
                    if (ch == '\r' && i + 1 < len && content.charAt(i + 1) == '\n') {
                        i++;
                    }
                    currentRow.add(currentCell.toString().trim());
                    currentCell.setLength(0);
                    if (hasNonEmptyCell(currentRow)) {
                        rows.add(currentRow);
                    }
                    currentRow = new ArrayList<>();
                    i++;
                } else {
                    currentCell.append(ch);
                    i++;
                }
            }
        }

        if (!currentCell.isEmpty() || !currentRow.isEmpty()) {
            currentRow.add(currentCell.toString().trim());
            if (hasNonEmptyCell(currentRow)) {
                rows.add(currentRow);
            }
        }

        int maxColumns = rows.stream().mapToInt(List::size).max().orElse(0);
        return new ParseResult(rows, delimiter, maxColumns, skippedCommentLines);
    }

    public static String serialize(
            List<List<String>> rows,
            char delimiter,
            boolean includeBom,
            boolean includeAnkiHeaders
    ) {
        StringBuilder sb = new StringBuilder();
        if (includeBom) {
            sb.append(UTF8_BOM);
        }
        if (includeAnkiHeaders) {
            String sepName = delimiter == '\t' ? "tab" : (delimiter == ';' ? "semicolon" : "comma");
            sb.append("#separator:").append(sepName).append("\r\n");
            sb.append("#html:false\r\n");
        }
        for (int r = 0; r < rows.size(); r++) {
            List<String> row = rows.get(r);
            for (int c = 0; c < row.size(); c++) {
                if (c > 0) sb.append(delimiter);
                sb.append(escapeField(row.get(c), delimiter));
            }
            if (r + 1 < rows.size()) {
                sb.append("\r\n");
            }
        }
        return sb.toString();
    }

    public static String escapeField(String value, char delimiter) {
        if (value == null || value.isEmpty()) {
            return "";
        }
        boolean needsQuotes = value.indexOf(delimiter) >= 0
                || value.indexOf('"') >= 0
                || value.indexOf('\n') >= 0
                || value.indexOf('\r') >= 0;
        if (!needsQuotes) {
            return value;
        }
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }

    public static String stripBom(String text) {
        if (text != null && text.startsWith(UTF8_BOM)) {
            return text.substring(1);
        }
        return text;
    }

    private static boolean hasNonEmptyCell(List<String> row) {
        for (String cell : row) {
            if (cell != null && !cell.isEmpty()) return true;
        }
        return false;
    }
}
