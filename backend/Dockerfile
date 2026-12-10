# Build context is the REPOSITORY ROOT (not backend/), so the image can include
# the shared schema package:  docker build -f backend/Dockerfile .
# Exclusions: backend/Dockerfile.dockerignore

# Build
FROM node:26.15.0-slim AS build
WORKDIR /app
COPY shared/ ./shared/
COPY backend/ ./backend/
WORKDIR /app/shared
RUN npm ci --ignore-scripts --no-update-notifier && npm run build
WORKDIR /app/backend
ENV PRISMA_CLI_BINARY_TARGETS=debian-openssl-3.0.x
RUN npm run deploy

# Production dependencies only
FROM node:26.15.0-slim AS dependencies
WORKDIR /app
COPY shared/package.json shared/package-lock.json ./shared/
COPY backend/package.json backend/package-lock.json ./backend/
WORKDIR /app/shared
RUN npm ci --ignore-scripts --no-update-notifier --omit=dev
WORKDIR /app/backend
RUN npm ci --ignore-scripts --no-update-notifier --omit=dev

# Deploy using minimal Distroless image
FROM gcr.io/distroless/nodejs26-debian13:nonroot
ENV NODE_ENV=production

# node_modules/@directory/shared is a relative symlink to ../../../shared, so
# both packages keep their places under /app.
WORKDIR /app/backend
COPY --from=dependencies /app/shared/node_modules /app/shared/node_modules
COPY --from=build /app/shared/package.json /app/shared/package.json
COPY --from=build /app/shared/dist /app/shared/dist
COPY --from=dependencies /app/backend/node_modules ./node_modules
COPY --from=build /app/backend/generated ./generated
COPY --from=build /app/backend/dist ./dist

# Boilerplate, not used in OpenShift/Kubernetes
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD ["/nodejs/bin/node", "-e", "fetch('http://localhost:3000/api').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]

# Nonroot user; Node respects cgroup memory limits
USER nonroot
CMD ["/app/backend/dist/main"]
