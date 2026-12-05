package com.statesync.auth;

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

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_devices")
public class UserDevice {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "device_identifier", nullable = false, length = 128)
    private String deviceIdentifier;

    @Column(name = "device_name", nullable = false, length = 120)
    private String deviceName;

    @Column(name = "device_type", nullable = false, length = 40)
    private String deviceType;

    @Column(name = "user_agent", length = 512)
    private String userAgent;

    @Column(name = "last_active_at", nullable = false)
    private Instant lastActiveAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected UserDevice() {
    }

    public UserDevice(
            User user,
            String deviceIdentifier,
            String deviceName,
            String deviceType,
            String userAgent) {
        this.user = user;
        this.deviceIdentifier = deviceIdentifier;
        this.deviceName = deviceName;
        this.deviceType = deviceType;
        this.userAgent = userAgent;
    }

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.lastActiveAt = now;
    }

    public void touch(String deviceName, String userAgent) {
        if (deviceName != null && !deviceName.isBlank()) {
            this.deviceName = deviceName;
        }
        if (userAgent != null && !userAgent.isBlank()) {
            this.userAgent = userAgent;
        }
        this.lastActiveAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public String getDeviceIdentifier() {
        return deviceIdentifier;
    }

    public String getDeviceName() {
        return deviceName;
    }

    public String getDeviceType() {
        return deviceType;
    }

    public Instant getLastActiveAt() {
        return lastActiveAt;
    }
}
