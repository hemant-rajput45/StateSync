# Setup Guide — StateSync

## 1. Prerequisites

- **Java 21 LTS** (verified installed at `C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot`)
- **Maven**: Provided via Maven Wrapper (`backend/mvnw.cmd` / `backend/mvnw`); global `mvn` is optional.
- **Node.js 24+** & **npm 11+**
- **PostgreSQL 18** (`C:\Program Files\PostgreSQL\18\bin\psql.exe`, Windows service `postgresql-x64-18`)
- **Git 2.56+**

> **Windows Environment Note:** On this workstation, `JAVA_HOME` defaults to `jdk-24` and system `PATH` points `java` to `jdk-17`. Always set `JAVA_HOME` to JDK 21 in your terminal session before building or running the backend. Also add `C:\Program Files\PostgreSQL\18\bin` to `PATH` if you want to invoke `psql` without its full path.

## 2. Database Initialization

1. Ensure the `postgresql-x64-18` service is running (or start Docker Postgres via `deployment/docker-compose.yml`).
2. Update the placeholder password in `database/init/01_create_database.sql` (or create the `statesync` DB and user manually).
3. Run:
   ```powershell
   & "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -h localhost -f database/init/01_create_database.sql
   ```

## 3. Environment Configuration

1. Copy `backend/.env.example` to `backend/.env` and set `DB_USERNAME`, `DB_PASSWORD`, and `JWT_SECRET`.
2. Copy `frontend/.env.example` to `frontend/.env`.

## 4. Running the Backend

```powershell
cd backend
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot"
$env:DB_USERNAME = "statesync_user"
$env:DB_PASSWORD = "<your-password>"
$env:JWT_SECRET = "<your-base64-256bit-secret>"
.\mvnw.cmd spring-boot:run
```

## 5. Running the Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.
