import { Inject, Injectable, Logger } from '@nestjs/common'
import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from 'jose'
import { toSessionUser, type KeycloakClaims, type SessionUser } from '@directory/shared'
import { AUTH_CONFIG, type AuthConfig } from './auth.config'

export class InvalidTokenError extends Error {}

/**
 * Verifies BC Gov SSO access tokens locally, as the SSO team recommends:
 * signature against the realm's cached JWKS, then `iss`, `exp`, and `azp`.
 * No introspection call and nothing stored, so the API stays stateless and
 * any replica can serve any request.
 */
@Injectable()
export class TokenVerifierService {
  private readonly logger = new Logger(TokenVerifierService.name)
  private readonly jwks: JWTVerifyGetKey

  constructor(@Inject(AUTH_CONFIG) private readonly config: AuthConfig) {
    // jose caches the key set and refetches only for an unknown `kid`, which
    // is how Keycloak key rotation is picked up.
    this.jwks = createRemoteJWKSet(new URL(`${config.issuer}/protocol/openid-connect/certs`))
  }

  async verify(token: string): Promise<SessionUser> {
    let claims: KeycloakClaims
    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer: this.config.issuer,
        clockTolerance: 30,
      })
      claims = payload
    } catch (error) {
      if (error instanceof errors.JOSEError) {
        throw new InvalidTokenError(error.code)
      }
      const errorName = error instanceof Error ? error.name : 'unknown'
      this.logger.error(`Token verification failed unexpectedly: ${errorName}`)
      throw new InvalidTokenError('verification failed')
    }

    // CSS tokens carry the client id in `azp`; `aud` varies with realm mappers.
    if (claims.azp !== this.config.clientId) {
      throw new InvalidTokenError('token was issued to a different client')
    }

    const user = toSessionUser(claims, this.config.idpAliases)
    if (!user) {
      throw new InvalidTokenError('token names no supported identity provider')
    }
    return user
  }
}
