package com.statesync.workspace;

import com.statesync.auth.AuthenticatedUser;
import com.statesync.common.ApiResponse;
import com.statesync.workspace.dto.CreateWorkspaceRequest;
import com.statesync.workspace.dto.WorkspaceResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/workspaces")
public class WorkspaceController {

    private final WorkspaceService workspaceService;

    public WorkspaceController(WorkspaceService workspaceService) {
        this.workspaceService = workspaceService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<WorkspaceResponse>> createWorkspace(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody CreateWorkspaceRequest request) {
        WorkspaceResponse created = workspaceService.createWorkspace(currentUser.getId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Workspace created successfully", created));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<WorkspaceResponse>>> listWorkspaces(
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        List<WorkspaceResponse> workspaces = workspaceService.listWorkspaces(currentUser.getId());
        return ResponseEntity.ok(ApiResponse.ok(workspaces));
    }

    @GetMapping("/{workspaceId}")
    public ResponseEntity<ApiResponse<WorkspaceResponse>> getWorkspace(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable UUID workspaceId) {
        WorkspaceResponse workspace = workspaceService.getWorkspace(currentUser.getId(), workspaceId);
        return ResponseEntity.ok(ApiResponse.ok(workspace));
    }
}
