import { DEFAULT_IDIR_IDP_ALIAS, type IdpAliases } from '@directory/shared'

/**
 * BC Gov SSO (Keycloak, standard realm) settings for verifying access tokens.
 *
 * KEYCLOAK_ISSUER_URI is the realm issuer, for example
 * https://test.loginproxy.gov.bc.ca/auth/realms/standard. KEYCLOAK_CLIENT_ID
 * is the CSS integration's client id; it must equal the
 * frontend's VITE_KEYCLOAK_CLIENT_ID, because the token's `azp` is checked
 * against it.
 */
export interface AuthConfig {
  issuer: string
  clientId: string
  /** The integration's IdP aliases: `bcgovidir` for IDIR, the client id for BC Services Card. */
  idpAliases: IdpAliases
}

export const AUTH_CONFIG = Symbol('AUTH_CONFIG')

export const DEFAULT_ISSUER = 'https://dev.loginproxy.gov.bc.ca/auth/realms/standard'
/**
 * Throws when KEYCLOAK_CLIENT_ID is unset, so a misconfigured deploy fails at
 * start-up instead of refusing every signed-in request. It has no default: the
 * value comes from the KEYCLOAK_CLIENT_ID GitHub variable (or .env.local).
 */
export function loadAuthConfig(env: NodeJS.ProcessEnv = process.env): AuthConfig {
  const issuer = (env.KEYCLOAK_ISSUER_URI || DEFAULT_ISSUER).replace(/\/$/, '')
  const clientId = env.KEYCLOAK_CLIENT_ID?.trim()
  if (!clientId) throw new Error('KEYCLOAK_CLIENT_ID is not set.')
  return {
    issuer,
    clientId,
    idpAliases: {
      idir: env.KEYCLOAK_IDIR_IDP_ALIAS || DEFAULT_IDIR_IDP_ALIAS,
      bcsc: env.KEYCLOAK_BCSC_IDP_ALIAS || clientId,
    },
  }
}
