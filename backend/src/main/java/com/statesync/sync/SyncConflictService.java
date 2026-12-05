package com.statesync.sync;

import com.statesync.auth.User;
import com.statesync.auth.UserRepository;
import com.statesync.common.ResourceNotFoundException;
import com.statesync.state.WorkspaceState;
import com.statesync.state.WorkspaceStatePayload;
import com.statesync.state.WorkspaceStateRepository;
import com.statesync.sync.dto.ConflictResponse;
import com.statesync.sync.dto.ResolveConflictRequest;
import com.statesync.sync.dto.StateSnapshotPayload;
import com.statesync.workspace.Workspace;
import com.statesync.workspace.WorkspaceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Records, lists, and resolves workspace-state sync conflicts.
 */
@Service
public class SyncConflictService {

    private final SyncConflictRepository conflictRepository;
    private final WorkspaceRepository workspaceRepository;
    private final UserRepository userRepository;
    private final WorkspaceStateRepository stateRepository;

    public SyncConflictService(
            SyncConflictRepository conflictRepository,
            WorkspaceRepository workspaceRepository,
            UserRepository userRepository,
            WorkspaceStateRepository stateRepository) {
        this.conflictRepository = conflictRepository;
        this.workspaceRepository = workspaceRepository;
        this.userRepository = userRepository;
        this.stateRepository = stateRepository;
    }

    /**
     * Persists (or refreshes) an OPEN conflict in its own transaction so it survives
     * the rollback of the outer save transaction that then surfaces a 409.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public ConflictResponse recordConflict(
            UUID workspaceId,
            UUID userId,
            UUID deviceId,
            Long baseVersion,
            Long serverVersion,
            StateSnapshotPayload clientPayload,
            StateSnapshotPayload serverPayload) {
        Workspace workspace = workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> new ResourceNotFoundException("Workspace not found"));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found"));

        SyncConflict conflict = conflictRepository
                .findFirstByWorkspaceIdAndUserIdAndStatus(workspaceId, userId, SyncConflict.STATUS_OPEN)
                .map(existing -> {
                    existing.refresh(deviceId, baseVersion, serverVersion, clientPayload, serverPayload);
                    return existing;
                })
                .orElseGet(() -> conflictRepository.save(new SyncConflict(
                        workspace, user, deviceId, baseVersion, serverVersion, clientPayload, serverPayload)));

        return toResponse(conflict, null);
    }

    @Transactional(readOnly = true)
    public List<ConflictResponse> listOpen(UUID userId) {
        return conflictRepository
                .findAllByUserIdAndStatusOrderByCreatedAtDesc(userId, SyncConflict.STATUS_OPEN)
                .stream()
                .map(conflict -> toResponse(conflict, null))
                .toList();
    }

    @Transactional
    public ConflictResponse resolve(UUID userId, UUID conflictId, ResolveConflictRequest request) {
        SyncConflict conflict = conflictRepository.findByIdAndUserId(conflictId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Conflict not found"));

        if (!SyncConflict.STATUS_OPEN.equals(conflict.getStatus())) {
            throw new IllegalArgumentException("Conflict has already been resolved");
        }

        Long resolvedVersion;
        String resolvedStage;
        if (SyncConflict.RESOLUTION_KEEP_LOCAL.equals(request.resolution())) {
            resolvedVersion = applyClientPayload(conflict);
            resolvedStage = conflict.getClientPayload().getWorkflowStage();
        } else {
            resolvedVersion = conflict.getServerVersion();
            resolvedStage = conflict.getServerPayload().getWorkflowStage();
        }

        conflict.getWorkspace().updateProgress(resolvedStage, resolvedVersion);

        conflict.resolve(request.resolution());
        return toResponse(conflict, resolvedVersion);
    }

    private Long applyClientPayload(SyncConflict conflict) {
        WorkspaceState state = stateRepository
                .findForUpdateByWorkspaceIdAndUserId(
                        conflict.getWorkspace().getId(), conflict.getUser().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Workspace state not found"));

        StateSnapshotPayload client = conflict.getClientPayload();
        long newVersion = Math.max(conflict.getServerVersion(), state.getVersion()) + 1;
        state.applyClientPayload(
                client.getSelectedTab(),
                client.getScrollY(),
                new WorkspaceStatePayload(client.getContent(), client.getWorkflowStage()),
                conflict.getDeviceId(),
                newVersion);
        stateRepository.save(state);
        return newVersion;
    }

    private ConflictResponse toResponse(SyncConflict conflict, Long resolvedVersion) {
        return new ConflictResponse(
                conflict.getId(),
                conflict.getWorkspace().getId(),
                conflict.getBaseVersion(),
                conflict.getServerVersion(),
                conflict.getClientPayload(),
                conflict.getServerPayload(),
                conflict.getStatus(),
                conflict.getResolutionStrategy(),
                conflict.getCreatedAt(),
                conflict.getResolvedAt(),
                resolvedVersion);
    }
}
