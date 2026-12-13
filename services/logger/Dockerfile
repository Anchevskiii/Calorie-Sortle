# Logger service. Build from the repository root (shared npm workspace):
#   docker build -f services/logger/Dockerfile -t calorie-logger .

# 1. build: install all dependencies and compile TypeScript to dist/
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY services/logger/package.json services/logger/
RUN npm ci --workspace=@caloriesort/logger --include-workspace-root --ignore-scripts --no-audit --no-fund
COPY services/logger/ services/logger/
RUN npm run build --workspace=@caloriesort/logger

# 2. runtime: only runtime dependencies and the compiled code
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY services/logger/package.json services/logger/
RUN npm ci --workspace=@caloriesort/logger --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/services/logger/dist services/logger/dist
WORKDIR /app/services/logger

USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "dist/main.js"]
