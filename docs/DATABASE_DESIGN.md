# Database Design — StateSync

**DBMS:** PostgreSQL 18  
**Migration Tool:** Flyway (`backend/src/main/resources/db/migration/`)  
**JPA Strategy:** `spring.jpa.hibernate.ddl-auto=validate`

## 1. Migration Status

- `V1__init_baseline.sql` (Implemented in Phase 1): Enables `pgcrypto` extension and establishes Flyway baseline.
- `V2+` (Planned in Phase 2+): Domain tables outlined below.

## 2. Planned Logical Schema (Phase 2+)

| Table | Purpose | Key Columns |
|---|---|---|
| `users` | Registered accounts | `id (UUID PK)`, `email (UNIQUE)`, `password_hash`, `display_name`, `created_at` |
| `user_devices` | Registered client devices | `id (UUID PK)`, `user_id (FK)`, `device_name`, `device_type`, `last_seen_at` |
| `workspaces` | Logical user workspaces | `id (UUID PK)`, `user_id (FK)`, `name`, `description`, `workflow_stage`, `version`, `updated_at` |
| `workspace_notes` | Notes & unsaved draft tracking | `id (UUID PK)`, `workspace_id (FK)`, `title`, `content`, `version`, `updated_at` |
| `workspace_tasks` | Actionable tasks & progress | `id (UUID PK)`, `workspace_id (FK)`, `title`, `status`, `priority`, `position`, `version`, `updated_at` |
| `workspace_states` | Active restorable UI/workflow state | `id (UUID PK)`, `workspace_id (FK)`, `user_id (FK)`, `device_id (FK)`, `route`, `selected_tab`, `scroll_y`, `state_payload (JSONB)`, `version`, `captured_at` |
| `workspace_versions` | Immutable version history | `id (UUID PK)`, `workspace_id (FK)`, `version_number`, `snapshot_payload (JSONB)`, `created_by_device`, `created_at` |
| `sync_conflicts` | Unresolved & resolved conflicts | `id (UUID PK)`, `workspace_id (FK)`, `device_id (FK)`, `base_version`, `server_version`, `client_payload (JSONB)`, `server_payload (JSONB)`, `status`, `resolved_at` |
| `activity_logs` | Audit & recovery timeline | `id (UUID PK)`, `user_id (FK)`, `workspace_id (FK)`, `device_id (FK)`, `event_type`, `summary`, `metadata (JSONB)`, `created_at` |

## 3. Client IndexedDB Schema (Dexie.js)

Configured in `frontend/src/db/statesyncDb.ts` (`statesync_local_db` v1):
- `workspaces`: `id, updatedAt, syncStatus`
- `stateSnapshots`: `++id, workspaceId, deviceId, capturedAt`
- `syncQueue`: `++id, entityType, entityId, createdAt`
