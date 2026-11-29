FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY services/account/package.json services/account/package.json
RUN npm ci --workspace=@caloriesort/account --include-workspace-root
COPY services/account/ services/account/
RUN npm run build --workspace=@caloriesort/account
RUN npm prune --omit=dev --workspace=@caloriesort/account

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/services/account/dist ./services/account/dist
USER node
EXPOSE 3000
CMD ["node", "services/account/dist/main.js"]
