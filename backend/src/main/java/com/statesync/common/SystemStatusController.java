package com.statesync.common;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

/**
 * Lightweight system verification endpoint for foundation health checks.
 */
@RestController
@RequestMapping("/api/v1/system")
public class SystemStatusController {

    @GetMapping("/status")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getStatus() {
        Map<String, Object> payload = Map.of(
                "service", "statesync-backend",
                "status", "UP",
                "architecture", "modular-monolith",
                "checkedAt", Instant.now().toString()
        );
        return ResponseEntity.ok(ApiResponse.ok("StateSync API is operational", payload));
    }
}
