FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY services/leaderboard/package.json services/leaderboard/package.json
RUN npm ci --workspace=@caloriesort/leaderboard --include-workspace-root
COPY services/leaderboard/ services/leaderboard/
RUN npm run build --workspace=@caloriesort/leaderboard
RUN npm prune --omit=dev --workspace=@caloriesort/leaderboard

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/services/leaderboard/dist ./services/leaderboard/dist
USER node
EXPOSE 3000
CMD ["node", "services/leaderboard/dist/main.js"]
