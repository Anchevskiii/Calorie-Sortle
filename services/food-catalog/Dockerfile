# Food Catalog service (Fastify). Build from the repository root (shared npm workspace):
#   docker build -f services/food-catalog/Dockerfile -t calorie-food-catalog .

# ---------- 1. build: install from the shared lockfile, generate the Prisma client, compile ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/logging/package.json packages/logging/package.json
COPY services/food-catalog/package.json services/food-catalog/package.json
RUN npm ci --workspace=@caloriesort/food-catalog --include-workspace-root --ignore-scripts --no-audit --no-fund
# Shared logging package (task 4): build it first, the service imports it from packages/logging/dist.
COPY packages/logging/ packages/logging/
RUN npm run build --workspace=@caloriesort/logging
COPY services/food-catalog/ services/food-catalog/
WORKDIR /app/services/food-catalog
# `prisma generate` does not connect to a database, but prisma.config.ts requires the variable to be set.
RUN DATABASE_URL=postgresql://build@localhost/build npx prisma generate && npx tsc -p tsconfig.build.json

# ---------- 2. prod-deps: runtime dependencies only ----------
FROM node:22-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/logging/package.json packages/logging/package.json
COPY services/food-catalog/package.json services/food-catalog/package.json
# The Prisma CLI and TypeScript are marked "devOptional" in the lockfile (dev dependencies and
# optional peers of @prisma/client), so --omit=optional is needed to leave them out.
# The Prisma client ships query compilers for every database, we only need PostgreSQL.
RUN npm ci --workspace=@caloriesort/food-catalog --omit=dev --omit=optional --omit=peer --ignore-scripts --no-audit --no-fund \
  && mkdir -p services/food-catalog/node_modules \
  && find node_modules services/food-catalog/node_modules -path '*@prisma/client/runtime/*' -type f \
       \( -name '*sqlserver*' -o -name '*mysql*' -o -name '*sqlite*' -o -name '*cockroachdb*' \) -delete \
  && npm cache clean --force

# ---------- 3. runtime: small image with only what is needed to run ----------
FROM node:22-alpine AS runtime
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0
WORKDIR /app
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=prod-deps --chown=node:node /app/services/food-catalog/node_modules ./services/food-catalog/node_modules
COPY --from=build --chown=node:node /app/packages/logging/package.json ./packages/logging/package.json
COPY --from=build --chown=node:node /app/packages/logging/dist ./packages/logging/dist
COPY --from=build --chown=node:node /app/services/food-catalog/dist ./services/food-catalog/dist
COPY --chown=node:node services/food-catalog/package.json services/food-catalog/docker-entrypoint.sh ./services/food-catalog/
# Only the SQL migrations and seed data are needed at runtime (not the Prisma CLI).
COPY --chown=node:node services/food-catalog/prisma/migrations ./services/food-catalog/prisma/migrations
COPY --chown=node:node services/food-catalog/prisma/seed-data ./services/food-catalog/prisma/seed-data
WORKDIR /app/services/food-catalog

# Do not run as root.
USER node
EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

# Migrations -> seed -> server (see docker-entrypoint.sh).
ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
