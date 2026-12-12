import { ApiContractError, parseWithSchema } from './parse.js'
import { programSearchQuerySchema, sessionUserSchema } from './index.js'

describe('parseWithSchema', () => {
  it('returns the parsed value and strips unknown keys', () => {
    const user = parseWithSchema(sessionUserSchema, {
      userId: 'abc@bcgovidir',
      displayName: 'Jane Doe',
      identityProvider: 'IDIR',
      roles: [],
      extra: 'ignored',
    })
    expect(user).toEqual({
      userId: 'abc@bcgovidir',
      displayName: 'Jane Doe',
      identityProvider: 'IDIR',
      roles: [],
    })
  })

  it('applies defaults', () => {
    expect(parseWithSchema(programSearchQuerySchema, {})).toEqual({ q: '', page: 1 })
  })

  it('throws ApiContractError naming the failing path', () => {
    expect(() =>
      parseWithSchema(sessionUserSchema, { userId: 'x', identityProvider: 'GITHUB' }, 'GET /me'),
    ).toThrow(ApiContractError)
    try {
      parseWithSchema(sessionUserSchema, { userId: 'x', identityProvider: 'GITHUB' }, 'GET /me')
    } catch (error) {
      expect((error as Error).message).toMatch(/^GET \/me did not match its schema: /)
      expect((error as Error).message).toContain('identityProvider')
    }
  })
})
