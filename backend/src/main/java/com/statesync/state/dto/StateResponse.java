package com.statesync.state.dto;

import java.time.Instant;
import java.util.UUID;

public record StateResponse(
        UUID id,
        UUID workspaceId,
        String selectedTab,
        Integer scrollY,
        String content,
        String workflowStage,
        Long version,
        Instant capturedAt
) {
}