import { DEFAULT_IDIR_IDP_ALIAS } from '@directory/shared'

declare global {
  interface Window {
    config?: Record<string, string>
  }
}

/**
 * Vite build-time values merged with the runtime `window.config` that
 * docker-entrypoint.sh writes to /config.js. Runtime values win, so one image
 * is promoted unchanged from PR preview to TEST to PROD.
 *
 * Always read VITE_* settings through `env`, never `import.meta.env` directly:
 * direct reads are inlined at build time and are empty in a deployed container.
 */
export const env: Record<string, string | undefined> = {
  ...(import.meta.env as Record<string, string | undefined>),
  ...(typeof window !== 'undefined' ? window.config : undefined),
}

export const DEFAULT_KEYCLOAK_URL = 'https://dev.loginproxy.gov.bc.ca/auth/realms/standard'
export const keycloakUrl = () => env.VITE_KEYCLOAK_URL || DEFAULT_KEYCLOAK_URL
/**
 * No default: it comes from the KEYCLOAK_CLIENT_ID GitHub variable (or
 * .env.local). Without it sign-in throws; the public pages still work.
 */
export const keycloakClientId = (): string => {
  const clientId = env.VITE_KEYCLOAK_CLIENT_ID?.trim()
  if (!clientId) throw new Error('VITE_KEYCLOAK_CLIENT_ID is not set.')
  return clientId
}
/** The realm's BC Services Card IdP alias; on the standard realm it is the client id. */
export const bcscIdpAlias = () => env.VITE_KEYCLOAK_BCSC_IDP_HINT || keycloakClientId()
/** The integration's IDIR IdP alias. */
export const idirIdpAlias = () => env.VITE_KEYCLOAK_IDIR_IDP_HINT || DEFAULT_IDIR_IDP_ALIAS
export const apiBaseUrl = () => env.VITE_API_BASE_URL || '/api'
