package com.statesync.sync.dto;

import java.time.Instant;
import java.util.UUID;

public record ConflictResponse(
        UUID id,
        UUID workspaceId,
        Long baseVersion,
        Long serverVersion,
        StateSnapshotPayload clientPayload,
        StateSnapshotPayload serverPayload,
        String status,
        String resolutionStrategy,
        Instant createdAt,
        Instant resolvedAt,
        Long resolvedVersion
) {
}