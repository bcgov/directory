import { DEFAULT_ISSUER, loadAuthConfig } from './auth.config'

describe('loadAuthConfig', () => {
  it('requires the client id', () => {
    expect(() => loadAuthConfig({})).toThrow('KEYCLOAK_CLIENT_ID is not set.')
    expect(() => loadAuthConfig({ KEYCLOAK_CLIENT_ID: '  ' })).toThrow()
  })

  it('defaults the issuer to the dev realm and the BC Services Card alias to the client id', () => {
    expect(loadAuthConfig({ KEYCLOAK_CLIENT_ID: 'abc' })).toEqual({
      issuer: DEFAULT_ISSUER,
      clientId: 'abc',
      idpAliases: { idir: 'bcgovidir', bcsc: 'abc' },
    })
  })

  it('reads the environment and trims a trailing slash from the issuer', () => {
    expect(
      loadAuthConfig({
        KEYCLOAK_ISSUER_URI: 'https://loginproxy.gov.bc.ca/auth/realms/standard/',
        KEYCLOAK_CLIENT_ID: 'abc',
        KEYCLOAK_IDIR_IDP_ALIAS: 'idir',
        KEYCLOAK_BCSC_IDP_ALIAS: 'bcsc-alias',
      }),
    ).toEqual({
      issuer: 'https://loginproxy.gov.bc.ca/auth/realms/standard',
      clientId: 'abc',
      idpAliases: { idir: 'idir', bcsc: 'bcsc-alias' },
    })
  })
})
