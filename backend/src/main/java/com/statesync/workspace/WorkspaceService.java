package com.statesync.workspace;

import com.statesync.auth.User;
import com.statesync.auth.UserRepository;
import com.statesync.common.ResourceNotFoundException;
import com.statesync.workspace.dto.CreateWorkspaceRequest;
import com.statesync.workspace.dto.WorkspaceResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Manages workspace creation and user-scoped workspace retrieval.
 */
@Service
public class WorkspaceService {

    private final WorkspaceRepository workspaceRepository;
    private final UserRepository userRepository;

    public WorkspaceService(
            WorkspaceRepository workspaceRepository,
            UserRepository userRepository) {
        this.workspaceRepository = workspaceRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public WorkspaceResponse createWorkspace(UUID userId, CreateWorkspaceRequest request) {
        User owner = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found"));

        String stage = (request.workflowStage() != null && !request.workflowStage().isBlank())
                ? request.workflowStage().trim()
                : "DRAFT";

        String description = request.description() != null ? request.description().trim() : null;

        Workspace workspace = new Workspace(
                owner,
                request.name().trim(),
                description,
                stage
        );
        return toResponse(workspaceRepository.save(workspace));
    }

    @Transactional(readOnly = true)
    public List<WorkspaceResponse> listWorkspaces(UUID userId) {
        return workspaceRepository.findAllByUserIdOrderByLastActiveAtDesc(userId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public WorkspaceResponse getWorkspace(UUID userId, UUID workspaceId) {
        Workspace workspace = workspaceRepository.findByIdAndUserId(workspaceId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Workspace not found"));
        return toResponse(workspace);
    }

    private WorkspaceResponse toResponse(Workspace workspace) {
        return new WorkspaceResponse(
                workspace.getId(),
                workspace.getName(),
                workspace.getDescription(),
                workspace.getWorkflowStage(),
                workspace.getCurrentVersion(),
                workspace.getLastActiveAt(),
                workspace.getCreatedAt(),
                workspace.getUpdatedAt()
        );
    }
}
