package com.statesync.assistant;

import com.statesync.auth.AuthenticatedUser;
import com.statesync.common.ApiResponse;
import com.statesync.common.ResourceNotFoundException;
import com.statesync.state.WorkspaceState;
import com.statesync.state.WorkspaceStateRepository;
import com.statesync.workspace.Workspace;
import com.statesync.workspace.WorkspaceRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/assistant")
public class AssistantController {
    private static final String SYSTEM_PROMPT = "You are StateSync's read-only workspace resume assistant. " +
            "Use only supplied workspace facts. Never claim to change or restore anything. " +
            "Give a concise progress summary, recovery insight when snapshots exist, and specific next actions. " +
            "Clearly label suggestions as optional and require the user to act on them. If facts are missing, say so.";

    private final AiProvider provider;
    private final WorkspaceRepository workspaces;
    private final WorkspaceStateRepository states;
    private final boolean enabled;

    public AssistantController(AiProvider provider,
                               WorkspaceRepository workspaces, WorkspaceStateRepository states,
                               @Value("${statesync.ai.enabled:false}") boolean enabled) {
        this.provider = provider;
        this.workspaces = workspaces;
        this.states = states;
        this.enabled = enabled;
    }

    @GetMapping("/status")
    public ResponseEntity<ApiResponse<Map<String, Object>>> status() {
        boolean available = enabled && provider.isConfigured();
        return ResponseEntity.ok(ApiResponse.ok(Map.of("enabled", enabled, "available", available)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<Map<String, String>>> ask(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam UUID workspaceId,
            @Valid @RequestBody AssistantRequest request) {
        if (!enabled || !provider.isConfigured()) {
            return ResponseEntity.status(503).body(ApiResponse.error("AI assistant is not configured"));
        }
        Workspace workspace = workspaces.findByIdAndUserId(workspaceId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Workspace not found"));
        WorkspaceState state = states.findFirstByWorkspaceIdAndUserIdOrderByCapturedAtDesc(workspaceId, user.getId())
                .orElse(null);
        String prompt = "Workspace: " + workspace.getName() + "\nDescription: " + safe(workspace.getDescription()) +
                "\nWorkflow stage: " + workspace.getWorkflowStage() + "\nVersion: " + workspace.getCurrentVersion() +
                "\nLast active: " + workspace.getLastActiveAt() + "\nCreated: " + workspace.getCreatedAt() +
                "\nCurrent saved state: " + (state == null ? "No saved server snapshot." : stateSummary(state)) +
                "\nLocal recovery snapshot metadata (may be empty):\n" + formatSnapshots(request.snapshots()) +
                "\nUser question: " + request.question();
        String answer;
        try {
            answer = provider.respond(SYSTEM_PROMPT, prompt);
        } catch (RuntimeException providerFailure) {
            // Provider outages, invalid API keys, and transport errors surface as a
            // helpful 503 rather than a misleading generic 500.
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(ApiResponse.error("AI assistant is temporarily unavailable"));
        }
        return ResponseEntity.ok(ApiResponse.ok(Map.of("answer", answer)));
    }

    private String stateSummary(WorkspaceState state) {
        var payload = state.getStatePayload();
        String content = payload == null ? "" : safe(payload.getContent());
        if (content.length() > 4000) content = content.substring(0, 4000) + "…";
        return "tab=" + safe(state.getSelectedTab()) + ", stage=" +
                (payload == null ? "unknown" : safe(payload.getWorkflowStage())) +
                ", saved=" + state.getCapturedAt() + ", notes=" + content;
    }

    private String formatSnapshots(List<SnapshotSummary> snapshots) {
        if (snapshots == null || snapshots.isEmpty()) return "No local snapshots supplied.";
        return snapshots.stream().limit(20).map(snapshot -> "- " + snapshot.capturedAt() + ", stage=" +
                snapshot.workflowStage() + ", tab=" + snapshot.selectedTab() + ", " + snapshot.contentLength() + " characters")
                .reduce((left, right) -> left + "\n" + right).orElse("No local snapshots supplied.");
    }

    private String safe(String value) { return value == null ? "" : value; }

    public record AssistantRequest(@NotBlank @Size(max = 1000) String question,
                                   @Size(max = 20) List<@Valid SnapshotSummary> snapshots) { }
    public record SnapshotSummary(@NotBlank @Size(max = 80) String capturedAt,
                                  @NotBlank @Size(max = 40) String workflowStage,
                                  @NotBlank @Size(max = 40) String selectedTab,
                                  @jakarta.validation.constraints.Min(0) @jakarta.validation.constraints.Max(1000000) int contentLength) { }
}
