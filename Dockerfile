FROM node:24-bookworm-slim AS frontend
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY angular.json tsconfig.json tsconfig.app.json ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json server.mjs ./
COPY src/app/planner.ts src/app/program.ts ./src/app/
COPY --from=frontend /src/dist ./dist
ENV NODE_ENV=production PORT=8080 K_SERVICE=delivery-planner
USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
