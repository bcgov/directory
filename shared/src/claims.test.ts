import { parseIdentityProvider, toSessionUser } from './claims.js'

const BCSC = 'test-client-id'
const aliases = { idir: 'bcgovidir', bcsc: BCSC }

describe('parseIdentityProvider', () => {
  it.each([
    [{ identity_provider: 'bcgovidir' }, 'IDIR'],
    [{ identity_provider: 'BCGOVIDIR' }, 'IDIR'],
    [{ preferred_username: 'abc@bcgovidir' }, 'IDIR'],
    [{ identity_provider: BCSC }, 'BCSC'],
    [{ preferred_username: `abc@${BCSC}` }, 'BCSC'],
    // Other realm aliases are refused, even other flavours of IDIR.
    [{ identity_provider: 'azureidir' }, undefined],
    [{ identity_provider: 'idir' }, undefined],
    [{ identity_provider: 'bceidbusiness' }, undefined],
    [{}, undefined],
  ])('%j -> %s', (claims, expected) => {
    expect(parseIdentityProvider(claims, aliases)).toBe(expected)
  })
})

describe('toSessionUser', () => {
  it('maps an IDIR token', () => {
    expect(
      toSessionUser(
        {
          sub: 'guid@bcgovidir',
          preferred_username: 'guid@bcgovidir',
          identity_provider: 'bcgovidir',
          display_name: 'Doe, Jane CITZ:EX',
          email: 'jane.doe@gov.bc.ca',
          client_roles: ['DIRECTORY_ADMIN', 42],
        },
        aliases,
      ),
    ).toEqual({
      userId: 'guid@bcgovidir',
      displayName: 'Doe, Jane CITZ:EX',
      email: 'jane.doe@gov.bc.ca',
      identityProvider: 'IDIR',
      roles: ['DIRECTORY_ADMIN'],
    })
  })

  it('builds a display name from given and family names when no display name is sent', () => {
    const user = toSessionUser(
      { sub: `x@${BCSC}`, identity_provider: BCSC, given_name: 'Sam', family_name: 'Lee' },
      aliases,
    )
    expect(user?.displayName).toBe('Sam Lee')
    expect(user?.email).toBeUndefined()
    expect(user?.roles).toEqual([])
  })

  it('refuses unsupported providers', () => {
    expect(toSessionUser({ sub: 'x', identity_provider: 'githubpublic' }, aliases)).toBeUndefined()
  })
})
