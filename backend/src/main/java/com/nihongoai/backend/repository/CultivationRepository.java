package com.nihongoai.backend.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Repository
public class CultivationRepository {

    public static final List<String> ACTIVITIES = List.of("review", "practice", "kaiwa", "grammar", "pvp");

    private final JdbcTemplate jdbc;

    public CultivationRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Map<String, Long> findAll() {
        Map<String, Long> result = new LinkedHashMap<>();
        for (String activity : ACTIVITIES) {
            result.put(activity, 0L);
        }
        jdbc.query("SELECT activity, duration_ms FROM cultivation_progress", rs -> {
            String activity = rs.getString("activity");
            long durationMs = rs.getLong("duration_ms");
            if (result.containsKey(activity) && durationMs >= 0) {
                result.put(activity, durationMs);
            }
        });
        return result;
    }

    public void addDuration(String activity, long deltaMs) {
        if (deltaMs <= 0) {
            return;
        }
        jdbc.update("""
            INSERT INTO cultivation_progress(activity, duration_ms, updated_at)
            VALUES(?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(activity) DO UPDATE SET
                duration_ms = duration_ms + excluded.duration_ms,
                updated_at = CURRENT_TIMESTAMP
            """, activity, deltaMs);
    }

    public void syncAtLeast(String activity, long totalMs) {
        if (totalMs <= 0) {
            return;
        }
        jdbc.update("""
            INSERT INTO cultivation_progress(activity, duration_ms, updated_at)
            VALUES(?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(activity) DO UPDATE SET
                duration_ms = CASE
                    WHEN excluded.duration_ms > duration_ms THEN excluded.duration_ms
                    ELSE duration_ms
                END,
                updated_at = CURRENT_TIMESTAMP
            """, activity, totalMs);
    }
}
