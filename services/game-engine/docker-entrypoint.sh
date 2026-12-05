#!/bin/sh
# Start-up order agreed in docs/lokalno.md: wait for the database, apply migrations,
# run the seeder, then start the HTTP server. If a step fails, the container stops with an error.
set -e

attempt=1
# Migrations are applied by our own small runner (src/migrate), not by the Prisma CLI,
# which keeps the image much smaller. It uses the same _prisma_migrations table.
until node dist/migrate/run.js; do
  if [ "$attempt" -ge 15 ]; then
    echo "Database is still not reachable after $attempt attempts, giving up" >&2
    exit 1
  fi
  echo "Database not ready yet (attempt $attempt), retrying in 2 s..."
  attempt=$((attempt + 1))
  sleep 2
done

node dist/seed/run.js

# exec: the server replaces the shell, so it receives SIGTERM from Docker and can shut down cleanly.
exec node dist/main.js
