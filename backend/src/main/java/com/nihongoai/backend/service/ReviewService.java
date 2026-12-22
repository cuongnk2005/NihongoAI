package com.nihongoai.backend.service;

import com.nihongoai.backend.dto.CardReviewStateDto;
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
import com.nihongoai.backend.srs.FSRSRating;
import com.nihongoai.backend.srs.FSRSResult;
import com.nihongoai.backend.srs.FSRSScheduler;
import com.nihongoai.backend.srs.FSRSState;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ReviewService {

    private final DeckRepository deckRepository;
    private final NoteRepository noteRepository;
    private final CardRepository cardRepository;
    private final ReviewStateRepository reviewStateRepository;
    private final ReviewLogRepository reviewLogRepository;
    private final FSRSScheduler fsrsScheduler;

    public ReviewService(
            DeckRepository deckRepository,
            NoteRepository noteRepository,
            CardRepository cardRepository,
            ReviewStateRepository reviewStateRepository,
            ReviewLogRepository reviewLogRepository,
            FSRSScheduler fsrsScheduler
    ) {
        this.deckRepository = deckRepository;
        this.noteRepository = noteRepository;
        this.cardRepository = cardRepository;
        this.reviewStateRepository = reviewStateRepository;
        this.reviewLogRepository = reviewLogRepository;
        this.fsrsScheduler = fsrsScheduler;
    }

    public List<CardEntity> getDueCards() {
        List<ReviewStateEntity> dueStates = reviewStateRepository.findDueCards(LocalDateTime.now());
        List<Long> cardIds = dueStates.stream().map(ReviewStateEntity::getCardId).toList();
        return cardRepository.findAllById(cardIds);
    }

    public List<CardReviewStateDto> getDeckReviewStates(String deckName) {
        if (deckName == null || deckName.isBlank()) {
            return List.of();
        }
        Optional<DeckEntity> deckOpt = deckRepository.findByName(deckName.trim());
        if (deckOpt.isEmpty()) {
            return List.of();
        }
        List<CardEntity> cards = cardRepository.findByDeckId(deckOpt.get().getId());
        if (cards.isEmpty()) {
            return List.of();
        }

        Map<Long, ReviewStateEntity> stateByCardId = cards.stream()
                .map(c -> reviewStateRepository.findByCardId(c.getId()).orElse(null))
                .filter(s -> s != null)
                .collect(Collectors.toMap(ReviewStateEntity::getCardId, Function.identity(), (a, b) -> a));

        return cards.stream()
                .map(card -> {
                    ReviewStateEntity state = stateByCardId.get(card.getId());
                    if (state == null) {
                        return new CardReviewStateDto(
                                card.getId(), card.getFrontContent(), "NEW",
                                0.0, 5.0, 0, 0, LocalDateTime.now(), null
                        );
                    }
                    return new CardReviewStateDto(
                            card.getId(),
                            card.getFrontContent(),
                            state.getState(),
                            state.getStability(),
                            state.getDifficulty(),
                            state.getReps(),
                            state.getLapses(),
                            state.getDue(),
                            state.getLastReview()
                    );
                })
                .toList();
    }

    @Transactional
    public ReviewAnswerResponseDto processAnswer(ReviewAnswerRequestDto request) {
        Long resolvedCardId = resolveOrCreateCardId(request);
        FSRSResult result = processAnswer(resolvedCardId, request.rating(), request.durationMs());
        return new ReviewAnswerResponseDto(
                resolvedCardId,
                result.state().name(),
                result.stability(),
                result.difficulty(),
                result.reps(),
                result.lapses(),
                result.scheduledDays(),
                result.nextDue()
        );
    }

    @Transactional
    public FSRSResult processAnswer(Long cardId, String ratingStr) {
        return processAnswer(cardId, ratingStr, null);
    }

    @Transactional
    public FSRSResult processAnswer(Long cardId, String ratingStr, Long durationMs) {
        FSRSRating rating = FSRSRating.fromString(ratingStr);
        LocalDateTime now = LocalDateTime.now();

        ReviewStateEntity stateEntity = reviewStateRepository.findByCardId(cardId)
                .orElseGet(() -> new ReviewStateEntity(cardId));

        double stabilityBefore = stateEntity.getStability();
        double difficultyBefore = stateEntity.getDifficulty();
        FSRSState currentState = FSRSState.valueOf(stateEntity.getState());
        int elapsedDays = stateEntity.getLastReview() == null
                ? 0
                : (int) Math.max(0, ChronoUnit.DAYS.between(stateEntity.getLastReview(), now));

        FSRSResult result = fsrsScheduler.computeNextState(
                stabilityBefore,
                difficultyBefore,
                stateEntity.getReps(),
                stateEntity.getLapses(),
                currentState,
                stateEntity.getLastReview(),
                rating,
                now
        );

        // Update ReviewState
        stateEntity.setStability(result.stability());
        stateEntity.setDifficulty(result.difficulty());
        stateEntity.setReps(result.reps());
        stateEntity.setLapses(result.lapses());
        stateEntity.setState(result.state().name());
        stateEntity.setDue(result.nextDue());
        stateEntity.setLastReview(now);
        reviewStateRepository.save(stateEntity);

        // Append to ReviewLog (Audit trail)
        ReviewLogEntity log = new ReviewLogEntity(
                cardId,
                rating.name(),
                stabilityBefore,
                difficultyBefore,
                elapsedDays,
                result.scheduledDays()
        );
        if (durationMs != null && durationMs >= 0) {
            log.setDurationMs(durationMs);
        }
        reviewLogRepository.save(log);

        return result;
    }

    @Transactional
    public boolean undoLastReview(Long cardId) {
        Optional<ReviewLogEntity> lastLog = reviewLogRepository.findFirstByCardIdOrderByReviewTimeDesc(cardId);
        if (lastLog.isEmpty()) return false;

        ReviewLogEntity log = lastLog.get();
        ReviewStateEntity state = reviewStateRepository.findByCardId(cardId).orElse(null);
        if (state == null) return false;

        state.setStability(log.getStabilityBefore());
        state.setDifficulty(log.getDifficultyBefore());
        int prevReps = Math.max(0, state.getReps() - 1);
        state.setReps(prevReps);
        if ("AGAIN".equalsIgnoreCase(log.getRating())) {
            state.setLapses(Math.max(0, state.getLapses() - 1));
        }
        if (prevReps == 0) {
            state.setState(FSRSState.NEW.name());
        }
        state.setDue(LocalDateTime.now());
        reviewStateRepository.save(state);

        reviewLogRepository.delete(log);
        return true;
    }

    private Long resolveOrCreateCardId(ReviewAnswerRequestDto request) {
        if (request.cardId() != null && cardRepository.existsById(request.cardId())) {
            return request.cardId();
        }
        if (request.word() == null || request.word().isBlank()) {
            if (request.cardId() != null) {
                return request.cardId();
            }
            throw new IllegalArgumentException("Either an existing cardId or word must be provided.");
        }

        String cleanDeckName = (request.deckName() != null && !request.deckName().isBlank())
                ? request.deckName().trim()
                : "Default Deck";
        String cleanWord = request.word().trim();

        DeckEntity deck = deckRepository.findByName(cleanDeckName).orElseGet(() ->
                deckRepository.save(new DeckEntity(cleanDeckName, ""))
        );

        Optional<CardEntity> existingCard = cardRepository.findFirstByDeckIdAndFrontContent(deck.getId(), cleanWord);
        if (existingCard.isPresent()) {
            return existingCard.get().getId();
        }

        NoteEntity note = new NoteEntity();
        note.setDeckId(deck.getId());
        note.setTags(request.jlptLevel() != null && !request.jlptLevel().isBlank() ? request.jlptLevel().trim() : "N5");
        note = noteRepository.save(note);

        String reading = request.reading() != null ? request.reading().trim() : "";
        String meaningVi = request.meaningVi() != null ? request.meaningVi().trim() : "";
        String back = reading.isEmpty() ? meaningVi : (meaningVi.isEmpty() ? reading : reading + " • " + meaningVi);

        CardEntity card = cardRepository.save(new CardEntity(note.getId(), deck.getId(), "FORWARD", cleanWord, back));
        reviewStateRepository.save(new ReviewStateEntity(card.getId()));
        return card.getId();
    }
}
