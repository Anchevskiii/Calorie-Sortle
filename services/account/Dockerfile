FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/logging/package.json packages/logging/package.json
COPY services/account/package.json services/account/package.json
RUN npm ci --workspace=@caloriesort/account --include-workspace-root
COPY packages/logging/ packages/logging/
COPY services/account/ services/account/
RUN npm run build --workspace=@caloriesort/account
RUN npm prune --omit=dev --workspace=@caloriesort/account

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages/logging/package.json ./packages/logging/package.json
COPY --from=build /app/packages/logging/dist ./packages/logging/dist
COPY --from=build /app/services/account/dist ./services/account/dist
COPY --chown=node:node services/account/prisma/migrations ./services/account/prisma/migrations
COPY --chown=node:node services/account/docker-entrypoint.sh ./services/account/docker-entrypoint.sh
WORKDIR /app/services/account
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1
ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
