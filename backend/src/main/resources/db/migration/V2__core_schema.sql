-- =============================================================================
-- StateSync Flyway Migration V2: Core Schema
-- Tables: users, user_devices, workspaces, workspace_states, sync_conflicts
-- =============================================================================

CREATE TABLE users (
    id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    email         VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name     VARCHAR(120) NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_users_email UNIQUE (email)
);

CREATE TABLE user_devices (
    id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    device_identifier VARCHAR(128) NOT NULL,
    device_name       VARCHAR(120) NOT NULL,
    device_type       VARCHAR(40)  NOT NULL DEFAULT 'WEB',
    user_agent        VARCHAR(512),
    last_active_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_devices_user_identifier UNIQUE (user_id, device_identifier)
);

CREATE INDEX idx_user_devices_user_id ON user_devices (user_id);

CREATE TABLE workspaces (
    id               UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name             VARCHAR(150) NOT NULL,
    description      VARCHAR(1000),
    workflow_stage   VARCHAR(40)  NOT NULL DEFAULT 'DRAFT',
    current_version  BIGINT       NOT NULL DEFAULT 1,
    last_active_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_workspaces_user_id ON workspaces (user_id);
CREATE INDEX idx_workspaces_user_last_active ON workspaces (user_id, last_active_at DESC);

CREATE TABLE workspace_states (
    id             UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id   UUID         NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    user_id        UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    device_id      UUID         REFERENCES user_devices (id) ON DELETE SET NULL,
    current_route  VARCHAR(255) NOT NULL DEFAULT '/',
    selected_tab   VARCHAR(100),
    scroll_y       INTEGER      NOT NULL DEFAULT 0,
    state_payload  JSONB        NOT NULL DEFAULT '{}'::jsonb,
    version        BIGINT       NOT NULL DEFAULT 1,
    captured_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_workspace_states_workspace_id ON workspace_states (workspace_id);
CREATE INDEX idx_workspace_states_workspace_captured ON workspace_states (workspace_id, captured_at DESC);

CREATE TABLE sync_conflicts (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id        UUID        NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
    user_id             UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    device_id           UUID        REFERENCES user_devices (id) ON DELETE SET NULL,
    base_version        BIGINT      NOT NULL,
    server_version      BIGINT      NOT NULL,
    client_payload      JSONB       NOT NULL,
    server_payload      JSONB       NOT NULL,
    status              VARCHAR(32) NOT NULL DEFAULT 'OPEN',
    resolution_strategy VARCHAR(40),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at         TIMESTAMPTZ
);

CREATE INDEX idx_sync_conflicts_workspace_status ON sync_conflicts (workspace_id, status);
CREATE INDEX idx_sync_conflicts_user_status ON sync_conflicts (user_id, status);
