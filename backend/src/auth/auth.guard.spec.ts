import { UnauthorizedException, type ExecutionContext } from '@nestjs/common'
import { AuthGuard } from './auth.guard'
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
  it('attaches the verified user', async () => {
    const verify = vi.fn(async () => user)
    const request: Record<string, unknown> = { headers: { authorization: 'Bearer good' } }
    await expect(guardWith(verify).canActivate(contextFor(request))).resolves.toBe(true)
    expect(verify).toHaveBeenCalledWith('good')
    expect(request.user).toEqual(user)
  })

  it('refuses a request with no bearer token', async () => {
    const verify = vi.fn(async () => user)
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
