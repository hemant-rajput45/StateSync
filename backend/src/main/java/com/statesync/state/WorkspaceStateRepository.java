package com.statesync.state;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface WorkspaceStateRepository extends JpaRepository<WorkspaceState, UUID> {

    @Query("SELECT new com.statesync.analytics.ServerAnalyticsSummary(COUNT(s), COALESCE(SUM(s.version), 0), MAX(s.capturedAt)) FROM WorkspaceState s WHERE s.user.id = :userId")
    com.statesync.analytics.ServerAnalyticsSummary getSummaryForUser(@Param("userId") UUID userId);

    Optional<WorkspaceState> findFirstByWorkspaceIdAndUserIdOrderByCapturedAtDesc(
            UUID workspaceId, UUID userId);

    /**
     * Locks the single active state row for a workspace and user so that concurrent
     * saves are serialized and optimistic version checks are race-free.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM WorkspaceState s WHERE s.workspace.id = :workspaceId AND s.user.id = :userId")
    Optional<WorkspaceState> findForUpdateByWorkspaceIdAndUserId(
            @Param("workspaceId") UUID workspaceId,
            @Param("userId") UUID userId);
}
