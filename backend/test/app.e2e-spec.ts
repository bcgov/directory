import request from 'supertest'
import type { App } from 'supertest/types'
import { Test } from '@nestjs/testing'
import { VersioningType, type INestApplication } from '@nestjs/common'
import { AppModule } from '../src/app.module'
import { InvalidTokenError, TokenVerifierService } from '../src/auth/token-verifier.service'
import { AccessAuditRepository } from '../src/access/access-audit.repository'
import { SearchService } from '../src/search/search.service'

describe('App (e2e)', () => {
  let app: INestApplication<App>
  const verify = vi.fn()
  const session = { directoryUserId: 1, userSessionId: 1n }
  const audit = {
    // As in audit_action: only a public search counts here.
    countsAsLookup: vi.fn((action: string, audience: string) =>
      Promise.resolve(action === 'SEARCH' && audience === 'public'),
    ),
    identify: vi.fn(() => Promise.resolve(session)),
    countLookup: vi.fn(),
    insertAudit: vi.fn(() => Promise.resolve(1n)),
    lookupCounts: vi.fn(),
    recordThresholdEvent: vi.fn(),
    touchPublicSession: vi.fn((): Promise<bigint | undefined> => Promise.resolve(undefined)),
    startPublicSession: vi.fn(() => Promise.resolve(9n)),
    countClientRequest: vi.fn(() => Promise.resolve(true)),
    countPublicLookup: vi.fn(() => Promise.resolve({ lookupCount: 1, lookupLimit: 20 })),
  }
  const searchService = {
    search: vi.fn(() => Promise.resolve({ items: [], page: 1, pageSize: 10, total: 0 })),
  }

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TokenVerifierService)
      .useValue({ verify })
      .overrideProvider(AccessAuditRepository)
      .useValue(audit)
      .overrideProvider(SearchService)
      .useValue(searchService)
      .compile()

    app = moduleFixture.createNestApplication()
    app.setGlobalPrefix('api')
    app.enableVersioning({ type: VersioningType.URI, prefix: 'v' })
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  it('GET /api', () =>
    request(app.getHttpServer()).get('/api').expect(200).expect('Backend is live!'))

  it('GET /api/v1/me without a token is 401', () =>
    request(app.getHttpServer()).get('/api/v1/me').expect(401))

  it('GET /api/v1/me returns the verified user, shaped by the shared schema', async () => {
    verify.mockResolvedValue({
      user: {
        userId: 'guid@bcgovidir',
        displayName: 'Jane Doe',
        identityProvider: 'IDIR',
        roles: [],
        notInSchema: true,
      },
      ssoSessionId: 'sid-1',
    })
    const response = await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Authorization', 'Bearer token')
      .expect(200)
    expect(response.body).toEqual({
      userId: 'guid@bcgovidir',
      displayName: 'Jane Doe',
      identityProvider: 'IDIR',
      roles: [],
    })
  })

  it('GET /api/v1/me is audited as ME, with the request id it returns and the route template', async () => {
    audit.insertAudit.mockClear()
    verify.mockResolvedValue({
      user: {
        userId: 'guid@bcgovidir',
        displayName: 'Jane Doe',
        identityProvider: 'IDIR',
        roles: [],
      },
      ssoSessionId: 'sid-1',
    })
    const response = await request(app.getHttpServer())
      .get('/api/v1/me?ignored=1')
      .set('Authorization', 'Bearer token')
      .set('X-Request-Id', 'client-chosen')
      .expect(200)
    const requestId = response.headers['x-request-id']
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/)
    expect(audit.identify).toHaveBeenCalledWith('IDIR', 'guid@bcgovidir', 'sid-1', 20)
    expect(audit.insertAudit).toHaveBeenCalledExactlyOnceWith({
      requestId,
      userTypeCode: 'IDIR',
      action: 'ME',
      httpMethod: 'GET',
      route: '/api/v1/me',
      session,
      outcome: 'ALLOWED',
      statusCode: 200,
    })
  })

  it('public requests are not audited but still get a request id', async () => {
    audit.insertAudit.mockClear()
    const response = await request(app.getHttpServer()).get('/api').expect(200)
    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/)
    expect(audit.insertAudit).not.toHaveBeenCalled()
  })

  describe('search, for everyone (ADR 0022)', () => {
    beforeEach(() => {
      for (const fn of Object.values(audit)) fn.mockClear()
    })

    it('not signed in: starts a public session cookie and audits the search as PUBLIC', async () => {
      const response = await request(app.getHttpServer()).get('/api/v1/search?q=fire').expect(200)
      const cookie = response.headers['set-cookie']?.[0] ?? ''
      expect(cookie).toMatch(
        /^__Host-dir_ps=[\w-]{22}\.[\w-]{43}; Path=\/; HttpOnly; Secure; SameSite=Strict$/,
      )
      expect(audit.identify).not.toHaveBeenCalled()
      expect(audit.countPublicLookup).toHaveBeenCalledWith(9n)
      expect(audit.insertAudit).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          userTypeCode: 'PUBLIC',
          action: 'SEARCH',
          route: '/api/v1/search',
          session: { publicSessionId: 9n },
          resultCount: 0,
          outcome: 'ALLOWED',
        }),
      )
    })

    it('a result with a minister and deputy is audited with no name or person data', async () => {
      const ministry = {
        type: 'ministry' as const,
        publicId: '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21',
        name: 'Ministry of Forests',
        leader: { role: 'minister' as const, name: 'Yarrow Imaginary', acting: false },
        deputy: { name: 'Tatum Sample', acting: true },
      }
      searchService.search.mockResolvedValueOnce({
        items: [ministry],
        page: 1,
        pageSize: 10,
        total: 1,
      } as never)
      const response = await request(app.getHttpServer()).get('/api/v1/search?q=fire').expect(200)
      expect(response.body).toMatchObject({ items: [{ leader: ministry.leader }] })
      expect(audit.insertAudit).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ action: 'SEARCH', resultCount: 1 }),
      )
      const written = JSON.stringify(audit.insertAudit.mock.calls, (_key, value: unknown) =>
        typeof value === 'bigint' ? value.toString() : value,
      )
      for (const leaked of ['Yarrow', 'Imaginary', 'Tatum', 'Sample', 'Forests', 'fire']) {
        expect(written).not.toContain(leaked)
      }
    })

    it('signed in: audits the search under the SSO session, with no public cookie', async () => {
      verify.mockResolvedValue({
        user: {
          userId: 'guid@bcgovidir',
          displayName: 'Jane',
          identityProvider: 'IDIR',
          roles: [],
        },
        ssoSessionId: 'sid-1',
      })
      const response = await request(app.getHttpServer())
        .get('/api/v1/search?q=fire')
        .set('Authorization', 'Bearer token')
        .expect(200)
      expect(response.headers['set-cookie']).toBeUndefined()
      expect(audit.startPublicSession).not.toHaveBeenCalled()
      expect(audit.insertAudit).toHaveBeenCalledWith(
        expect.objectContaining({ userTypeCode: 'IDIR', action: 'SEARCH', session }),
      )
    })

    it('an invalid token is refused, not treated as public', async () => {
      verify.mockRejectedValue(new InvalidTokenError('bad'))
      await request(app.getHttpServer())
        .get('/api/v1/search?q=fire')
        .set('Authorization', 'Bearer bad')
        .expect(401)
      expect(audit.insertAudit).not.toHaveBeenCalled()
    })

    it('over a public limit: 429 with the refusal body and no search', async () => {
      audit.countPublicLookup.mockResolvedValueOnce(undefined as never)
      searchService.search.mockClear()
      const response = await request(app.getHttpServer()).get('/api/v1/search?q=fire').expect(429)
      expect(response.body).toEqual({
        code: 'LIMIT_REACHED',
        requestId: response.headers['x-request-id'],
      })
      expect(searchService.search).not.toHaveBeenCalled()
    })
  })
})
