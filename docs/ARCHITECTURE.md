# System Architecture — StateSync

## 1. Architectural Style

StateSync follows a **Modular Monolithic Architecture** on the backend paired with an **Offline-First Single Page Application (SPA)** on the frontend.

```text
+-----------------------------------------------------------------------+
|                        Client (Browser / Device)                      |
|  React + TypeScript + Tailwind CSS + Zustand + React Router           |
|  +-----------------------+    +------------------------------------+  |
|  | State Capture Engine  |--->| Dexie.js (IndexedDB Local Store)   |  |
|  +-----------------------+    | - workspaces, stateSnapshots,      |  |
|                               |   syncQueue (Outbox)               |  |
|                               +-----------------+------------------+  |
+-------------------------------------------------|---------------------+
                                                  | REST (Axios) + STOMP/WS
                                                  v
+-----------------------------------------------------------------------+
|                  Spring Boot 3 Modular Monolith (Java 21)             |
|                                                                       |
|  [config]   Security (JWT), CORS, WebSocket STOMP Broker              |
|  [common]   ApiResponse<T>, GlobalExceptionHandler, SystemStatus      |
|  [auth]     Registration, Login, JWT Issue/Refresh, Device Context    |
|  [workspace] Workspaces, Notes, Tasks                                 |
|  [state]    Live Workspace State Snapshots & Restoration              |
|  [sync]     Outbox Ingestion, Version Checks, Conflict Resolution     |
|  [history]  Versioned Snapshots & Rollback                            |
|  [activity] Cross-Device Activity Timeline                            |
|  [recovery] Recovery Dashboard & Interrupted Session Detection        |
+-------------------------------------------------|---------------------+
                                                  | Spring Data JPA + Flyway
                                                  v
+-----------------------------------------------------------------------+
|                         PostgreSQL 18 Database                        |
+-----------------------------------------------------------------------+
```

## 2. Offline-First & Synchronization Flow

1. **Local Mutation:** User edits notes, toggles tasks, switches tabs, or scrolls. The frontend updates Zustand immediately and persists to Dexie.js (`statesync_local_db`).
2. **State Capture:** A debounced capture hook writes a `LocalStateSnapshot` and appends an outbox entry to `syncQueue` when changes need server synchronization.
3. **Connectivity Detection:** `useNetworkStatus` monitors `navigator.onLine` and browser `online`/`offline` events.
4. **Auto-Sync & Conflict Detection:** When online, the sync engine flushes `syncQueue` to the backend with `baseVersion`. If the server version is newer (`serverVersion > baseVersion`), the backend flags a sync conflict for user review.
5. **Cross-Device Notification:** Successful state updates broadcast lightweight sync events over STOMP `/topic/workspaces/{id}/state` so other active devices know a newer state is available to resume.
