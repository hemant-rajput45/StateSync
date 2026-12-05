package com.statesync.workspace;

import com.statesync.auth.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "workspaces")
public class Workspace {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(length = 1000)
    private String description;

    @Column(name = "workflow_stage", nullable = false, length = 40)
    private String workflowStage;

    @Column(name = "current_version", nullable = false)
    private Long currentVersion;

    @Column(name = "last_active_at", nullable = false)
    private Instant lastActiveAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Workspace() {
    }

    public Workspace(User user, String name, String description, String workflowStage) {
        this.user = user;
        this.name = name;
        this.description = description;
        this.workflowStage = workflowStage;
        this.currentVersion = 1L;
    }

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
        this.lastActiveAt = now;
        if (this.workflowStage == null || this.workflowStage.isBlank()) {
            this.workflowStage = "DRAFT";
        }
        if (this.currentVersion == null) {
            this.currentVersion = 1L;
        }
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    /**
     * Marks the workspace as recently active so dashboards can surface the most
     * recently resumed workspaces across devices.
     */
    public void touch() {
        this.lastActiveAt = Instant.now();
    }

    /** Keeps the dashboard metadata aligned with the authoritative captured state. */
    public void updateProgress(String workflowStage, Long version) {
        if (workflowStage != null && !workflowStage.isBlank()) {
            this.workflowStage = workflowStage;
        }
        if (version != null) {
            this.currentVersion = version;
        }
    }

    public UUID getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public String getWorkflowStage() {
        return workflowStage;
    }

    public Long getCurrentVersion() {
        return currentVersion;
    }

    public Instant getLastActiveAt() {
        return lastActiveAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
