package com.nihongoai.backend.controller;

import com.nihongoai.backend.dto.CardReviewStateDto;
import com.nihongoai.backend.dto.ReviewAnswerRequestDto;
import com.nihongoai.backend.dto.ReviewAnswerResponseDto;
import com.nihongoai.backend.entity.CardEntity;
import com.nihongoai.backend.service.ReviewService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reviews")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping("/queue")
    public ResponseEntity<List<CardEntity>> getReviewQueue() {
        return ResponseEntity.ok(reviewService.getDueCards());
    }

    @GetMapping("/states")
    public ResponseEntity<List<CardReviewStateDto>> getDeckReviewStates(@RequestParam String deckName) {
        return ResponseEntity.ok(reviewService.getDeckReviewStates(deckName));
    }

    @PostMapping("/answer")
    public ResponseEntity<ReviewAnswerResponseDto> answerReview(@Valid @RequestBody ReviewAnswerRequestDto request) {
        return ResponseEntity.ok(reviewService.processAnswer(request));
    }

    @PostMapping("/undo")
    public ResponseEntity<Map<String, Object>> undoReview(@RequestBody Map<String, Object> body) {
        Long cardId = Long.valueOf(body.get("cardId").toString());
        boolean success = reviewService.undoLastReview(cardId);
        return ResponseEntity.ok(Map.of("success", success));
    }
}
