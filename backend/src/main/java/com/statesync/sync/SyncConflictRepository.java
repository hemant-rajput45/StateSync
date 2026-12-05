package com.statesync.sync;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SyncConflictRepository extends JpaRepository<SyncConflict, UUID> {

    Optional<SyncConflict> findByIdAndUserId(UUID id, UUID userId);

    List<SyncConflict> findAllByUserIdAndStatusOrderByCreatedAtDesc(UUID userId, String status);

    Optional<SyncConflict> findFirstByWorkspaceIdAndUserIdAndStatus(
            UUID workspaceId, UUID userId, String status);
}