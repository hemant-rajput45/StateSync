# StateSync Database Assets

PostgreSQL 18 is the primary relational datastore for StateSync.

## Structure

- `init/01_create_database.sql`: Creates the `statesync` database and `statesync_user` role (update the placeholder password before executing).
- Schema tables and indexes are managed exclusively via **Flyway** migrations in `backend/src/main/resources/db/migration/`.

## Applying Initialization (Windows PowerShell)

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -h localhost -f database/init/01_create_database.sql
```
