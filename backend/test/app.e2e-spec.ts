import request from 'supertest'
import type { App } from 'supertest/types'
import { Test } from '@nestjs/testing'
import { VersioningType, type INestApplication } from '@nestjs/common'
import { AppModule } from '../src/app.module'
import { TokenVerifierService } from '../src/auth/token-verifier.service'

describe('App (e2e)', () => {
  let app: INestApplication<App>
  const verify = vi.fn()

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TokenVerifierService)
      .useValue({ verify })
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
      userId: 'guid@bcgovidir',
      displayName: 'Jane Doe',
      identityProvider: 'IDIR',
      roles: [],
      notInSchema: true,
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
})
