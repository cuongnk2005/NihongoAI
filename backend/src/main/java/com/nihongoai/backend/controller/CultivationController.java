package com.nihongoai.backend.controller;

import com.nihongoai.backend.service.CultivationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/cultivation")
public class CultivationController {

    private final CultivationService service;

    public CultivationController(CultivationService service) {
        this.service = service;
    }

    public record AddDurationRequest(
            @NotBlank @Pattern(regexp = "review|practice|kaiwa|grammar|pvp") String activity,
            @NotNull @Min(0) @Max(3_600_000) Long deltaMs
    ) {}

    @GetMapping
    public Map<String, Long> getProgress() {
        return service.getProgress();
    }

    @PostMapping("/add")
    public Map<String, Long> addDuration(@Valid @RequestBody AddDurationRequest request) {
        return service.addDuration(request.activity(), request.deltaMs());
    }

    @PostMapping("/sync")
    public Map<String, Long> syncProgress(@RequestBody Map<String, Long> clientProgress) {
        return service.syncProgress(clientProgress);
    }
}
