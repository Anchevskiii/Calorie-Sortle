FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY services/api-gateway/package.json services/api-gateway/package.json
RUN npm ci --workspace=@caloriesort/api-gateway --include-workspace-root
COPY services/api-gateway/ services/api-gateway/
RUN npm run build --workspace=@caloriesort/api-gateway
RUN npm prune --omit=dev --workspace=@caloriesort/api-gateway

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/services/api-gateway/dist ./services/api-gateway/dist
USER node
EXPOSE 3000
CMD ["node", "services/api-gateway/dist/main.js"]
