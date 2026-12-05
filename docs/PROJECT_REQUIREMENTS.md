# Project Requirements Specification — StateSync

**Problem Statement:** `SNH-WD-01` – StateSync Web: Websites That Resume Themselves  
**Tagline:** *Never Lose Your Work. Resume Anywhere.*

## 1. Objective

StateSync is an intelligent workspace recovery platform that captures, persists, synchronizes, and restores a user's complete working state across devices—including UI context, navigation position, unfinished notes/tasks, workflow stages, and temporary scratch data—with full offline support and deterministic conflict resolution.

## 2. Core Functional Requirements

| ID | Feature | Summary |
|---|---|---|
| FR-01 | User Registration & Login | Account creation, password hashing (BCrypt), and device registration. |
| FR-02 | JWT Authentication | Stateless access/refresh token flow with Spring Security. |
| FR-03 | User Dashboard | Overview of active workspaces, sync health, recent devices, and resume prompts. |
| FR-04 | Workspace Management | Create, rename, archive, and switch between isolated workspaces. |
| FR-05 | Notes & Task Management | Rich notes, task checklists, progress tracking, and workflow stage tracking. |
| FR-06 | Automatic State Capture | Debounced capture of UI state, scroll position, active tabs, and unsaved drafts. |
| FR-07 | Automatic Saving | Dual-write persistence to local IndexedDB and remote PostgreSQL. |
| FR-08 | Cross-Device Recovery | Seamless resume on a second device with full UI & draft restoration. |
| FR-09 | Offline Working Support | Full read/write capability via Dexie.js IndexedDB without network access. |
| FR-10 | Online/Offline Detection | Real-time browser connectivity monitoring and visual status badges. |
| FR-11 | Automatic Synchronization | Outbox queue replay over REST + WebSocket notifications upon reconnection. |
| FR-12 | Conflict Detection & Resolution | Version/vector comparison with side-by-side manual resolution UI. |
| FR-13 | Workspace Version History | Immutable snapshots with diff inspection and rollback. |
| FR-14 | Activity Timeline | Chronological audit trail across user actions and devices. |
| FR-15 | Recovery Dashboard | Dedicated view for interrupted sessions, pending syncs, and one-click recovery. |

## 3. State Recovery Payload Requirements

StateSync must capture and restore more than simple page reloads:
- Active workspace ID and metadata
- Selected UI components and panel states
- Current route and navigation breadcrumbs
- Notes content and unsaved editor buffers
- Task list progress and filters
- Container/page scroll positions (`scrollY`, `scrollX`)
- Active tab identifiers
- Temporary calculations / scratchpad state
- Workflow stage (`draft`, `in_progress`, `review`, `completed`)
- Last saved state version and last active timestamp

## 4. Non-Functional Requirements

- **Security:** No hardcoded secrets; BCrypt passwords; JWT signature verification; input validation via Jakarta Bean Validation.
- **Reliability:** Offline-first outbox pattern prevents data loss during abrupt disconnects.
- **Maintainability:** Modular monolith backend (`com.statesync.*`) and feature-organized React/TypeScript frontend.
- **Data Integrity:** All schema evolution managed with Flyway migrations (`ddl-auto: validate`).
