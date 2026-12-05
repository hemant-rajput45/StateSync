# StateSync

> **Websites That Resume Themselves**

StateSync is a workspace continuity application that saves notes, workflow stage, selected editor tab, and scroll position. It captures changes in the browser, keeps local recovery snapshots, queues updates while offline, and synchronizes state with a Spring Boot API when connectivity returns.

[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/) [![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.4.5-6db33f?logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot) [![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%2B-4169e1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)

## Table of Contents

- [Project Overview](#project-overview)
- [Problem Statement](#problem-statement)
- [Our Solution](#our-solution)
- [How StateSync Works](#how-statesync-works)
- [Key Features](#key-features)
- [Technical Architecture](#technical-architecture)
- [Technology Stack](#technology-stack)
- [Backend Architecture](#backend-architecture)
- [Frontend Architecture](#frontend-architecture)
- [Database Design Overview](#database-design-overview)
- [API Overview](#api-overview)
- [Authentication and Security](#authentication-and-security)
- [Offline Support and Synchronization](#offline-support-and-synchronization)
- [Conflict Resolution](#conflict-resolution)
- [Workspace Recovery](#workspace-recovery)
- [AI Smart Resume Assistant](#ai-smart-resume-assistant)
- [Project Folder Structure](#project-folder-structure)
- [Screenshots](#screenshots)
- [Prerequisites](#prerequisites)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables Setup](#environment-variables-setup)
- [Database Configuration](#database-configuration)
- [How to Run Backend](#how-to-run-backend)
- [How to Run Frontend](#how-to-run-frontend)
- [Testing Instructions](#testing-instructions)
- [Current Limitations](#current-limitations)
- [Future Enhancements](#future-enhancements)
- [Contributors](#contributors)
- [License](#license)

## Project Overview

StateSync demonstrates a resumable workspace workflow. Users create workspaces, write notes, update a four-stage progress marker, and return to saved editor state later. The browser stores local snapshots and pending changes in IndexedDB. A REST API persists the latest server snapshot and supports account-scoped synchronization and conflict handling.

The current application is a workspace notes editor, not a browser extension that captures arbitrary websites.

## Problem Statement

Work is interrupted by closed tabs, browser restarts, connectivity loss, and context switches. Without a deliberate save and recovery mechanism, users can lose their place, reconstruct progress manually, or overwrite newer work.

## Our Solution

StateSync combines browser-local recovery with authenticated server persistence. It captures meaningful editor state automatically, retains pending changes locally until the server accepts them, and asks the user to choose a winner when a version mismatch occurs.

## How StateSync Works

1. The user registers or signs in, then creates or opens a workspace.
2. The editor tracks notes, selected tab, scroll position, and workflow stage.
3. After a short debounce, StateSync writes a recovery snapshot and sync queue entry to IndexedDB.
4. When online, the client confirms workspace ownership and sends queued state through the REST API.
5. The server checks the submitted base version. A stale version is recorded as a conflict and returned with HTTP 409.
6. The user chooses to keep the server version or apply the local version.
7. On reopening, StateSync selects a safe local or server snapshot based on connectivity, pending changes, conflicts, and versions.

```mermaid
flowchart TD
    U[User edits workspace] --> C[Debounced state capture]
    C --> L[(IndexedDB snapshot and sync queue)]
    L --> O{Browser online?}
    O -- No --> R[Continue from local recovery state]
    O -- Yes --> A[Authenticated REST API]
    A --> V{Base version current?}
    V -- Yes --> P[(PostgreSQL latest state)]
    V -- No --> X[Persist conflict and return 409]
    X --> D[User chooses local or server version]
    D --> P
    P --> Q[Restore latest server state when safe]
```

## Key Features

- Email/password registration and login with bearer access tokens.
- User-owned workspaces with a name, optional description, and workflow stage.
- Notes editor with automatic capture of content, selected tab, scroll position, and stage.
- Local IndexedDB recovery snapshots and a persistent sync queue.
- Automatic sync attempts when online and retries after errors.
- Version-aware conflict detection with explicit **Keep local** / **Keep server** choices.
- Workspace recovery status, local and latest-server snapshot history, and local restore.
- Per-user server analytics summary.
- Optional read-only AI assistant for workspace summaries and suggested next steps.
- System status and Spring Boot Actuator health/info endpoints.

## Technical Architecture

StateSync has a React single-page application, stateless Spring Boot REST API, and PostgreSQL database. Browser storage supports recovery and offline queuing; the API is authoritative for the latest server snapshot and conflict records.

```mermaid
flowchart LR
    subgraph Browser
      UI[React and TypeScript UI]
      S[Zustand stores]
      DB[(Dexie / IndexedDB)]
      UI <--> S
      S <--> DB
    end
    subgraph Server
      API[Spring Boot REST API]
      SEC[Spring Security and JWT]
      MOD[Auth / Workspace / State / Sync / Analytics / Assistant]
      API --> SEC --> MOD
      MOD --> PG[(PostgreSQL)]
      MIG[Flyway migrations] --> PG
    end
    UI <-->|JSON over HTTP| API
```

STOMP/WebSocket is configured at `/ws` with broker destinations, but active state synchronization uses REST requests; the frontend does not currently use WebSocket messaging.

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, React Router 7, Zustand 5, Axios, Dexie 4, Tailwind CSS 4, Lucide React |
| Backend | Java 21, Spring Boot 3.4.5, Spring Web, Spring Data JPA, Spring Security, Bean Validation, Actuator |
| Authentication | JJWT 0.12.6, BCrypt password hashing |
| Persistence | PostgreSQL, Hibernate/JPA, Flyway |
| Frontend tests | Vitest, fake-indexeddb |
| Backend tests | Spring Boot Test, Spring Security Test, Zonky Embedded PostgreSQL |
| Local database service | Docker Compose with PostgreSQL 16 Alpine |

## Backend Architecture

The backend is a modular monolith under `com.statesync`. Controllers expose REST resources; services enforce account ownership, version checks, persistence, and conflict behavior; Spring Data repositories handle database access. Flyway applies schema changes, and Hibernate validates the schema at startup.

Major modules: `auth`, `workspace`, `state`, `sync`, `analytics`, `assistant`, `config`, and `common`. API errors use a shared envelope and global exception handler.

## Frontend Architecture

The React frontend uses routed pages and focused service/store modules. Pages cover registration, login, workspace listing and editing, analytics, recovery, activity, settings, and system status. Components provide conflict resolution, sync status, snapshot history, and the assistant interface.

- `hooks/useStateCapture.ts` captures editor changes and browser lifecycle events.
- `services/recoveryService.ts` chooses a safe restoration source.
- `services/syncService.ts` drains the offline queue and records conflicts locally.
- `db/` wraps IndexedDB tables using Dexie.
- Zustand stores hold session, connectivity, editor, sync, and toast state.

## Database Design Overview

Flyway migrations are in `backend/src/main/resources/db/migration`.

| Table | Purpose |
|---|---|
| `users` | Account identity, BCrypt password hash, timestamps |
| `user_devices` | Per-user browser/device identifier and activity metadata |
| `workspaces` | Workspace metadata, workflow stage, version, activity timestamps |
| `workspace_states` | Latest editor snapshot, JSON payload, version, and capture time |
| `sync_conflicts` | Base/server versions, both payloads, resolution status, timestamps |

Migration `V1` enables `pgcrypto`; `V2` creates core tables and indexes; `V3` aligns workspace summary fields with saved states. The server stores the latest state per workspace. UI history combines local IndexedDB snapshots with that one latest server snapshot.

## API Overview

Application endpoints use `/api/v1`. Responses use an envelope with `success`, `message`, `data`, and `timestamp`. Except where noted, endpoints require a bearer access token.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/system/status` | Public | Backend status metadata |
| `POST` | `/auth/register` | Public | Create account and return token/profile/device |
| `POST` | `/auth/login` | Public | Authenticate and return token/profile/device |
| `GET` | `/auth/me` | Authenticated | Get current user profile |
| `PATCH` | `/auth/password` | Authenticated | Change current password |
| `POST` | `/workspaces` | Authenticated | Create a workspace |
| `GET` | `/workspaces` | Authenticated | List current user's workspaces |
| `GET` | `/workspaces/{workspaceId}` | Authenticated | Get an owned workspace |
| `PUT` | `/workspaces/{workspaceId}/state` | Authenticated | Save editor state; optional `X-Device-Id`; stale base version can return 409 |
| `GET` | `/workspaces/{workspaceId}/state` | Authenticated | Get latest saved state |
| `GET` | `/sync/conflicts` | Authenticated | List current user's open conflicts |
| `POST` | `/sync/conflicts/{conflictId}/resolve` | Authenticated | Resolve with `KEEP_LOCAL` or `KEEP_SERVER` |
| `GET` | `/analytics/summary` | Authenticated | Get account-scoped server analytics |
| `GET` | `/assistant/status` | Authenticated | Report assistant enabled/configured status |
| `POST` | `/assistant?workspaceId={id}` | Authenticated | Ask about an owned workspace |
| `GET` | `/actuator/health` | Public | Actuator health |
| `GET` | `/actuator/info` | Public | Actuator info |

There is no refresh-token endpoint, workspace deletion endpoint, server history endpoint, or activity-feed REST endpoint.

## Authentication and Security

- Spring Security is stateless and protects API routes with JWT bearer authentication.
- Registration and login return an access token; passwords are stored as BCrypt hashes.
- Workspace and state operations are scoped to the authenticated user.
- The frontend attaches the bearer token and device identifier and clears the session after an unauthorized response.
- CORS origins are configurable; API payloads use validation.
- Keep `JWT_SECRET`, database credentials, and assistant provider keys in local environment configuration. Never commit real values.

A refresh-token expiration property exists, but there is no refresh endpoint in the current API.

## Offline Support and Synchronization

Editor changes are written to IndexedDB before network synchronization. The client queues state snapshots, tracks browser connectivity, and drains eligible entries when online. Successful writes remove queue entries; other failures leave them queued and update retry state. Changes remain local while offline.

Synchronization currently uses REST. WebSocket/STOMP configuration is not used by the frontend.

## Conflict Resolution

The server compares the submitted `baseVersion` with the latest saved version. A mismatch creates or refreshes an open conflict with both payloads and returns HTTP 409. The client stores the conflict locally and presents a choice:

- **Keep server** leaves the server snapshot as the selected state.
- **Keep local** applies the client payload as a new server version.

The user chooses one complete payload; notes are not automatically merged.

## Workspace Recovery

When a workspace opens, StateSync checks the newest local snapshot, pending queue count, unresolved local conflict, online status, and latest server state when available. It prefers local data if offline or if unsynced work/conflicts exist. Otherwise, it can use a newer server snapshot or the server snapshot when no local snapshot exists.

Restoring a snapshot first saves the current editor state locally as a safety point. Local snapshots are browser-profile data and are not available on another browser/device. A signed-in user can retrieve the latest server state elsewhere, but local history does not transfer.

## AI Smart Resume Assistant

The optional assistant is implemented behind `AI_ASSISTANT_ENABLED` and provider configuration. It sends workspace metadata, a bounded latest server snapshot summary, local snapshot metadata supplied by the client, and the user's question to an OpenAI-compatible Responses API provider (configured by default for DeepSeek). Its prompt requests read-only summaries and optional next-step suggestions.

The assistant does not apply changes or restore state. It is disabled by default and reports unavailable when not enabled/configured. Keep provider credentials on the backend.

## Project Folder Structure

```text
StateSync/
├── backend/
│   ├── src/main/java/com/statesync/       # Modular Spring Boot API
│   ├── src/main/resources/                # Configuration and Flyway migrations
│   ├── src/test/java/com/statesync/       # Backend unit/integration tests
│   ├── pom.xml
│   └── mvnw, mvnw.cmd                     # Maven wrapper scripts
├── database/
│   ├── init/                              # Optional database initialization script
│   └── README.md
├── deployment/
│   └── docker-compose.yml                 # PostgreSQL 16 service
├── docs/                                  # Architecture, setup, API, design, test docs
├── frontend/
│   ├── src/components/
│   ├── src/db/                            # Dexie IndexedDB repositories
│   ├── src/hooks/
│   ├── src/pages/
│   ├── src/services/
│   ├── src/store/
│   ├── src/test/
│   └── package.json
├── .env.example                           # Placeholder configuration template
└── README.md
```

## Screenshots

Screenshots are not currently included. Add app captures in a screenshots directory and replace these placeholders.

| Workspace dashboard | Workspace editor |
|---|---|
| `<!-- Add dashboard screenshot here -->` | `<!-- Add editor screenshot here -->` |

| Conflict resolution | Recovery center |
|---|---|
| `<!-- Add conflict screenshot here -->` | `<!-- Add recovery screenshot here -->` |

## Prerequisites

- Java Development Kit (JDK) 21
- Node.js and npm compatible with the Vite 8 toolchain
- PostgreSQL 16 or later, or Docker with Docker Compose
- Git

The Maven wrapper is included; a separate Maven installation is not required.

## Installation and Setup

From the repository root in PowerShell, create local environment files from the root template:

```powershell
Copy-Item .env.example backend/.env
Copy-Item .env.example frontend/.env
```

Edit copied files with local database configuration and a strong JWT signing key. The backend dotenv loader reads `.env` from its current working directory; Vite reads `frontend/.env` when run from the frontend folder. Do not commit filled-in files.

## Environment Variables Setup

The root `.env.example` contains placeholders only. Backend settings include:

| Variable | Purpose |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME` | PostgreSQL connection target |
| `DB_USERNAME`, `DB_PASSWORD` | Database credentials |
| `SERVER_PORT` | Backend HTTP port |
| `SPRING_PROFILES_ACTIVE` | Optional Spring profile; `dev` enables verbose SQL/debug logging |
| `JWT_SECRET` | JWT signing secret; use a strong Base64-encoded key |
| `JWT_ACCESS_EXPIRATION_MS` | Access-token lifetime |
| `JWT_REFRESH_EXPIRATION_MS` | Refresh lifetime property; there is no refresh API endpoint |
| `CORS_ALLOWED_ORIGINS` | Allowed frontend origins |
| `AI_ASSISTANT_ENABLED` | Enables the optional assistant when true |
| `DEEPSEEK_API_KEY` or `AI_API_KEY` | Optional backend provider key |
| `AI_MODEL`, `AI_BASE_URL` | Optional provider model and compatible API base URL |

Frontend setting: `VITE_API_BASE_URL` points to the API base (default `http://localhost:8080/api/v1`). The template also contains `VITE_WS_URL`, but the current frontend does not use WebSocket synchronization.

## Database Configuration

The included Compose file starts PostgreSQL 16 Alpine and persists data in a named volume. From the repository root, set `DB_USERNAME`, `DB_PASSWORD`, and optionally `DB_NAME` in root `.env`, then run:

```powershell
docker compose --env-file .env -f deployment/docker-compose.yml up -d
```

At startup, the backend applies Flyway migrations and Hibernate validates the migrated schema. For a local PostgreSQL service, create a database and role matching the backend settings.

## How to Run Backend

From the repository root in PowerShell:

```powershell
Set-Location backend
.\mvnw.cmd spring-boot:run
```

The backend listens on port 8080 by default. Ensure `backend/.env` contains valid database credentials and a JWT signing secret, or export equivalent environment variables.

## How to Run Frontend

Open another terminal at the repository root:

```powershell
Set-Location frontend
npm install
npm run dev
```

Vite prints the local URL (typically `http://localhost:5173`). Set `VITE_API_BASE_URL` in `frontend/.env` if the API uses a different address.

## Testing Instructions

Frontend tests use Vitest:

```powershell
Set-Location frontend
npm test
```

Backend tests use the Maven Wrapper:

```powershell
Set-Location backend
.\mvnw.cmd test
```

**Verification performed for this README:**

- Frontend: `npm test` passed, 8 test files and 34 tests.
- Backend: `.\mvnw.cmd test` could not run because Maven Central access was denied while resolving the Spring Boot parent POM. This is a dependency-download/environment failure; backend tests are not claimed as passing.
- No end-to-end suite was run.

## Current Limitations

- Server persistence keeps only the latest snapshot per workspace; history in the UI is local browser snapshots plus the current server snapshot.
- Local recovery history and the client's cached conflict records belong to the browser profile; open conflicts are also stored server-side.
- A newer server snapshot can be retrieved from another signed-in browser, but local snapshots and queue entries do not transfer.
- Conflict resolution selects one full payload; there is no field-level or automatic text merge.
- WebSocket/STOMP is configured but unused for synchronization.
- The assistant depends on an external compatible AI provider and is disabled by default.
- No automated end-to-end test suite is included.

## Future Enhancements

Potential follow-on work, not current capabilities:

- Add a browser extension or website integration for capturing arbitrary browsing context.
- Implement real-time synchronization with the configured WebSocket/STOMP infrastructure.
- Add server-side version history and cross-device history transfer.
- Add richer merge choices and collaborative editing.
- Add configurable retention, export, and backup for local and server snapshots.
- Add end-to-end browser tests and deployment automation.

## Contributors

Contributors are not identified in the repository metadata. Add contributor names or profile links here when the project team is ready to publish them.

## License

No `LICENSE` file is present in the repository; licensing terms have not been specified.

