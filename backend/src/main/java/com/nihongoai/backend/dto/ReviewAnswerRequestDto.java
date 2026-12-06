package com.nihongoai.backend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ReviewAnswerRequestDto(
        Long cardId,
        @Size(max = 200) String deckName,
        @Size(max = 300) String word,
        @Size(max = 300) String reading,
        @Size(max = 500) String meaningVi,
        @Size(max = 20) String jlptLevel,
        @NotBlank @Pattern(regexp = "(?i)AGAIN|HARD|GOOD|EASY") String rating,
        @Min(0) @Max(86_400_000) Long durationMs
) {}
