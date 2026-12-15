import type { IdentityProvider, SessionUser } from './schemas/user.js'

/**
 * The token claims the directory reads, from an access token (backend) or the
 * ID token profile (frontend). Mapping them here keeps both sides in step. Names follow the SSO
 * identity-mapper reference: https://bcgov.github.io/sso-docs/advanced/identity-mappers
 */
export interface KeycloakClaims {
  sub?: string
  azp?: string
  /**
   * The Keycloak SSO session id. Unchanged by token refresh; a new one only
   * after sign-out and sign-in. Opaque: a UUID before Keycloak 26.5, a
   * 24-character base64 string since.
   */
  sid?: string
  preferred_username?: string
  identity_provider?: string
  display_name?: string
  name?: string
  given_name?: string
  family_name?: string
  email?: string
  client_roles?: unknown
  [claim: string]: unknown
}

/**
 * The realm's alias for each identity provider the directory accepts. On the
 * directory's CSS integration IDIR is `bcgovidir`, and BC Services Card is the
 * client id (the standard realm names a BCSC IdP after its integration).
 */
export interface IdpAliases {
  idir: string
  bcsc: string
}

export const DEFAULT_IDIR_IDP_ALIAS = 'bcgovidir'

/**
 * Normalises the realm's provider alias, from `identity_provider` or else the
 * `@<alias>` suffix on `preferred_username`. Only the integration's own aliases
 * are recognised; anything else is undefined and the caller is refused.
 */
export function parseIdentityProvider(
  claims: KeycloakClaims,
  aliases: IdpAliases,
): IdentityProvider | undefined {
  const raw = (
    claims.identity_provider ??
    claims.preferred_username?.split('@')[1] ??
    ''
  ).toLowerCase()
  if (!raw) return undefined
  if (raw === aliases.idir.toLowerCase()) return 'IDIR'
  if (raw === aliases.bcsc.toLowerCase()) return 'BCSC'
  return undefined
}

/** Builds the API's view of the caller, or undefined when the token names no usable identity. */
export function toSessionUser(
  claims: KeycloakClaims,
  aliases: IdpAliases,
): SessionUser | undefined {
  const identityProvider = parseIdentityProvider(claims, aliases)
  const userId = claims.preferred_username ?? claims.sub
  if (!identityProvider || !userId) return undefined

  const fullName = [claims.given_name, claims.family_name].filter(Boolean).join(' ')
  const roles = Array.isArray(claims.client_roles)
    ? claims.client_roles.filter((role): role is string => typeof role === 'string')
    : []

  return {
    userId,
    displayName: claims.display_name ?? claims.name ?? fullName,
    email: claims.email || undefined,
    identityProvider,
    roles,
  }
}
