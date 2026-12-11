import * as jose from 'jose'
import type { AuthConfig } from './auth.config'
import { InvalidTokenError, TokenVerifierService } from './token-verifier.service'

const config: AuthConfig = {
  issuer: 'https://test.loginproxy.gov.bc.ca/auth/realms/standard',
  clientId: 'test-client-id',
  idpAliases: { idir: 'bcgovidir', bcsc: 'test-client-id' },
}

const keys = vi.hoisted((): { jwks: unknown } => ({ jwks: undefined }))

vi.mock('jose', async (importOriginal) => {
  const actual = await importOriginal<typeof import('jose')>()
  return {
    ...actual,
    // Stand in for the realm's JWKS endpoint with a local key set.
    createRemoteJWKSet: () => keys.jwks,
  }
})

describe('TokenVerifierService', () => {
  let privateKey: CryptoKey
  let verifier: TokenVerifierService

  beforeAll(async () => {
    const pair = await jose.generateKeyPair('RS256')
    privateKey = pair.privateKey
    const jwk = { ...(await jose.exportJWK(pair.publicKey)), kid: 'k1', alg: 'RS256' }
    keys.jwks = jose.createLocalJWKSet({ keys: [jwk] })
    verifier = new TokenVerifierService(config)
  })

  const sign = (claims: jose.JWTPayload, opts: { issuer?: string; expiresIn?: string } = {}) =>
    new jose.SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuedAt()
      .setIssuer(opts.issuer ?? config.issuer)
      .setExpirationTime(opts.expiresIn ?? '5m')
      .sign(privateKey)

  const idirClaims = {
    sub: 'guid@bcgovidir',
    azp: config.clientId,
    identity_provider: 'bcgovidir',
    display_name: 'Jane Doe',
  }

  it('returns the session user for a valid token', async () => {
    await expect(verifier.verify(await sign(idirClaims))).resolves.toMatchObject({
      userId: 'guid@bcgovidir',
      identityProvider: 'IDIR',
    })
  })

  it('rejects a token from another issuer', async () => {
    const token = await sign(idirClaims, { issuer: 'https://evil.example/realms/standard' })
    await expect(verifier.verify(token)).rejects.toBeInstanceOf(InvalidTokenError)
  })

  it('rejects an expired token', async () => {
    const token = await sign(idirClaims, { expiresIn: '-5m' })
    await expect(verifier.verify(token)).rejects.toBeInstanceOf(InvalidTokenError)
  })

  it('rejects a token issued to another client', async () => {
    const token = await sign({ ...idirClaims, azp: 'some-other-app' })
    await expect(verifier.verify(token)).rejects.toThrow('different client')
  })

  it('rejects a token from an unsupported identity provider', async () => {
    const token = await sign({ ...idirClaims, identity_provider: 'githubpublic' })
    await expect(verifier.verify(token)).rejects.toThrow('no supported identity provider')
  })

  it('rejects garbage', async () => {
    await expect(verifier.verify('not-a-jwt')).rejects.toBeInstanceOf(InvalidTokenError)
  })
})
