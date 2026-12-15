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
    // Keycloak 26.5+ format: 24 base64 characters, not a UUID
    sid: 'b3JkLXNlc3Npb24taWQtMDE',
  }

  it('returns the session user and SSO session for a valid token', async () => {
    await expect(verifier.verify(await sign(idirClaims))).resolves.toMatchObject({
      user: { userId: 'guid@bcgovidir', identityProvider: 'IDIR' },
      ssoSessionId: 'b3JkLXNlc3Npb24taWQtMDE',
    })
  })

  it('accepts a UUID session id from Keycloak before 26.5', async () => {
    const sid = '0b6f3c2e-8f1a-4d2b-9c3e-5a6b7c8d9e0f'
    await expect(verifier.verify(await sign({ ...idirClaims, sid }))).resolves.toMatchObject({
      ssoSessionId: sid,
    })
  })

  it.each([
    ['missing', undefined],
    ['empty', '  '],
    ['not a string', 42],
  ])('rejects a token whose session id is %s', async (_case, sid) => {
    const token = await sign({ ...idirClaims, sid })
    await expect(verifier.verify(token)).rejects.toThrow('no session id')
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
