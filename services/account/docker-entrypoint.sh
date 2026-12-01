#!/bin/sh
set -e

attempt=1
until node dist/migrate/run.js; do
  if [ "$attempt" -ge 15 ]; then
    echo "Database is still not reachable after $attempt attempts, giving up" >&2
    exit 1
  fi
  echo "Database not ready yet (attempt $attempt), retrying in 2 s..."
  attempt=$((attempt + 1))
  sleep 2
done

exec node dist/main.js
