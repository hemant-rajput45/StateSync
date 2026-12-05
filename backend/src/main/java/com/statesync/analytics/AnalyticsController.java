package com.statesync.analytics;

import com.statesync.auth.AuthenticatedUser;
import com.statesync.common.ApiResponse;
import com.statesync.state.WorkspaceStateRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/v1/analytics")
public class AnalyticsController {
    private final WorkspaceStateRepository states;

    public AnalyticsController(WorkspaceStateRepository states) {
        this.states = states;
    }

    @GetMapping("/summary")
    public ResponseEntity<ApiResponse<ServerAnalyticsSummary>> summary(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(states.getSummaryForUser(user.getId())));
    }

}
