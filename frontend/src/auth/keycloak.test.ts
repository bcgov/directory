import type { User } from 'oidc-client-ts'
import {
  chainedLogoutUrl,
  ensureFreshUser,
  forceRenew,
  idpHint,
  needsRenewal,
  RENEW_WHEN_SECONDS_LEFT,
  siteminderLogoffUrl,
  STORED_TOKEN_MIN_SECONDS,
  storedAccessToken,
} from './keycloak'
import { sessionUserFrom } from './sessionUser'

const user = (expires_in: number | undefined, expired?: boolean) =>
  ({ expires_in, expired, access_token: 't', profile: {} }) as unknown as User

describe('needsRenewal', () => {
  it('renews at or under the headroom', () => {
    expect(needsRenewal(user(RENEW_WHEN_SECONDS_LEFT))).toBe(true)
    expect(needsRenewal(user(RENEW_WHEN_SECONDS_LEFT + 1))).toBe(false)
  })

  it('falls back to `expired` when the remaining time is unknown', () => {
    expect(needsRenewal(user(undefined, false))).toBe(false)
    expect(needsRenewal(user(undefined, undefined))).toBe(true)
  })
})

describe('storedAccessToken', () => {
  it('returns the token while it has time left, without renewing', () => {
    expect(storedAccessToken(user(STORED_TOKEN_MIN_SECONDS + 1, false))).toBe('t')
  })

  it('returns nothing when nearly expired, expired, unknown or signed out', () => {
    expect(storedAccessToken(user(STORED_TOKEN_MIN_SECONDS, false))).toBeUndefined()
    expect(storedAccessToken(user(100, true))).toBeUndefined()
    expect(storedAccessToken(user(undefined, false))).toBeUndefined()
    expect(storedAccessToken(null)).toBeUndefined()
  })
})

describe('ensureFreshUser', () => {
  it('returns null without renewing when nobody is signed in', async () => {
    const signinSilent = vi.fn()
    await expect(ensureFreshUser({ getUser: async () => null, signinSilent })).resolves.toBeNull()
    expect(signinSilent).not.toHaveBeenCalled()
  })

  it('renews only a nearly expired token', async () => {
    const fresh = user(300)
    const signinSilent = vi.fn(() => Promise.resolve(fresh))
    await expect(ensureFreshUser({ getUser: async () => fresh, signinSilent })).resolves.toBe(fresh)
    expect(signinSilent).not.toHaveBeenCalled()
    await expect(ensureFreshUser({ getUser: async () => user(10), signinSilent })).resolves.toBe(
      fresh,
    )
    expect(signinSilent).toHaveBeenCalledOnce()
  })
})

describe('ensureFreshUser failures', () => {
  it('rejects when the renewal fails', async () => {
    const signinSilent = vi.fn(() => Promise.reject(new Error('refresh refused')))
    await expect(ensureFreshUser({ getUser: async () => user(10), signinSilent })).rejects.toThrow(
      'refresh refused',
    )
  })

  it('rejects when the stored user cannot be read', async () => {
    const signinSilent = vi.fn()
    const getUser = vi.fn(() => Promise.reject(new Error('storage blocked')))
    await expect(ensureFreshUser({ getUser, signinSilent })).rejects.toThrow('storage blocked')
    expect(signinSilent).not.toHaveBeenCalled()
  })
})

describe('forceRenew', () => {
  it('renews whatever time the token has left', async () => {
    const renewed = user(3000)
    const signinSilent = vi.fn(() => Promise.resolve(renewed))
    await expect(forceRenew({ signinSilent })).resolves.toBe(renewed)
    expect(signinSilent).toHaveBeenCalledOnce()
  })

  it('rejects when the renewal fails', async () => {
    const signinSilent = vi.fn(() => Promise.reject(new Error('refresh refused')))
    await expect(forceRenew({ signinSilent })).rejects.toThrow('refresh refused')
  })
})

describe('idpHint', () => {
  afterEach(() => {
    window.config = {}
  })

  it('uses bcgovidir and the client id by default', () => {
    expect(idpHint('idir')).toBe('bcgovidir')
    expect(idpHint('bcsc')).toBe('test-client-id')
  })

  it('reads runtime overrides from window.config', async () => {
    window.config = { VITE_KEYCLOAK_IDIR_IDP_HINT: 'idir', VITE_KEYCLOAK_BCSC_IDP_HINT: 'bcsc-x' }
    vi.resetModules()
    const fresh = await import('./keycloak')
    expect(fresh.idpHint('idir')).toBe('idir')
    expect(fresh.idpHint('bcsc')).toBe('bcsc-x')
  })
})

describe('chained logout', () => {
  it('uses the production Siteminder only for the production realm', () => {
    expect(siteminderLogoffUrl('https://loginproxy.gov.bc.ca/auth/realms/standard')).toBe(
      'https://logon7.gov.bc.ca/clp-cgi/logoff.cgi',
    )
    expect(siteminderLogoffUrl('https://test.loginproxy.gov.bc.ca/auth/realms/standard')).toBe(
      'https://logontest7.gov.bc.ca/clp-cgi/logoff.cgi',
    )
  })

  it('goes through Siteminder, then Keycloak with the id token hint, then home', () => {
    const url = new URL(
      chainedLogoutUrl(
        'https://test.loginproxy.gov.bc.ca/auth/realms/standard/protocol/openid-connect/logout',
        {
          authority: 'https://test.loginproxy.gov.bc.ca/auth/realms/standard',
          client_id: 'test-client-id',
          post_logout_redirect_uri: 'https://directory-test.apps.gold.devops.gov.bc.ca/',
        },
        'id-token',
      ),
    )
    expect(url.origin + url.pathname).toBe('https://logontest7.gov.bc.ca/clp-cgi/logoff.cgi')
    expect(url.searchParams.get('retnow')).toBe('1')
    const keycloak = new URL(url.searchParams.get('returl')!)
    expect(keycloak.pathname).toBe('/auth/realms/standard/protocol/openid-connect/logout')
    expect(keycloak.searchParams.get('client_id')).toBe('test-client-id')
    expect(keycloak.searchParams.get('id_token_hint')).toBe('id-token')
    expect(keycloak.searchParams.get('post_logout_redirect_uri')).toBe(
      'https://directory-test.apps.gold.devops.gov.bc.ca/',
    )
  })
})

describe('sessionUserFrom', () => {
  it('maps a BC Services Card profile', () => {
    expect(
      sessionUserFrom({
        profile: {
          sub: 'abc@test-client-id',
          identity_provider: 'test-client-id',
          given_name: 'Sam',
          family_name: 'Lee',
        } as unknown as User['profile'],
      }),
    ).toEqual({
      userId: 'abc@test-client-id',
      displayName: 'Sam Lee',
      identityProvider: 'BCSC',
      roles: [],
    })
  })

  it('returns undefined for a provider the directory does not support', () => {
    expect(
      sessionUserFrom({
        profile: { sub: 'x', identity_provider: 'githubpublic' } as unknown as User['profile'],
      }),
    ).toBeUndefined()
  })
})
