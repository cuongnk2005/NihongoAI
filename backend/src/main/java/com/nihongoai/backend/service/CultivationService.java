package com.nihongoai.backend.service;

import com.nihongoai.backend.repository.CultivationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.Set;

@Service
public class CultivationService {

    private static final Set<String> VALID_ACTIVITIES = Set.copyOf(CultivationRepository.ACTIVITIES);
    private static final long MAX_SINGLE_DELTA_MS = 3_600_000L; // 1 hour max per tick

    private final CultivationRepository repository;

    public CultivationService(CultivationRepository repository) {
        this.repository = repository;
    }

    public Map<String, Long> getProgress() {
        return repository.findAll();
    }

    @Transactional
    public Map<String, Long> addDuration(String activity, long deltaMs) {
        if (activity == null || !VALID_ACTIVITIES.contains(activity)) {
            throw new IllegalArgumentException("Unsupported cultivation activity: " + activity);
        }
        long clamped = Math.max(0L, Math.min(deltaMs, MAX_SINGLE_DELTA_MS));
        if (clamped > 0) {
            repository.addDuration(activity, clamped);
        }
        return repository.findAll();
    }

    @Transactional
    public Map<String, Long> syncProgress(Map<String, Long> clientProgress) {
        if (clientProgress != null) {
            for (String activity : CultivationRepository.ACTIVITIES) {
                Long value = clientProgress.get(activity);
                if (value != null && value > 0) {
                    repository.syncAtLeast(activity, value);
                }
            }
        }
        return repository.findAll();
    }
}
