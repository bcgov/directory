import { UnauthorizedException, type ExecutionContext } from '@nestjs/common'
import { AuthGuard, OptionalAuthGuard } from './auth.guard'
import { InvalidTokenError, type TokenVerifierService } from './token-verifier.service'

const user = {
  userId: 'guid@bcgovidir',
  displayName: 'Jane Doe',
  identityProvider: 'IDIR' as const,
  roles: [],
}

const contextFor = (request: Record<string, unknown>) =>
  ({ switchToHttp: () => ({ getRequest: () => request }) }) as unknown as ExecutionContext

const guardWith = (verify: TokenVerifierService['verify']) =>
  new AuthGuard({ verify } as unknown as TokenVerifierService)

const withToken = (token: string) => contextFor({ headers: { authorization: `Bearer ${token}` } })

describe('AuthGuard', () => {
  it('attaches the verified user and SSO session', async () => {
    const verify = vi.fn(() => Promise.resolve({ user, ssoSessionId: 'sid-1' }))
    const request: Record<string, unknown> = { headers: { authorization: 'Bearer good' } }
    await expect(guardWith(verify).canActivate(contextFor(request))).resolves.toBe(true)
    expect(verify).toHaveBeenCalledWith('good')
    expect(request.user).toEqual(user)
    expect(request.ssoSessionId).toBe('sid-1')
  })

  it('refuses a request with no bearer token', async () => {
    const verify = vi.fn(() => Promise.resolve({ user, ssoSessionId: 'sid-1' }))
    await expect(guardWith(verify).canActivate(contextFor({ headers: {} }))).rejects.toBeInstanceOf(
      UnauthorizedException,
    )
    expect(verify).not.toHaveBeenCalled()
  })

  it('refuses an invalid token', async () => {
    const guard = guardWith(() => Promise.reject(new InvalidTokenError('expired')))
    await expect(guard.canActivate(withToken('bad'))).rejects.toBeInstanceOf(UnauthorizedException)
  })

  it('lets unexpected errors through', async () => {
    const guard = guardWith(() => Promise.reject(new Error('boom')))
    await expect(guard.canActivate(withToken('x'))).rejects.toThrow('boom')
  })
})

describe('OptionalAuthGuard', () => {
  const optionalWith = (verify: TokenVerifierService['verify']) =>
    new OptionalAuthGuard({ verify } as unknown as TokenVerifierService)

  it('lets a request with no Authorization header through as public', async () => {
    const verify = vi.fn(() => Promise.resolve({ user, ssoSessionId: 'sid-1' }))
    const request: Record<string, unknown> = { headers: {} }
    await expect(optionalWith(verify).canActivate(contextFor(request))).resolves.toBe(true)
    expect(verify).not.toHaveBeenCalled()
    expect(request.user).toBeUndefined()
  })

  it('signs in a request with a valid token', async () => {
    const verify = vi.fn(() => Promise.resolve({ user, ssoSessionId: 'sid-1' }))
    const request: Record<string, unknown> = { headers: { authorization: 'Bearer good' } }
    await expect(optionalWith(verify).canActivate(contextFor(request))).resolves.toBe(true)
    expect(request.user).toEqual(user)
    expect(request.ssoSessionId).toBe('sid-1')
  })

  it('refuses an invalid token rather than treating it as public', async () => {
    const guard = optionalWith(() => Promise.reject(new InvalidTokenError('expired')))
    await expect(guard.canActivate(withToken('bad'))).rejects.toBeInstanceOf(UnauthorizedException)
  })

  it('refuses a malformed Authorization header', async () => {
    const verify = vi.fn(() => Promise.resolve({ user, ssoSessionId: 'sid-1' }))
    const request = { headers: { authorization: 'Basic abc' } }
    await expect(optionalWith(verify).canActivate(contextFor(request))).rejects.toBeInstanceOf(
      UnauthorizedException,
    )
    expect(verify).not.toHaveBeenCalled()
  })
})
