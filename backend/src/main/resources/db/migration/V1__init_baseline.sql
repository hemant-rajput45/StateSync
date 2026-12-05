-- =============================================================================
-- StateSync Flyway Baseline Migration (V1)
-- Sets up required PostgreSQL extensions and metadata baseline.
-- Domain tables (users, workspaces, workspace_states, etc.) will be added in Phase 2.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
