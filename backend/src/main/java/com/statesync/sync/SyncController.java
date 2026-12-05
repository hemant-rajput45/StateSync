package com.statesync.sync;

import com.statesync.auth.AuthenticatedUser;
import com.statesync.common.ApiResponse;
import com.statesync.sync.dto.ConflictResponse;
import com.statesync.sync.dto.ResolveConflictRequest;
import jakarta.validation.Valid;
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

/**
 * REST API for listing and resolving workspace-state sync conflicts.
 */
@RestController
@RequestMapping("/api/v1/sync")
public class SyncController {

    private final SyncConflictService syncConflictService;

    public SyncController(SyncConflictService syncConflictService) {
        this.syncConflictService = syncConflictService;
    }

    @GetMapping("/conflicts")
    public ResponseEntity<ApiResponse<List<ConflictResponse>>> listConflicts(
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        List<ConflictResponse> conflicts = syncConflictService.listOpen(currentUser.getId());
        return ResponseEntity.ok(ApiResponse.ok("Open conflicts retrieved", conflicts));
    }

    @PostMapping("/conflicts/{conflictId}/resolve")
    public ResponseEntity<ApiResponse<ConflictResponse>> resolveConflict(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable UUID conflictId,
            @Valid @RequestBody ResolveConflictRequest request) {
        ConflictResponse resolved = syncConflictService.resolve(currentUser.getId(), conflictId, request);
        return ResponseEntity.ok(ApiResponse.ok("Conflict resolved", resolved));
    }
}