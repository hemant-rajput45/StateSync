package com.statesync.state;

import com.statesync.auth.User;
import com.statesync.workspace.Workspace;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

/**
 * Persisted restorable UI/workflow state for a workspace, mirroring the
 * {@code workspace_states} table. Only the latest captured state is kept per
 * workspace and user (upsert semantics).
 */
@Entity
@Table(name = "workspace_states")
public class WorkspaceState {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "workspace_id", nullable = false)
    private Workspace workspace;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "device_id")
    private UUID deviceId;

    @Column(name = "current_route", nullable = false, length = 255)
    private String currentRoute;

    @Column(name = "selected_tab", length = 100)
    private String selectedTab;

    @Column(name = "scroll_y", nullable = false)
    private Integer scrollY;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "state_payload", nullable = false)
    private WorkspaceStatePayload statePayload;

    @Column(name = "version", nullable = false)
    private Long version;

    @Column(name = "captured_at", nullable = false)
    private Instant capturedAt;

    protected WorkspaceState() {
    }

    public WorkspaceState(
            Workspace workspace,
            User user,
            UUID deviceId,
            String currentRoute,
            String selectedTab,
            Integer scrollY,
            WorkspaceStatePayload statePayload,
            Long version) {
        this.workspace = workspace;
        this.user = user;
        this.deviceId = deviceId;
        this.currentRoute = currentRoute;
        this.selectedTab = selectedTab;
        this.scrollY = scrollY;
        this.statePayload = statePayload;
        this.version = version;
    }

    @PrePersist
    void onCreate() {
        this.capturedAt = Instant.now();
        if (this.currentRoute == null || this.currentRoute.isBlank()) {
            this.currentRoute = "/";
        }
        if (this.scrollY == null) {
            this.scrollY = 0;
        }
        if (this.statePayload == null) {
            this.statePayload = new WorkspaceStatePayload("", "DRAFT");
        }
        if (this.version == null) {
            this.version = 1L;
        }
    }

    public void update(String selectedTab, Integer scrollY, WorkspaceStatePayload payload, UUID deviceId) {
        this.selectedTab = selectedTab;
        this.scrollY = (scrollY == null) ? 0 : scrollY;
        this.statePayload = payload;
        this.deviceId = deviceId;
        this.version = (this.version == null ? 1L : this.version + 1);
        this.capturedAt = Instant.now();
    }

    /**
     * Applies a client-authored payload during conflict resolution, assigning the
     * explicitly computed version instead of the normal {@code +1} increment.
     */
    public void applyClientPayload(
            String selectedTab,
            Integer scrollY,
            WorkspaceStatePayload payload,
            UUID deviceId,
            Long newVersion) {
        this.selectedTab = selectedTab;
        this.scrollY = (scrollY == null) ? 0 : scrollY;
        this.statePayload = payload;
        this.deviceId = deviceId;
        this.version = newVersion;
        this.capturedAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public Workspace getWorkspace() {
        return workspace;
    }

    public User getUser() {
        return user;
    }

    public UUID getDeviceId() {
        return deviceId;
    }

    public String getCurrentRoute() {
        return currentRoute;
    }

    public String getSelectedTab() {
        return selectedTab;
    }

    public Integer getScrollY() {
        return scrollY;
    }

    public WorkspaceStatePayload getStatePayload() {
        return statePayload;
    }

    public Long getVersion() {
        return version;
    }

    public Instant getCapturedAt() {
        return capturedAt;
    }
}