import { VersioningType, type INestApplication } from '@nestjs/common'
import { APP_INTERCEPTOR } from '@nestjs/core'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { ZodResponseInterceptor } from '../common/zod/zod-response.interceptor'
import { PrismaService } from '../prisma.service'
import { ProgramsModule } from './programs.module'
import { ProgramsRepository } from './programs.repository'

describe('GET /api/v1/programs', () => {
  let app: INestApplication
  const findActivePublic = vi.fn<ProgramsRepository['findActivePublic']>()

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ProgramsModule],
      providers: [{ provide: APP_INTERCEPTOR, useClass: ZodResponseInterceptor }],
    })
      .overrideProvider(ProgramsRepository)
      .useValue({ findActivePublic })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile()
    app = moduleRef.createNestApplication()
    app.setGlobalPrefix('api')
    app.enableVersioning({ type: VersioningType.URI, prefix: 'v' })
    await app.init()
  })

  afterAll(() => app.close())

  beforeEach(() => {
    findActivePublic.mockReset()
    findActivePublic.mockResolvedValue({
      rows: [
        {
          publicId: '3f2b8c1e-6a4d-4c1a-9d0e-5b7a1c2d3e4f',
          name: 'Fire information line',
          description: 'Wildfire updates.',
          isUrgent: false,
          isAvailable24h: false,
          organizationName: null,
          contactMethods: [],
        },
      ],
      total: 1,
    })
  })

  it('answers without a sign-in', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/programs?q=fire').expect(200)
    expect(response.body).toEqual({
      items: [
        {
          publicId: '3f2b8c1e-6a4d-4c1a-9d0e-5b7a1c2d3e4f',
          name: 'Fire information line',
          description: 'Wildfire updates.',
          organizationName: null,
          urgent: false,
          available24h: false,
          contactMethods: [],
        },
      ],
      page: 1,
      pageSize: 10,
      total: 1,
    })
    expect(findActivePublic).toHaveBeenCalledWith(expect.objectContaining({ text: 'fire' }))
  })

  const longQuery = 'zzcanaryzz'.padEnd(101, 'z')
  it.each([
    ['a page below 1', 'page=-424242', '424242'],
    ['a non-numeric page', 'page=abc', 'abc'],
    ['a 101-character q', `q=${longQuery}`, 'zzcanaryzz'],
    ['a repeated q', 'q=repeatcanary1&q=repeatcanary2', 'repeatcanary'],
  ])('rejects %s with a 400 that does not echo it', async (_name, query, canary) => {
    const response = await request(app.getHttpServer()).get(`/api/v1/programs?${query}`).expect(400)
    expect(findActivePublic).not.toHaveBeenCalled()
    expect(JSON.stringify(response.body)).not.toContain(canary)
  })
})
