import {
  PUBLIC_SESSION_COOKIE,
  PublicSessionKeys,
  cookieFrom,
  loadPublicSessionKeys,
} from './public-session'

const secret = 'a-test-secret-that-is-long-enough-000'

describe('PublicSessionKeys', () => {
  const keys = new PublicSessionKeys(secret)

  it('accepts the cookie it issued, and returns its session key', () => {
    const { sessionKey, cookieValue } = keys.newSession()
    expect(sessionKey).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(keys.sessionKeyOf(cookieValue)).toBe(sessionKey)
  })

  it('issues a different session each time', () => {
    expect(keys.newSession().sessionKey).not.toBe(keys.newSession().sessionKey)
  })

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['no signature', 'abcdefghijklmnopqrstuv'],
    ['malformed', 'not a cookie'],
  ])('rejects a %s cookie', (_case, value) => {
    expect(keys.sessionKeyOf(value)).toBeUndefined()
  })

  it('rejects a cookie signed with another secret, or with a changed key', () => {
    const other = new PublicSessionKeys('another-secret-that-is-long-enough-11').newSession()
    expect(keys.sessionKeyOf(other.cookieValue)).toBeUndefined()
    const { cookieValue } = keys.newSession()
    const tampered = (cookieValue[0] === 'A' ? 'B' : 'A') + cookieValue.slice(1)
    expect(keys.sessionKeyOf(tampered)).toBeUndefined()
  })

  it('hashes an address the same way within a UTC day, differently across days', () => {
    const morning = new Date('2026-12-14T01:00:00Z')
    const evening = new Date('2026-12-14T23:00:00Z')
    const nextDay = new Date('2026-12-15T01:00:00Z')
    const hash = keys.clientHash('203.0.113.9', morning)
    expect(hash).not.toContain('203')
    expect(keys.clientHash('203.0.113.9', evening)).toBe(hash)
    expect(keys.clientHash('203.0.113.9', nextDay)).not.toBe(hash)
    expect(keys.clientHash('203.0.113.10', morning)).not.toBe(hash)
  })

  it('refuses a short secret', () => {
    expect(() => new PublicSessionKeys('short')).toThrow(
      'PUBLIC_SESSION_SECRET must be at least 32 characters.',
    )
  })
})

describe('loadPublicSessionKeys', () => {
  it('uses the configured secret', () => {
    const { cookieValue, sessionKey } = new PublicSessionKeys(secret).newSession()
    expect(loadPublicSessionKeys({ PUBLIC_SESSION_SECRET: secret }).sessionKeyOf(cookieValue)).toBe(
      sessionKey,
    )
  })

  it('is required in production', () => {
    expect(() => loadPublicSessionKeys({ NODE_ENV: 'production' })).toThrow(
      'PUBLIC_SESSION_SECRET is required in production.',
    )
  })

  it('falls back to a random secret outside production', () => {
    expect(loadPublicSessionKeys({ NODE_ENV: 'development' })).toBeInstanceOf(PublicSessionKeys)
  })
})

describe('cookieFrom', () => {
  it('finds the named cookie among others', () => {
    expect(cookieFrom(`a=1; ${PUBLIC_SESSION_COOKIE}=x.y; b=2`, PUBLIC_SESSION_COOKIE)).toBe('x.y')
  })

  it('returns undefined when it is absent', () => {
    expect(cookieFrom('a=1', PUBLIC_SESSION_COOKIE)).toBeUndefined()
    expect(cookieFrom(undefined, PUBLIC_SESSION_COOKIE)).toBeUndefined()
  })
})
