# API Documentation — StateSync

**Base URL:** `/api/v1`  
**Response Envelope:** `ApiResponse<T>` (`{ success, message, data, timestamp }`)

## 1. Phase 1 Implemented Endpoints

### System Status
- `GET /api/v1/system/status` *(Public)*
  - Returns backend service health metadata (`service`, `status`, `architecture`, `checkedAt`).

### Spring Boot Actuator
- `GET /actuator/health` *(Public)*
- `GET /actuator/info` *(Public)*

## 2. WebSocket / STOMP Endpoints (Foundation Configured)

- **Handshake Endpoint:** `/ws` (SockJS enabled)
- **Broker Prefixes:** `/topic`, `/queue`
- **Application Prefix:** `/app`

## 3. Planned REST Endpoints (Phase 2+)

- **Auth (`/api/v1/auth`):** `POST /register`, `POST /login`, `POST /refresh`, `GET /me`
- **Workspaces (`/api/v1/workspaces`):** CRUD + notes & tasks endpoints
- **State Capture & Restore (`/api/v1/workspaces/{id}/state`):** `PUT` snapshot, `GET` latest restorable state
- **Sync & Conflicts (`/api/v1/sync`):** `POST /push`, `GET /conflicts`, `POST /conflicts/{id}/resolve`
- **History & Activity (`/api/v1/workspaces/{id}/history`, `/api/v1/activity`):** Version snapshots, restore, timeline
- **Recovery (`/api/v1/recovery`):** Interrupted sessions & cross-device resume candidates
