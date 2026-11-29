package com.nihongoai.backend.service;

import com.nihongoai.backend.dto.DashboardSummaryDto;
import com.nihongoai.backend.dto.HeatmapDayDto;
import com.nihongoai.backend.dto.RatingDistributionDto;
import com.nihongoai.backend.dto.StatisticsDetailDto;
import com.nihongoai.backend.repository.*;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class DashboardStatisticsService {

    private final ReviewStateRepository reviewStateRepository;
    private final ReviewLogRepository reviewLogRepository;
    private final GrammarReviewStateRepository grammarReviewStateRepository;
    private final GrammarReviewLogRepository grammarReviewLogRepository;
    private final VocabularyRepository vocabularyRepository;
    private final GrammarRepository grammarRepository;
    private final StatisticsRepository statisticsRepository;
    private final StatisticsService statisticsService;

    public DashboardStatisticsService(
            ReviewStateRepository reviewStateRepository,
            ReviewLogRepository reviewLogRepository,
            GrammarReviewStateRepository grammarReviewStateRepository,
            GrammarReviewLogRepository grammarReviewLogRepository,
            VocabularyRepository vocabularyRepository,
            GrammarRepository grammarRepository,
            StatisticsRepository statisticsRepository,
            StatisticsService statisticsService
    ) {
        this.reviewStateRepository = reviewStateRepository;
        this.reviewLogRepository = reviewLogRepository;
        this.grammarReviewStateRepository = grammarReviewStateRepository;
        this.grammarReviewLogRepository = grammarReviewLogRepository;
        this.vocabularyRepository = vocabularyRepository;
        this.grammarRepository = grammarRepository;
        this.statisticsRepository = statisticsRepository;
        this.statisticsService = statisticsService;
    }

    public DashboardSummaryDto getDashboardSummary() {
        LocalDateTime now = LocalDateTime.now();
        long dueCards = reviewStateRepository.countDueCards(now) + grammarReviewStateRepository.countDueGrammars(now);
        long vocabCount = vocabularyRepository.count();
        long grammarCount = grammarRepository.count();
        long totalReviews = reviewLogRepository.count()
                + grammarReviewLogRepository.count()
                + statisticsRepository.countStudyActivities();
        long newCards = reviewStateRepository.countNewCards();
        long learningCards = reviewStateRepository.countLearningCards();

        return new DashboardSummaryDto(dueCards, vocabCount, grammarCount, totalReviews, newCards, learningCards);
    }

    public StatisticsDetailDto getStatisticsDetail() {
        StatisticsService.Summary summary = statisticsService.summary();
        Map<String, Long> ratings = summary.ratings();
        long again = ratings.getOrDefault("AGAIN", 0L);
        long hard = ratings.getOrDefault("HARD", 0L);
        long good = ratings.getOrDefault("GOOD", 0L);
        long easy = ratings.getOrDefault("EASY", 0L);
        long totalRatings = again + hard + good + easy;

        RatingDistributionDto distribution = new RatingDistributionDto(
                again, totalRatings == 0 ? 0.0 : Math.round((double) again / totalRatings * 1000.0) / 10.0,
                hard, totalRatings == 0 ? 0.0 : Math.round((double) hard / totalRatings * 1000.0) / 10.0,
                good, totalRatings == 0 ? 0.0 : Math.round((double) good / totalRatings * 1000.0) / 10.0,
                easy, totalRatings == 0 ? 0.0 : Math.round((double) easy / totalRatings * 1000.0) / 10.0
        );

        List<HeatmapDayDto> heatmap = new ArrayList<>(summary.days().size());
        for (int i = 0; i < summary.days().size(); i++) {
            StatisticsService.Day day = summary.days().get(i);
            heatmap.add(new HeatmapDayDto(i + 1, day.date().toString(), day.count()));
        }

        double retentionRate = summary.retentionPercent() == null
                ? 100.0
                : Math.round(summary.retentionPercent() * 10.0) / 10.0;
        double averageSeconds = summary.averageSeconds() == null
                ? 0.0
                : Math.round(summary.averageSeconds() * 10.0) / 10.0;

        return new StatisticsDetailDto(
                summary.todayReviews(),
                retentionRate,
                summary.streakDays(),
                averageSeconds,
                heatmap,
                distribution
        );
    }
}
