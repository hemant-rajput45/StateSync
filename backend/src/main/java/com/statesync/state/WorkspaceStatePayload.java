package com.statesync.state;

/**
 * JSON payload embedded in the {@code workspace_states.state_payload} JSONB column.
 * Carries the user's unfinished workspace content and the active workflow stage.
 */
public class WorkspaceStatePayload {

    private String content;
    private String workflowStage;

    public WorkspaceStatePayload() {
    }

    public WorkspaceStatePayload(String content, String workflowStage) {
        this.content = content;
        this.workflowStage = workflowStage;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }

    public String getWorkflowStage() {
        return workflowStage;
    }

    public void setWorkflowStage(String workflowStage) {
        this.workflowStage = workflowStage;
    }
}