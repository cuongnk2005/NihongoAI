CREATE TABLE IF NOT EXISTS cultivation_progress (
    activity TEXT PRIMARY KEY CHECK(activity IN ('review', 'practice', 'kaiwa', 'grammar', 'pvp')),
    duration_ms INTEGER NOT NULL DEFAULT 0 CHECK(duration_ms >= 0),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
