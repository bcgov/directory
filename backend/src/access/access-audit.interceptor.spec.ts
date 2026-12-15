import {
  HttpCode,
  NotFoundException,
  type CallHandler,
  type ExecutionContext,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { firstValueFrom, of, throwError } from 'rxjs'
import type { Mock } from 'vitest'
import type { SessionUser } from '@directory/shared'
import { ACCESS_DEFAULTS, type AccessConfig } from './access.config'
import { AccessAuditInterceptor } from './access-audit.interceptor'
import type { AccessAuditRepository, AuditRow } from './access-audit.repository'
import { AccessRefusedException } from './access-refused.exception'
import { AuditAction, type AuditActionCode } from './audit-action.decorator'
import { recordAuditDetail } from './audit-detail'
import { PUBLIC_SESSION_COOKIE, PublicSessionKeys } from './public-session'

const user: SessionUser = {
  userId: 'guid@bcgovidir',
  displayName: 'Jane Doe',
  identityProvider: 'IDIR',
  roles: [],
}
const session = { directoryUserId: 7, userSessionId: 11n }
const requestId = '0b6f3c2e-8f1a-4d2b-9c3e-5a6b7c8d9e0f'

const keys = new PublicSessionKeys('a-test-secret-that-is-long-enough-000')

class Handlers {
  @AuditAction('PROFILE_VIEW')
  view() {}

  @AuditAction('SEARCH')
  search() {}

  @AuditAction('ME')
  me() {}

  undecorated() {}

  @HttpCode(204)
  @AuditAction('ME')
  noContent() {}
}

type Fake = { [K in keyof AccessAuditRepository]: Mock<AccessAuditRepository[K]> }

const lookupActions: Record<string, boolean> = { PROFILE_VIEW: true, ME: false, API_REQUEST: false }
const publicLookupActions: Record<string, boolean> = { PROFILE_VIEW: true, SEARCH: true }

const fakeRepository = (overrides: Partial<Fake> = {}): Fake => ({
  countsAsLookup: vi.fn((code: AuditActionCode, audience) =>
    Promise.resolve(
      audience === 'public' ? (publicLookupActions[code] ?? false) : (lookupActions[code] ?? false),
    ),
  ),
  touchPublicSession: vi.fn(() => Promise.resolve(31n)),
  startPublicSession: vi.fn(() => Promise.resolve(41n)),
  countClientRequest: vi.fn(() => Promise.resolve(true)),
  countPublicLookup: vi.fn(() => Promise.resolve({ lookupCount: 1, lookupLimit: 20 })),
  identify: vi.fn(() => Promise.resolve(session)),
  countLookup: vi.fn(() => Promise.resolve({ lookupCount: 1, lookupLimit: 20 })),
  insertAudit: vi.fn((_row: AuditRow) => Promise.resolve(101n)),
  lookupCounts: vi.fn(() => Promise.resolve({ hour: 1, day: 1, week: 1 })),
  recordThresholdEvent: vi.fn(() => Promise.resolve(501n)),
  ...overrides,
})

const setup = (
  handler: keyof Handlers,
  repository: Fake = fakeRepository(),
  config: AccessConfig = ACCESS_DEFAULTS,
  request: Record<string, unknown> = {},
) => {
  const interceptor = new AccessAuditInterceptor(
    new Reflector(),
    repository as unknown as AccessAuditRepository,
    config,
    keys,
  )
  const req = {
    method: 'GET',
    baseUrl: '',
    route: { path: '/api/v1/people/:publicId' },
    requestId,
    user,
    ssoSessionId: 'sid-1',
    ip: '203.0.113.9',
    headers: {},
    ...request,
  }
  const res = { cookie: vi.fn() }
  const context = {
    getType: () => 'http',
    getHandler: () => Handlers.prototype[handler],
    getClass: () => Handlers,
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
  } as unknown as ExecutionContext
  const run = (next: CallHandler) => firstValueFrom(interceptor.intercept(context, next))
  return { interceptor, context, req, res, run, repository }
}

const ok = (body: unknown = { ok: true }): CallHandler => ({ handle: () => of(body) })

const anonymous = { user: undefined, ssoSessionId: undefined }

describe('AccessAuditInterceptor', () => {
  it('passes public requests to handlers without @AuditAction through without touching the database', async () => {
    const repository = fakeRepository()
    const { run } = setup('undecorated', repository, ACCESS_DEFAULTS, anonymous)
    await expect(run(ok('public'))).resolves.toBe('public')
    for (const method of Object.values(repository)) expect(method).not.toHaveBeenCalled()
  })

  it('audits a signed-in request with its user type, session, action and route template', async () => {
    const { run, repository } = setup('me')
    await expect(run(ok({ me: 1 }))).resolves.toEqual({ me: 1 })
    expect(repository.identify).toHaveBeenCalledWith('IDIR', 'guid@bcgovidir', 'sid-1', 20)
    expect(repository.countLookup).not.toHaveBeenCalled()
    expect(repository.insertAudit).toHaveBeenCalledExactlyOnceWith({
      requestId,
      userTypeCode: 'IDIR',
      action: 'ME',
      httpMethod: 'GET',
      route: '/api/v1/people/:publicId',
      session,
      outcome: 'ALLOWED',
      statusCode: 200,
    })
  })

  it('audits an undecorated guarded route as API_REQUEST', async () => {
    const { run, repository } = setup('undecorated')
    await run(ok())
    expect(repository.insertAudit.mock.calls[0]?.[0]).toMatchObject({ action: 'API_REQUEST' })
  })

  it('records the declared status code', async () => {
    const { run, repository } = setup('noContent')
    await run(ok(undefined))
    expect(repository.insertAudit.mock.calls[0]?.[0]).toMatchObject({ statusCode: 204 })
  })

  it('opens new sessions with the configured limit', async () => {
    const { run, repository } = setup('me', fakeRepository(), {
      ...ACCESS_DEFAULTS,
      sessionLookupLimit: 3,
    })
    await run(ok())
    expect(repository.identify).toHaveBeenCalledWith('IDIR', 'guid@bcgovidir', 'sid-1', 3)
  })

  it('counts a lookup and records the profile the handler names', async () => {
    const { run, repository, req } = setup('view')
    const next: CallHandler = {
      handle: () => {
        recordAuditDetail(req as never, { subjectPersonId: 42 })
        return of({ profile: true })
      },
    }
    await expect(run(next)).resolves.toEqual({ profile: true })
    expect(repository.countLookup).toHaveBeenCalledWith(11n)
    expect(repository.insertAudit.mock.calls[0]?.[0]).toMatchObject({
      action: 'PROFILE_VIEW',
      outcome: 'ALLOWED',
      subjectPersonId: 42,
    })
    expect(repository.recordThresholdEvent).not.toHaveBeenCalled()
  })

  it('refuses a lookup once the session limit is reached, audits it, and never runs the handler', async () => {
    const repository = fakeRepository({ countLookup: vi.fn(() => Promise.resolve(undefined)) })
    const { run } = setup('view', repository)
    const handle = vi.fn(() => of('profile'))
    const error = await run({ handle }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(AccessRefusedException)
    expect((error as AccessRefusedException).getStatus()).toBe(429)
    expect((error as AccessRefusedException).getResponse()).toEqual({
      code: 'LIMIT_REACHED',
      requestId,
    })
    expect(handle).not.toHaveBeenCalled()
    expect(repository.insertAudit).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        outcome: 'LIMIT_REACHED',
        statusCode: 429,
        action: 'PROFILE_VIEW',
      }),
    )
  })

  it('records a SESSION_LOOKUPS event on the lookup that reaches the limit', async () => {
    const repository = fakeRepository({
      countLookup: vi.fn(() => Promise.resolve({ lookupCount: 20, lookupLimit: 20 })),
    })
    const { run } = setup('view', repository)
    await run(ok())
    expect(repository.recordThresholdEvent).toHaveBeenCalledExactlyOnceWith({
      code: 'SESSION_LOOKUPS',
      threshold: 20,
      observedCount: 20,
      window: null,
      session,
      requestAuditId: 101n,
    })
  })

  it('records each rolling threshold the user has reached, with its window', async () => {
    const repository = fakeRepository({
      lookupCounts: vi.fn(() => Promise.resolve({ hour: 20, day: 150, week: 499 })),
    })
    const { run } = setup('view', repository)
    await run(ok())
    const recorded = repository.recordThresholdEvent.mock.calls.map(([event]) => [
      event.code,
      event.window,
    ])
    expect(recorded).toEqual([
      ['ALERT_HOUR', '1 hour'],
      ['ALERT_DAY', '24 hours'],
      ['REVOKE_DAY', '24 hours'],
    ])
  })

  it('audits a handler error with its status and rethrows it', async () => {
    const { run, repository } = setup('view')
    const failing: CallHandler = { handle: () => throwError(() => new NotFoundException()) }
    await expect(run(failing)).rejects.toBeInstanceOf(NotFoundException)
    expect(repository.insertAudit).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ outcome: 'ERROR', statusCode: 404 }),
    )
  })

  it('audits an unexpected error as a 500', async () => {
    const { run, repository } = setup('me')
    await expect(run({ handle: () => throwError(() => new Error('boom')) })).rejects.toThrow('boom')
    expect(repository.insertAudit.mock.calls[0]?.[0]).toMatchObject({
      outcome: 'ERROR',
      statusCode: 500,
    })
  })

  it('keeps the original error when the audit row for it cannot be written', async () => {
    const repository = fakeRepository({
      insertAudit: vi.fn(() => Promise.resolve(Promise.reject(new Error('db down')))),
    })
    const { run } = setup('me', repository)
    await expect(
      run({ handle: () => throwError(() => new NotFoundException()) }),
    ).rejects.toBeInstanceOf(NotFoundException)
  })

  it('fails closed: no response when the audit row cannot be written', async () => {
    const repository = fakeRepository({
      insertAudit: vi.fn(() => Promise.resolve(Promise.reject(new Error('db down')))),
    })
    const { run } = setup('view', repository)
    await expect(run(ok('profile'))).rejects.toThrow('db down')
    expect(repository.insertAudit).toHaveBeenCalledTimes(1)
  })

  it('fails closed when the session cannot be identified', async () => {
    const repository = fakeRepository({
      identify: vi.fn(() => Promise.resolve(Promise.reject(new Error('db down')))),
    })
    const handle = vi.fn(() => of('profile'))
    const { run } = setup('view', repository)
    await expect(run({ handle })).rejects.toThrow('db down')
    expect(handle).not.toHaveBeenCalled()
  })

  it('refuses a signed-in request with no request id', () => {
    const { interceptor, context } = setup('me', fakeRepository(), ACCESS_DEFAULTS, {
      requestId: undefined,
    })
    expect(() => interceptor.intercept(context, ok())).toThrow('Internal Server Error')
  })

  it('never puts the URL or query string in the audit row', async () => {
    const { run, repository } = setup('me', fakeRepository(), ACCESS_DEFAULTS, {
      originalUrl: '/api/v1/people/abc?q=jane',
      url: '/api/v1/people/abc?q=jane',
    })
    await run(ok())
    expect(
      JSON.stringify(repository.insertAudit.mock.calls, (_k, v: unknown) =>
        typeof v === 'bigint' ? v.toString() : v,
      ),
    ).not.toContain('jane')
  })

  describe('public requests (ADR 0022)', () => {
    const cookieHeader = (value: string) => ({
      cookie: `other=1; ${PUBLIC_SESSION_COOKIE}=${value}`,
    })

    it('starts a session, sets the cookie, counts the search and audits it as PUBLIC', async () => {
      const { run, res, repository } = setup('search', fakeRepository(), ACCESS_DEFAULTS, anonymous)
      await expect(run(ok('results'))).resolves.toBe('results')

      const clientHash = keys.clientHash('203.0.113.9')
      expect(repository.countClientRequest).toHaveBeenCalledWith(clientHash, 1000)
      const [sessionKey, hash, limit, perHour] = repository.startPublicSession.mock.calls[0]!
      expect([hash, limit, perHour]).toEqual([clientHash, 20, 30])
      expect(res.cookie).toHaveBeenCalledExactlyOnceWith(
        PUBLIC_SESSION_COOKIE,
        expect.stringMatching(new RegExp(`^${sessionKey}\\.`)),
        { httpOnly: true, secure: true, sameSite: 'strict', path: '/' },
      )
      expect(repository.countPublicLookup).toHaveBeenCalledWith(41n)
      expect(repository.identify).not.toHaveBeenCalled()
      expect(repository.insertAudit).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          userTypeCode: 'PUBLIC',
          action: 'SEARCH',
          session: { publicSessionId: 41n },
          outcome: 'ALLOWED',
        }),
      )
    })

    it('never stores or logs the address itself', async () => {
      const { run, repository } = setup('search', fakeRepository(), ACCESS_DEFAULTS, anonymous)
      await run(ok())
      const calls = JSON.stringify(
        Object.values(repository).map((method: Mock) => method.mock.calls),
        (_key, value: unknown) => (typeof value === 'bigint' ? String(value) : value),
      )
      expect(calls).not.toContain('203.0.113.9')
    })

    it('reuses the session from a valid cookie, and sets no new cookie', async () => {
      const { cookieValue, sessionKey } = keys.newSession()
      const { run, res, repository } = setup('search', fakeRepository(), ACCESS_DEFAULTS, {
        ...anonymous,
        headers: cookieHeader(cookieValue),
      })
      await run(ok())
      expect(repository.touchPublicSession).toHaveBeenCalledWith(sessionKey)
      expect(repository.startPublicSession).not.toHaveBeenCalled()
      expect(res.cookie).not.toHaveBeenCalled()
      expect(repository.countPublicLookup).toHaveBeenCalledWith(31n)
    })

    it('ignores a forged cookie and starts a new session', async () => {
      const { sessionKey } = keys.newSession()
      const forged = `${sessionKey}.${'A'.repeat(43)}`
      const { run, res, repository } = setup('search', fakeRepository(), ACCESS_DEFAULTS, {
        ...anonymous,
        headers: cookieHeader(forged),
      })
      await run(ok())
      expect(repository.touchPublicSession).not.toHaveBeenCalled()
      expect(repository.startPublicSession).toHaveBeenCalledOnce()
      expect(res.cookie).toHaveBeenCalledOnce()
    })

    it('starts a new session when the cookie is valid but the session is unknown', async () => {
      const { cookieValue } = keys.newSession()
      const repository = fakeRepository({
        touchPublicSession: vi.fn(() => Promise.resolve(undefined)),
      })
      const { run } = setup('search', repository, ACCESS_DEFAULTS, {
        ...anonymous,
        headers: cookieHeader(cookieValue),
      })
      await run(ok())
      expect(repository.startPublicSession).toHaveBeenCalledOnce()
    })

    it('refuses with CLIENT_LIMIT_REACHED once the address has used its hourly requests', async () => {
      const repository = fakeRepository({ countClientRequest: vi.fn(() => Promise.resolve(false)) })
      const handle = vi.fn(() => of('never'))
      const { run, res } = setup('search', repository, ACCESS_DEFAULTS, anonymous)
      const error = await run({ handle }).catch((e: unknown) => e)
      expect(error).toBeInstanceOf(AccessRefusedException)
      expect((error as AccessRefusedException).getStatus()).toBe(429)
      expect((error as AccessRefusedException).getResponse()).toEqual({
        code: 'CLIENT_LIMIT_REACHED',
        requestId,
      })
      expect(handle).not.toHaveBeenCalled()
      expect(repository.startPublicSession).not.toHaveBeenCalled()
      expect(res.cookie).not.toHaveBeenCalled()
      expect(repository.insertAudit).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          userTypeCode: 'PUBLIC',
          session: { publicSessionId: null },
          outcome: 'CLIENT_LIMIT_REACHED',
          statusCode: 429,
        }),
      )
    })

    it('refuses with CLIENT_LIMIT_REACHED when the address may start no more sessions', async () => {
      const repository = fakeRepository({
        startPublicSession: vi.fn(() => Promise.resolve(undefined)),
      })
      const { run, res } = setup('search', repository, ACCESS_DEFAULTS, anonymous)
      await expect(run(ok())).rejects.toMatchObject({ code: 'CLIENT_LIMIT_REACHED' })
      expect(res.cookie).not.toHaveBeenCalled()
      expect(repository.insertAudit).toHaveBeenCalledWith(
        expect.objectContaining({ session: { publicSessionId: null } }),
      )
    })

    it('refuses with LIMIT_REACHED once the public session has used its lookups', async () => {
      const repository = fakeRepository({
        countPublicLookup: vi.fn(() => Promise.resolve(undefined)),
      })
      const { run } = setup('search', repository, ACCESS_DEFAULTS, anonymous)
      await expect(run(ok())).rejects.toMatchObject({ code: 'LIMIT_REACHED' })
      expect(repository.insertAudit).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ session: { publicSessionId: 41n }, outcome: 'LIMIT_REACHED' }),
      )
    })

    it('does not count a public request to an action that is not a public lookup', async () => {
      const { run, repository } = setup('me', fakeRepository(), ACCESS_DEFAULTS, anonymous)
      await run(ok())
      expect(repository.countPublicLookup).not.toHaveBeenCalled()
      expect(repository.insertAudit).toHaveBeenCalledOnce()
    })

    it('counts a signed-in search under the SSO session, not a public one', async () => {
      const { run, res, repository } = setup('search')
      await run(ok())
      expect(repository.identify).toHaveBeenCalledOnce()
      expect(repository.startPublicSession).not.toHaveBeenCalled()
      expect(repository.countClientRequest).not.toHaveBeenCalled()
      expect(res.cookie).not.toHaveBeenCalled()
    })
  })
})
