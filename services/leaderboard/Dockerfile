FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/logging/package.json packages/logging/package.json
COPY services/leaderboard/package.json services/leaderboard/package.json
RUN npm ci --workspace=@caloriesort/leaderboard --include-workspace-root --ignore-scripts --no-audit --no-fund
COPY packages/logging/ packages/logging/
COPY services/leaderboard/ services/leaderboard/
RUN npm run build --workspace=@caloriesort/leaderboard

FROM node:22-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/logging/package.json packages/logging/package.json
COPY services/leaderboard/package.json services/leaderboard/package.json
RUN npm ci --workspace=@caloriesort/leaderboard --omit=dev --omit=optional --omit=peer --ignore-scripts --no-audit --no-fund \
  && mkdir -p services/leaderboard/node_modules \
  && find node_modules services/leaderboard/node_modules -path '*@prisma/client/runtime/*' -type f \
       \( -name '*sqlserver*' -o -name '*mysql*' -o -name '*sqlite*' -o -name '*cockroachdb*' \) -delete

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=build --chown=node:node /app/packages/logging/package.json ./packages/logging/
COPY --from=build --chown=node:node /app/packages/logging/dist ./packages/logging/dist
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=prod-deps --chown=node:node /app/services/leaderboard/node_modules ./services/leaderboard/node_modules
COPY --from=build --chown=node:node /app/services/leaderboard/dist ./services/leaderboard/dist
COPY --chown=node:node services/leaderboard/prisma/migrations ./services/leaderboard/prisma/migrations
COPY --chown=node:node services/leaderboard/docker-entrypoint.sh ./services/leaderboard/docker-entrypoint.sh
WORKDIR /app/services/leaderboard
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1
ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
