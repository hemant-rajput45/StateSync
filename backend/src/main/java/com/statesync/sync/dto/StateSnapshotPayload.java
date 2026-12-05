package com.statesync.sync.dto;

/**
 * Full restorable workspace-state snapshot captured inside a sync conflict.
 * Mirrors the shape stored in the {@code sync_conflicts.client_payload} and
 * {@code sync_conflicts.server_payload} JSONB columns.
 */
public class StateSnapshotPayload {

    private String selectedTab;
    private Integer scrollY;
    private String content;
    private String workflowStage;

    public StateSnapshotPayload() {
    }

    public StateSnapshotPayload(String selectedTab, Integer scrollY, String content, String workflowStage) {
        this.selectedTab = selectedTab;
        this.scrollY = scrollY;
        this.content = content;
        this.workflowStage = workflowStage;
    }

    public String getSelectedTab() {
        return selectedTab;
    }

    public void setSelectedTab(String selectedTab) {
        this.selectedTab = selectedTab;
    }

    public Integer getScrollY() {
        return scrollY;
    }

    public void setScrollY(Integer scrollY) {
        this.scrollY = scrollY;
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