package com.nihongoai.backend.dto;

import java.time.LocalDateTime;

public record ReviewAnswerResponseDto(
        Long cardId,
        String state,
        double stability,
        double difficulty,
        int reps,
        int lapses,
        int scheduledDays,
        LocalDateTime nextDue
) {}
