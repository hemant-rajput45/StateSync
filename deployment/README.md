# StateSync Deployment Configuration

## Local PostgreSQL via Docker (Optional)

If you prefer an isolated PostgreSQL container instead of the local PostgreSQL 18 Windows service:

1. Copy `.env.example` from the repository root into `deployment/.env` and set strong values.
2. Start PostgreSQL:
   ```powershell
   docker compose --env-file .env -f deployment/docker-compose.yml up -d
   ```
