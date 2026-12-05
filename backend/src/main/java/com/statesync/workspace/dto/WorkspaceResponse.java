package com.statesync.workspace.dto;

import java.time.Instant;
import java.util.UUID;

public record WorkspaceResponse(
        UUID id,
        String name,
        String description,
        String workflowStage,
        Long currentVersion,
        Instant lastActiveAt,
        Instant createdAt,
        Instant updatedAt
) {
}
