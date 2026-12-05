package com.statesync.state;

import com.statesync.auth.User;
import com.statesync.auth.UserRepository;
import com.statesync.common.ResourceNotFoundException;
import com.statesync.common.StateConflictException;
import com.statesync.state.dto.SaveStateRequest;
import com.statesync.state.dto.StateResponse;
import com.statesync.sync.SyncConflictService;
import com.statesync.sync.dto.ConflictResponse;
import com.statesync.sync.dto.StateSnapshotPayload;
import com.statesync.workspace.Workspace;
import com.statesync.workspace.WorkspaceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * Persists and retrieves the latest restorable workspace state, keeping a single
 * active snapshot per workspace and user.
 */
@Service
public class StateService {

    private final WorkspaceStateRepository stateRepository;
    private final WorkspaceRepository workspaceRepository;
    private final UserRepository userRepository;
    private final SyncConflictService syncConflictService;

    public StateService(
            WorkspaceStateRepository stateRepository,
            WorkspaceRepository workspaceRepository,
            UserRepository userRepository,
            SyncConflictService syncConflictService) {
        this.stateRepository = stateRepository;
        this.workspaceRepository = workspaceRepository;
        this.userRepository = userRepository;
        this.syncConflictService = syncConflictService;
    }

    @Transactional
    public StateResponse saveState(UUID userId, UUID workspaceId, UUID deviceId, SaveStateRequest request) {
        Workspace workspace = workspaceRepository.findByIdAndUserId(workspaceId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Workspace not found"));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found"));

        String selectedTab = normalize(request.selectedTab());
        int scrollY = request.scrollY() == null ? 0 : request.scrollY();
        WorkspaceStatePayload payload = new WorkspaceStatePayload(
                normalizeContent(request.content()),
                normalizeStage(request.workflowStage())
        );

        WorkspaceState state = stateRepository
                .findForUpdateByWorkspaceIdAndUserId(workspaceId, userId)
                .orElse(null);

        if (state == null) {
            WorkspaceState created = new WorkspaceState(
                    workspace,
                    user,
                    deviceId,
                    "/workspaces/" + workspaceId,
                    selectedTab,
                    scrollY,
                    payload,
                    1L
            );
            workspace.touch();
            WorkspaceState saved = stateRepository.save(created);
            workspace.updateProgress(payload.getWorkflowStage(), saved.getVersion());
            return toResponse(saved);
        }

        Long baseVersion = request.baseVersion();
        if (baseVersion == null || baseVersion.equals(state.getVersion())) {
            state.update(selectedTab, scrollY, payload, deviceId);
            workspace.touch();
            WorkspaceState saved = stateRepository.save(state);
            workspace.updateProgress(payload.getWorkflowStage(), saved.getVersion());
            return toResponse(saved);
        }

        StateSnapshotPayload clientSnapshot = new StateSnapshotPayload(
                selectedTab,
                scrollY,
                normalizeContent(request.content()),
                normalizeStage(request.workflowStage()));
        StateSnapshotPayload serverSnapshot = toSnapshot(state);

        ConflictResponse conflict = syncConflictService.recordConflict(
                workspaceId,
                userId,
                deviceId,
                baseVersion,
                state.getVersion(),
                clientSnapshot,
                serverSnapshot);

        throw new StateConflictException(
                "Conflict detected: the server version has advanced beyond your last sync",
                conflict);
    }

    @Transactional
    public StateResponse getLatestState(UUID userId, UUID workspaceId) {
        Workspace workspace = workspaceRepository.findByIdAndUserId(workspaceId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Workspace not found"));
        workspace.touch();

        return stateRepository
                .findFirstByWorkspaceIdAndUserIdOrderByCapturedAtDesc(workspaceId, userId)
                .map(this::toResponse)
                .orElse(null);
    }

    private StateSnapshotPayload toSnapshot(WorkspaceState state) {
        WorkspaceStatePayload payload = state.getStatePayload();
        return new StateSnapshotPayload(
                state.getSelectedTab(),
                state.getScrollY(),
                payload == null ? "" : payload.getContent(),
                payload == null ? "DRAFT" : payload.getWorkflowStage());
    }

    private StateResponse toResponse(WorkspaceState state) {
        WorkspaceStatePayload payload = state.getStatePayload();
        return new StateResponse(
                state.getId(),
                state.getWorkspace().getId(),
                state.getSelectedTab(),
                state.getScrollY(),
                payload == null ? "" : payload.getContent(),
                payload == null ? "DRAFT" : payload.getWorkflowStage(),
                state.getVersion(),
                state.getCapturedAt()
        );
    }

    private String normalize(String value) {
        return value == null ? null : value.trim();
    }

    private String normalizeContent(String value) {
        return value == null ? "" : value;
    }

    private String normalizeStage(String value) {
        String stage = normalize(value);
        return (stage == null || stage.isBlank()) ? "DRAFT" : stage;
    }
}
