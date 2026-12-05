package com.statesync.sync;

import com.statesync.auth.User;
import com.statesync.sync.dto.StateSnapshotPayload;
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
 * Persisted optimistic-lock conflict between a client write and the current
 * server state, mirroring the {@code sync_conflicts} table.
 */
@Entity
@Table(name = "sync_conflicts")
public class SyncConflict {

    public static final String STATUS_OPEN = "OPEN";
    public static final String STATUS_RESOLVED = "RESOLVED";

    public static final String RESOLUTION_KEEP_SERVER = "KEEP_SERVER";
    public static final String RESOLUTION_KEEP_LOCAL = "KEEP_LOCAL";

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

    @Column(name = "base_version", nullable = false)
    private Long baseVersion;

    @Column(name = "server_version", nullable = false)
    private Long serverVersion;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "client_payload", nullable = false)
    private StateSnapshotPayload clientPayload;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "server_payload", nullable = false)
    private StateSnapshotPayload serverPayload;

    @Column(name = "status", nullable = false, length = 32)
    private String status;

    @Column(name = "resolution_strategy", length = 40)
    private String resolutionStrategy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    protected SyncConflict() {
    }

    public SyncConflict(
            Workspace workspace,
            User user,
            UUID deviceId,
            Long baseVersion,
            Long serverVersion,
            StateSnapshotPayload clientPayload,
            StateSnapshotPayload serverPayload) {
        this.workspace = workspace;
        this.user = user;
        this.deviceId = deviceId;
        this.baseVersion = baseVersion;
        this.serverVersion = serverVersion;
        this.clientPayload = clientPayload;
        this.serverPayload = serverPayload;
    }

    @PrePersist
    void onCreate() {
        if (this.status == null || this.status.isBlank()) {
            this.status = STATUS_OPEN;
        }
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    /**
     * Refreshes an existing OPEN conflict with the latest base/server versions and
     * payloads instead of creating a duplicate row.
     */
    public void refresh(
            UUID deviceId,
            Long baseVersion,
            Long serverVersion,
            StateSnapshotPayload clientPayload,
            StateSnapshotPayload serverPayload) {
        this.deviceId = deviceId;
        this.baseVersion = baseVersion;
        this.serverVersion = serverVersion;
        this.clientPayload = clientPayload;
        this.serverPayload = serverPayload;
    }

    public void resolve(String strategy) {
        this.status = STATUS_RESOLVED;
        this.resolutionStrategy = strategy;
        this.resolvedAt = Instant.now();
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

    public Long getBaseVersion() {
        return baseVersion;
    }

    public Long getServerVersion() {
        return serverVersion;
    }

    public StateSnapshotPayload getClientPayload() {
        return clientPayload;
    }

    public StateSnapshotPayload getServerPayload() {
        return serverPayload;
    }

    public String getStatus() {
        return status;
    }

    public String getResolutionStrategy() {
        return resolutionStrategy;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getResolvedAt() {
        return resolvedAt;
    }
}