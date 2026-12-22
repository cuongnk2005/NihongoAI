package com.nihongoai.backend.anki;

import com.nihongoai.backend.entity.CardEntity;
import com.nihongoai.backend.entity.DeckEntity;
import com.nihongoai.backend.entity.NoteEntity;
import com.nihongoai.backend.repository.CardRepository;
import com.nihongoai.backend.repository.DeckRepository;
import com.nihongoai.backend.repository.NoteRepository;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/anki")
public class AnkiExportController {

    private final DeckRepository deckRepository;
    private final CardRepository cardRepository;
    private final NoteRepository noteRepository;

    public AnkiExportController(
            DeckRepository deckRepository,
            CardRepository cardRepository,
            NoteRepository noteRepository
    ) {
        this.deckRepository = deckRepository;
        this.cardRepository = cardRepository;
        this.noteRepository = noteRepository;
    }

    @GetMapping("/decks/{deckId}/export")
    public ResponseEntity<byte[]> exportDeck(
            @PathVariable Long deckId,
            @RequestParam(defaultValue = "csv") String format,
            @RequestParam(defaultValue = "true") boolean bom
    ) {
        Optional<DeckEntity> deckOpt = deckRepository.findById(deckId);
        if (deckOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        DeckEntity deck = deckOpt.get();
        List<CardEntity> cards = cardRepository.findByDeckId(deckId);
        List<Long> noteIds = cards.stream().map(CardEntity::getNoteId).distinct().toList();
        Map<Long, NoteEntity> noteMap = noteRepository.findAllById(noteIds).stream()
                .collect(Collectors.toMap(NoteEntity::getId, Function.identity(), (a, b) -> a));

        boolean isTsv = "tsv".equalsIgnoreCase(format);
        char delimiter = isTsv ? '\t' : ',';

        List<List<String>> rows = new ArrayList<>();
        rows.add(List.of("Kanji", "Hiragana", "Ý nghĩa", "Tags"));

        for (CardEntity card : cards) {
            String front = card.getFrontContent() != null ? card.getFrontContent() : "";
            String back = card.getBackContent() != null ? card.getBackContent() : "";
            String reading = "";
            String meaning = back;
            if (back.contains(" • ")) {
                String[] parts = back.split(" • ", 2);
                reading = parts[0].trim();
                meaning = parts[1].trim();
            }
            NoteEntity note = noteMap.get(card.getNoteId());
            String tags = (note != null && note.getTags() != null) ? note.getTags() : "";
            rows.add(List.of(front, reading, meaning, tags));
        }

        String serialized = AnkiDelimitedCodec.serialize(rows, delimiter, bom && !isTsv, isTsv);
        byte[] bytes = serialized.getBytes(StandardCharsets.UTF_8);

        String safeName = deck.getName().replaceAll("[^a-zA-Z0-9\\-_\\p{L} ]", "_").trim();
        if (safeName.isEmpty()) safeName = "nihongoai-deck";
        String extension = isTsv ? "tsv" : "csv";

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(new MediaType(
                "text",
                isTsv ? "tab-separated-values" : "csv",
                StandardCharsets.UTF_8
        ));
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename(safeName + "." + extension, StandardCharsets.UTF_8)
                .build());

        return ResponseEntity.ok().headers(headers).body(bytes);
    }
}
