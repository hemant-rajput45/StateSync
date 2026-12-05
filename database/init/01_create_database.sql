-- =============================================================================
-- StateSync PostgreSQL Initialization Script
-- Run as a PostgreSQL superuser (e.g., postgres) once before starting the API.
-- Replace 'change_me_strong_password' before running in any environment.
-- =============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'statesync_user') THEN
        CREATE ROLE statesync_user WITH LOGIN PASSWORD 'change_me_strong_password';
    END IF;
END
$$;

SELECT 'CREATE DATABASE statesync OWNER statesync_user'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'statesync')\gexec

GRANT ALL PRIVILEGES ON DATABASE statesync TO statesync_user;
