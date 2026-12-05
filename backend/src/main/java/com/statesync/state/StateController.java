package com.statesync.state;

import com.statesync.auth.AuthenticatedUser;
import com.statesync.auth.UserDeviceRepository;
import com.statesync.common.ApiResponse;
import com.statesync.state.dto.SaveStateRequest;
import com.statesync.state.dto.StateResponse;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * REST API for capturing and restoring a workspace's active UI/workflow state.
 */
@RestController
@RequestMapping("/api/v1/workspaces/{workspaceId}/state")
public class StateController {

    private static final String DEVICE_ID_HEADER = "X-Device-Id";

    private final StateService stateService;
    private final UserDeviceRepository userDeviceRepository;

    public StateController(StateService stateService, UserDeviceRepository userDeviceRepository) {
        this.stateService = stateService;
        this.userDeviceRepository = userDeviceRepository;
    }

    @PutMapping
    public ResponseEntity<ApiResponse<StateResponse>> saveState(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable UUID workspaceId,
            @RequestHeader(value = DEVICE_ID_HEADER, required = false) String deviceIdentifier,
            @Valid @RequestBody SaveStateRequest request) {
        UUID deviceId = resolveDeviceId(currentUser.getId(), deviceIdentifier);
        StateResponse saved = stateService.saveState(currentUser.getId(), workspaceId, deviceId, request);
        return ResponseEntity.ok(ApiResponse.ok("State captured successfully", saved));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<StateResponse>> getLatestState(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable UUID workspaceId) {
        StateResponse state = stateService.getLatestState(currentUser.getId(), workspaceId);
        if (state == null) {
            return ResponseEntity.ok(ApiResponse.ok("No captured state for this workspace", null));
        }
        return ResponseEntity.ok(ApiResponse.ok("Latest state retrieved", state));
    }

    private UUID resolveDeviceId(UUID userId, String deviceIdentifier) {
        if (deviceIdentifier == null || deviceIdentifier.isBlank()) {
            return null;
        }
        return userDeviceRepository
                .findByUserIdAndDeviceIdentifier(userId, deviceIdentifier.trim())
                .map(device -> device.getId())
                .orElse(null);
    }
}