FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/logging/package.json packages/logging/package.json
COPY services/admin/package.json services/admin/package.json
COPY services/admin/tsconfig.json services/admin/tsconfig.build.json services/admin/
COPY services/admin/prisma.config.ts services/admin/prisma.config.ts
COPY services/admin/prisma services/admin/prisma

RUN npm ci --workspace=@caloriesort/admin --include-workspace-root

COPY packages/logging/ packages/logging/
COPY services/admin/src services/admin/src

RUN npm run build -w @caloriesort/admin
RUN npm prune --omit=dev --workspace=@caloriesort/admin

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY --chown=node:node --from=builder /app/package.json ./package.json
COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/packages/logging/package.json ./packages/logging/package.json
COPY --chown=node:node --from=builder /app/packages/logging/dist ./packages/logging/dist
# Packages whose versions differ from other workspaces (e.g. class-validator) are installed here, not in the root node_modules.
COPY --chown=node:node --from=builder /app/services/admin/node_modules ./services/admin/node_modules
COPY --chown=node:node --from=builder /app/services/admin/package.json ./services/admin/package.json
COPY --chown=node:node --from=builder /app/services/admin/prisma ./services/admin/prisma
COPY --chown=node:node --from=builder /app/services/admin/prisma.config.ts ./services/admin/prisma.config.ts
COPY --chown=node:node --from=builder /app/services/admin/dist ./services/admin/dist

WORKDIR /app/services/admin
USER node
EXPOSE 3000

# --no-install: use the Prisma CLI from the image, never download another version at startup.
CMD ["sh", "-c", "npx --no-install prisma migrate deploy && node dist/main.js"]
