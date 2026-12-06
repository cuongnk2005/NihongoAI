package com.nihongoai.backend.service;

import com.nihongoai.backend.dto.ReviewAnswerRequestDto;
import com.nihongoai.backend.dto.ReviewAnswerResponseDto;
import com.nihongoai.backend.entity.CardEntity;
import com.nihongoai.backend.entity.DeckEntity;
import com.nihongoai.backend.entity.NoteEntity;
import com.nihongoai.backend.entity.ReviewLogEntity;
import com.nihongoai.backend.entity.ReviewStateEntity;
import com.nihongoai.backend.repository.CardRepository;
import com.nihongoai.backend.repository.DeckRepository;
import com.nihongoai.backend.repository.NoteRepository;
import com.nihongoai.backend.repository.ReviewLogRepository;
import com.nihongoai.backend.repository.ReviewStateRepository;
import com.nihongoai.backend.srs.FSRSScheduler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ReviewServiceTest {

    private DeckRepository deckRepository;
    private NoteRepository noteRepository;
    private CardRepository cardRepository;
    private ReviewStateRepository reviewStateRepository;
    private ReviewLogRepository reviewLogRepository;
    private ReviewService reviewService;

    @BeforeEach
    void setUp() {
        deckRepository = mock(DeckRepository.class);
        noteRepository = mock(NoteRepository.class);
        cardRepository = mock(CardRepository.class);
        reviewStateRepository = mock(ReviewStateRepository.class);
        reviewLogRepository = mock(ReviewLogRepository.class);
        reviewService = new ReviewService(
                deckRepository,
                noteRepository,
                cardRepository,
                reviewStateRepository,
                reviewLogRepository,
                new FSRSScheduler()
        );
    }

    @Test
    void processAnswerByDeckAndWordCreatesCardAndPersistsDuration() {
        DeckEntity savedDeck = new DeckEntity("N5 Core", "");
        savedDeck.setId(10L);
        when(deckRepository.findByName("N5 Core")).thenReturn(Optional.empty());
        when(deckRepository.save(any(DeckEntity.class))).thenReturn(savedDeck);

        when(cardRepository.findFirstByDeckIdAndFrontContent(10L, "食べる")).thenReturn(Optional.empty());

        NoteEntity savedNote = new NoteEntity();
        savedNote.setId(20L);
        when(noteRepository.save(any(NoteEntity.class))).thenReturn(savedNote);

        CardEntity savedCard = new CardEntity(20L, 10L, "FORWARD", "食べる", "たべる • ăn");
        savedCard.setId(30L);
        when(cardRepository.save(any(CardEntity.class))).thenReturn(savedCard);

        ReviewStateEntity initialState = new ReviewStateEntity(30L);
        when(reviewStateRepository.findByCardId(30L)).thenReturn(Optional.of(initialState));
        when(reviewStateRepository.save(any(ReviewStateEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(reviewLogRepository.save(any(ReviewLogEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        ReviewAnswerRequestDto req = new ReviewAnswerRequestDto(
                null, "N5 Core", "食べる", "たべる", "ăn", "N5", "GOOD", 4200L
        );

        ReviewAnswerResponseDto res = reviewService.processAnswer(req);

        assertEquals(30L, res.cardId());
        assertEquals("LEARNING", res.state());
        assertEquals(1, res.reps());
        assertEquals(0, res.lapses());
        assertTrue(res.stability() > 0);
        assertEquals(0, res.scheduledDays());
        assertNotNull(res.nextDue());

        ArgumentCaptor<ReviewLogEntity> logCaptor = ArgumentCaptor.forClass(ReviewLogEntity.class);
        verify(reviewLogRepository).save(logCaptor.capture());
        assertEquals(30L, logCaptor.getValue().getCardId());
        assertEquals("GOOD", logCaptor.getValue().getRating());
        assertEquals(4200L, logCaptor.getValue().getDurationMs());
    }

    @Test
    void undoLastReviewRestoresStateAndDecrementsLapsesOnAgain() {
        ReviewStateEntity state = new ReviewStateEntity(30L);
        state.setStability(1.2);
        state.setDifficulty(6.8);
        state.setReps(1);
        state.setLapses(1);
        state.setState("LEARNING");

        ReviewLogEntity lastLog = new ReviewLogEntity(30L, "AGAIN", 0.0, 5.0, 0, 1);

        when(reviewLogRepository.findFirstByCardIdOrderByReviewTimeDesc(30L)).thenReturn(Optional.of(lastLog));
        when(reviewStateRepository.findByCardId(30L)).thenReturn(Optional.of(state));
        when(reviewStateRepository.save(any(ReviewStateEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        boolean undone = reviewService.undoLastReview(30L);

        assertTrue(undone);
        assertEquals(0.0, state.getStability());
        assertEquals(5.0, state.getDifficulty());
        assertEquals(0, state.getReps());
        assertEquals(0, state.getLapses());
        assertEquals("NEW", state.getState());
        verify(reviewLogRepository).delete(lastLog);
    }
}
