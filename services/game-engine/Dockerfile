# Game Engine service (NestJS). Build from the repository root (shared npm workspace):
#   docker build -f services/game-engine/Dockerfile -t calorie-game-engine .

# ---------- 1. build: install from the shared lockfile, generate the Prisma client, compile ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/logging/package.json packages/logging/package.json
COPY services/game-engine/package.json services/game-engine/package.json
RUN npm ci --workspace=@caloriesort/game-engine --include-workspace-root --ignore-scripts --no-audit --no-fund
# Shared logging package: build it first, the service imports it from packages/logging/dist.
COPY packages/logging/ packages/logging/
RUN npm run build --workspace=@caloriesort/logging
COPY services/game-engine/ services/game-engine/
WORKDIR /app/services/game-engine
# `prisma generate` does not connect to a database, but prisma.config.ts requires the variable to be set.
RUN DATABASE_URL=postgresql://build@localhost/build npx prisma generate && npx tsc -p tsconfig.build.json

# ---------- 2. prod-deps: runtime dependencies only ----------
FROM node:22-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/logging/package.json packages/logging/package.json
COPY services/game-engine/package.json services/game-engine/package.json
# The Prisma CLI and TypeScript are marked "devOptional" in the lockfile (dev dependencies and
# optional peers of @prisma/client), so --omit=optional is needed to leave them out.
# The Prisma client ships query compilers for every database, we only need PostgreSQL.
RUN npm ci --workspace=@caloriesort/game-engine --omit=dev --omit=optional --omit=peer --ignore-scripts --no-audit --no-fund \
  && mkdir -p services/game-engine/node_modules \
  && find node_modules services/game-engine/node_modules -path '*@prisma/client/runtime/*' -type f \
       \( -name '*sqlserver*' -o -name '*mysql*' -o -name '*sqlite*' -o -name '*cockroachdb*' \) -delete \
  && npm cache clean --force

# ---------- 3. runtime: small image with only what is needed to run ----------
FROM node:22-alpine AS runtime
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0
WORKDIR /app
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=prod-deps --chown=node:node /app/services/game-engine/node_modules ./services/game-engine/node_modules
COPY --from=build --chown=node:node /app/packages/logging/package.json ./packages/logging/package.json
COPY --from=build --chown=node:node /app/packages/logging/dist ./packages/logging/dist
COPY --from=build --chown=node:node /app/services/game-engine/dist ./services/game-engine/dist
COPY --chown=node:node services/game-engine/package.json services/game-engine/docker-entrypoint.sh ./services/game-engine/
# Only the SQL migrations are needed at runtime (not the Prisma CLI).
COPY --chown=node:node services/game-engine/prisma/migrations ./services/game-engine/prisma/migrations
WORKDIR /app/services/game-engine

# Do not run as root.
USER node
EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

# Migrations -> server (see docker-entrypoint.sh).
ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
