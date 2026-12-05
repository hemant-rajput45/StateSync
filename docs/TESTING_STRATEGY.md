# Testing Strategy — StateSync

## 1. Backend Testing (Spring Boot 3 + JUnit 5)

- **Web Layer Slice Tests (`@WebMvcTest`):** Verify REST routes, `ApiResponse` contracts, Bean Validation errors, and Spring Security authorization rules (active in Phase 1 via `SystemStatusControllerTest`).
- **Service Unit Tests (JUnit 5 + Mockito):** Validate JWT token lifecycle, optimistic version checks, conflict detection logic, and recovery state selection.
- **Repository & Migration Tests:** Validate Flyway migrations and JPA queries against PostgreSQL.

Run backend tests:
```powershell
cd backend
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot"
.\mvnw.cmd test
```

## 2. Frontend Testing (TypeScript + Vite)

- **Type Checking & Production Build:** `npm run build` runs `tsc -b && vite build` to guarantee strict TypeScript compilation and bundle integrity.
- **Linting:** `npm run lint` executes `oxlint`.
- **Unit & Offline Sync Tests (Phase 2+):** Add Vitest + fake-indexeddb tests for Dexie.js outbox queuing, state snapshot serialization, and conflict resolution state reducers.
