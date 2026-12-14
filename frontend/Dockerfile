# Build context is the REPOSITORY ROOT (not frontend/), so the image can include
# the shared schema package:  docker build -f frontend/Dockerfile .
# Exclusions: frontend/Dockerfile.dockerignore

# Build static assets (SPA)
FROM node:26.15.0-slim AS static
WORKDIR /app
COPY shared/ ./shared/
COPY frontend/ ./frontend/
WORKDIR /app/shared
RUN npm ci --ignore-scripts --no-update-notifier && npm run build
WORKDIR /app/frontend
RUN npm run deploy

# Build custom Caddy binary with Coraza WAF plugin
FROM caddy:2.11.9-builder AS caddy
# Install CA certificates for Go module downloads; libcap for setcap
RUN apk add --no-cache ca-certificates libcap
RUN xcaddy build \
    --with github.com/corazawaf/coraza-caddy/v2
# Strip file capabilities here so the final image does not need libcap
RUN setcap -r /usr/bin/caddy

# Deploy: plain Alpine with our own Caddy binary from the caddy stage.
FROM alpine:3.25.0
RUN apk add --no-cache ca-certificates

# Copy custom Caddy binary (capabilities already stripped in caddy stage; satisfies KSV022)
COPY --from=caddy /usr/bin/caddy /usr/bin/caddy

# Static files, Caddy and Coraza config, runtime-config entrypoint
COPY --from=static /app/frontend/dist /srv
# PROD's robots.txt; the Caddyfile serves it instead of /srv/robots.txt when DEPLOY_ZONE is prod
COPY frontend/robots.prod.txt /srv-prod/robots.txt
COPY frontend/Caddyfile /etc/caddy/Caddyfile
COPY frontend/coraza.conf /etc/caddy/coraza.conf
COPY frontend/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# OpenShift uses random UIDs in the root group (GID 0)
RUN chown -R 1001:0 /srv /srv-prod && \
    chmod -R 755 /srv /srv-prod && \
    chmod 755 /usr/local/bin/docker-entrypoint.sh

# Directories for Coraza WAF and runtime config (emptyDirs replace them in OpenShift)
RUN mkdir -p /tmp/coraza /tmp/caddy && \
    chown -R 1001:0 /tmp/coraza /tmp/caddy && \
    chmod -R 770 /tmp/coraza /tmp/caddy

RUN /usr/bin/caddy fmt /etc/caddy/Caddyfile

# Boilerplate, since there are ignored by Openshift
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1:3001/health || exit 1
EXPOSE 3000 3001
USER 1001

# The entrypoint writes /config.js from VITE_* env vars, then execs Caddy
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
