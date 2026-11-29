package com.nihongoai.backend.service;

import com.nihongoai.backend.repository.CultivationRepository;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class CultivationServiceTest {

    @Test
    void addsDurationAndSyncsWithoutLosingProgress() {
        var source = new SingleConnectionDataSource("jdbc:sqlite::memory:", true);
        try {
            var jdbc = new JdbcTemplate(source);
            jdbc.execute("""
                CREATE TABLE cultivation_progress (
                    activity TEXT PRIMARY KEY CHECK(activity IN ('review', 'practice', 'kaiwa', 'grammar', 'pvp')),
                    duration_ms INTEGER NOT NULL DEFAULT 0 CHECK(duration_ms >= 0),
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
                """);

            var repository = new CultivationRepository(jdbc);
            var service = new CultivationService(repository);

            Map<String, Long> initial = service.getProgress();
            assertEquals(0L, initial.get("review"));
            assertEquals(0L, initial.get("grammar"));
            assertEquals(0L, initial.get("pvp"));

            // Add durations across activities
            service.addDuration("review", 60_000L);
            service.addDuration("grammar", 120_000L);
            Map<String, Long> afterAdd = service.addDuration("pvp", 30_000L);
            assertEquals(60_000L, afterAdd.get("review"));
            assertEquals(120_000L, afterAdd.get("grammar"));
            assertEquals(30_000L, afterAdd.get("pvp"));

            // Sync with higher client value upgrades DB; lower client value never overwrites DB
            Map<String, Long> synced = service.syncProgress(Map.of(
                    "review", 180_000L,
                    "grammar", 10_000L,
                    "kaiwa", 90_000L
            ));
            assertEquals(180_000L, synced.get("review"));
            assertEquals(120_000L, synced.get("grammar"));
            assertEquals(90_000L, synced.get("kaiwa"));
            assertEquals(30_000L, synced.get("pvp"));

            // Invalid activity throws IllegalArgumentException
            assertThrows(IllegalArgumentException.class, () -> service.addDuration("unknown", 1000L));
        } finally {
            source.destroy();
        }
    }
}
