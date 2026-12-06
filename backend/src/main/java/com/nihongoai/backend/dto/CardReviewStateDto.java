package com.nihongoai.backend.dto;

import java.time.LocalDateTime;

public record CardReviewStateDto(
        Long cardId,
        String frontContent,
        String state,
        double stability,
        double difficulty,
        int reps,
        int lapses,
        LocalDateTime due,
        LocalDateTime lastReview
) {}
