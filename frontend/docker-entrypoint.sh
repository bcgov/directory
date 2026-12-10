#!/bin/sh
# Writes the SPA's runtime config from VITE_* env vars, then starts Caddy.
#
# index.html loads /config.js before the app bundle, and src/env.ts merges
# window.config over the build-time values, so one image serves every
# environment. The file goes to a writable emptyDir (the root filesystem is
# read-only in OpenShift); the Caddyfile serves /config.js from there.
set -eu

RUNTIME_CONFIG_DIR="${RUNTIME_CONFIG_DIR:-/tmp/caddy}"
mkdir -p "$RUNTIME_CONFIG_DIR" /tmp/coraza

# JSON-escape for a double-quoted JS string. Values are URLs and identifiers.
escape() {
  local value="$1"
  printf '%s' "$value" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

cat > "$RUNTIME_CONFIG_DIR/config.js" <<CONFIG
// Generated at container start by docker-entrypoint.sh. Read by src/env.ts.
window.config = {
  VITE_KEYCLOAK_URL: "$(escape "${VITE_KEYCLOAK_URL:-}")",
  VITE_KEYCLOAK_CLIENT_ID: "$(escape "${VITE_KEYCLOAK_CLIENT_ID:-}")",
  VITE_KEYCLOAK_IDIR_IDP_HINT: "$(escape "${VITE_KEYCLOAK_IDIR_IDP_HINT:-}")",
  VITE_KEYCLOAK_BCSC_IDP_HINT: "$(escape "${VITE_KEYCLOAK_BCSC_IDP_HINT:-}")",
  VITE_API_BASE_URL: "$(escape "${VITE_API_BASE_URL:-/api}")"
};
CONFIG

exec /usr/bin/caddy "$@"
