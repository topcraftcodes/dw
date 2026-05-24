# syntax=docker/dockerfile:1.7

FROM node:24-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:24-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Copy the full node_modules from the deps stage (includes devDependencies such
# as `prisma` CLI and `ts-node`, which the entrypoint needs for migrate + seed).
# We deliberately keep devDeps here rather than running `npm ci --omit=dev`
# because the seed command invokes ts-node + prisma CLI at boot time.
# Trade-off: image is ~200 MB larger but the container is fully self-contained.
COPY package*.json ./
COPY --from=deps /app/node_modules ./node_modules

# Application bundle
COPY --from=builder /app/dist ./dist

# Prisma: schema, migrations, generated client, and Prisma config.
# migrate deploy needs schema + migrations; the generated client is used by the app.
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/generated ./generated
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/tsconfig.seed.json ./tsconfig.seed.json
COPY --from=builder /app/tsconfig.json ./tsconfig.json

# The seed (prisma/seed.ts) imports ../src/config/database via ts-node at boot.
# We copy only src/config/ — the rest of src/ is already compiled into dist/.
COPY --from=builder /app/src/config ./src/config

# Entrypoint: runs migrate + seed (idempotent) then starts the app.
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh

EXPOSE 3001
ENTRYPOINT ["./docker-entrypoint.sh"]
