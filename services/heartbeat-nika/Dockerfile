# Heartbeat service (Nika). Build from the repository root (shared npm workspace):
#   docker build -f services/heartbeat-nika/Dockerfile -t calorie-heartbeat-nika .

# 1. build: install all dependencies and compile TypeScript to dist/
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY services/heartbeat-nika/package.json services/heartbeat-nika/
RUN npm ci --workspace=@caloriesort/heartbeat-nika --include-workspace-root --ignore-scripts --no-audit --no-fund
COPY services/heartbeat-nika/ services/heartbeat-nika/
RUN npm run build --workspace=@caloriesort/heartbeat-nika

# 2. runtime: only runtime dependencies and the compiled code
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY services/heartbeat-nika/package.json services/heartbeat-nika/
RUN npm ci --workspace=@caloriesort/heartbeat-nika --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/services/heartbeat-nika/dist services/heartbeat-nika/dist
WORKDIR /app/services/heartbeat-nika

USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
