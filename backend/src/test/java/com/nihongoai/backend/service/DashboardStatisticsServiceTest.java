package com.nihongoai.backend.service;

import com.nihongoai.backend.dto.DashboardSummaryDto;
import com.nihongoai.backend.dto.StatisticsDetailDto;
import com.nihongoai.backend.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class DashboardStatisticsServiceTest {

    private ReviewStateRepository reviewStateRepository;
    private ReviewLogRepository reviewLogRepository;
    private GrammarReviewStateRepository grammarReviewStateRepository;
    private GrammarReviewLogRepository grammarReviewLogRepository;
    private VocabularyRepository vocabularyRepository;
    private GrammarRepository grammarRepository;
    private StatisticsRepository statisticsRepository;

    private DashboardStatisticsService dashboardStatisticsService;

    @BeforeEach
    void setUp() {
        reviewStateRepository = mock(ReviewStateRepository.class);
        reviewLogRepository = mock(ReviewLogRepository.class);
        grammarReviewStateRepository = mock(GrammarReviewStateRepository.class);
        grammarReviewLogRepository = mock(GrammarReviewLogRepository.class);
        vocabularyRepository = mock(VocabularyRepository.class);
        grammarRepository = mock(GrammarRepository.class);
        statisticsRepository = mock(StatisticsRepository.class);

        StatisticsService statisticsService = new StatisticsService(statisticsRepository);
        dashboardStatisticsService = new DashboardStatisticsService(
                reviewStateRepository,
                reviewLogRepository,
                grammarReviewStateRepository,
                grammarReviewLogRepository,
                vocabularyRepository,
                grammarRepository,
                statisticsRepository,
                statisticsService
        );
    }

    @Test
    void testGetDashboardSummaryIncludesStudyActivities() {
        when(reviewStateRepository.countDueCards(any())).thenReturn(5L);
        when(grammarReviewStateRepository.countDueGrammars(any())).thenReturn(2L);
        when(vocabularyRepository.count()).thenReturn(45L);
        when(grammarRepository.count()).thenReturn(15L);
        when(reviewLogRepository.count()).thenReturn(100L);
        when(grammarReviewLogRepository.count()).thenReturn(20L);
        when(statisticsRepository.countStudyActivities()).thenReturn(15L);
        when(reviewStateRepository.countNewCards()).thenReturn(10L);
        when(reviewStateRepository.countLearningCards()).thenReturn(8L);

        DashboardSummaryDto summary = dashboardStatisticsService.getDashboardSummary();

        assertNotNull(summary);
        assertEquals(7L, summary.dueCardsCount());
        assertEquals(45L, summary.vocabularyCount());
        assertEquals(15L, summary.grammarCount());
        assertEquals(135L, summary.totalReviewsCompleted());
        assertEquals(10L, summary.newCardsCount());
        assertEquals(8L, summary.learningCardsCount());
    }

    @Test
    void testGetStatisticsDetailDelegatesToUnifiedStatisticsService() {
        LocalDateTime today = LocalDate.now().atStartOfDay().plusHours(9);
        LocalDateTime yesterday = today.minusDays(1);

        when(statisticsRepository.entries()).thenReturn(List.of(
                new StatisticsRepository.Entry(today, "GOOD", 4000L),
                new StatisticsRepository.Entry(today.plusMinutes(1), "EASY", 6000L),
                new StatisticsRepository.Entry(yesterday, "AGAIN", 5000L)
        ));

        StatisticsDetailDto detail = dashboardStatisticsService.getStatisticsDetail();

        assertNotNull(detail);
        assertEquals(2L, detail.todayReviews());
        assertEquals(66.7, detail.retentionRate());
        assertEquals(2, detail.streakDays());
        assertEquals(5.0, detail.averageSpeedSeconds());
        assertEquals(28, detail.heatmap().size());

        assertEquals(1L, detail.distribution().againCount());
        assertEquals(1L, detail.distribution().goodCount());
        assertEquals(1L, detail.distribution().easyCount());
        assertEquals(0L, detail.distribution().hardCount());
    }
}
