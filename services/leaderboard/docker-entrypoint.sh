#!/bin/sh
set -e

node dist/migrate/run.js
if [ "${LEADERBOARD_SEED:-false}" = true ]; then
  node dist/seed/run.js
fi

exec node dist/main.js
