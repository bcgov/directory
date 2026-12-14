import { VersioningType, type INestApplication } from '@nestjs/common'
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import type { App } from 'supertest/types'
import { NotFoundFilter } from '../common/not-found.filter'
import { ZodResponseInterceptor } from '../common/zod/zod-response.interceptor'
import { PrismaService } from '../prisma.service'
import { ProgramsRepository } from '../programs/programs.repository'
import { SearchModule } from './search.module'

describe('GET /api/v1/search', () => {
  let app: INestApplication<App>
  const findActivePublic = vi.fn<ProgramsRepository['findActivePublic']>()

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [SearchModule],
      providers: [
        { provide: APP_INTERCEPTOR, useClass: ZodResponseInterceptor },
        { provide: APP_FILTER, useClass: NotFoundFilter },
      ],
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
    const response = await request(app.getHttpServer()).get('/api/v1/search?q=fire').expect(200)
    expect(response.body).toEqual({
      items: [
        {
          type: 'program',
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

  it('searches programs when the type is program', async () => {
    const all = await request(app.getHttpServer()).get('/api/v1/search?q=fire').expect(200)
    const programs = await request(app.getHttpServer())
      .get('/api/v1/search?q=fire&type=program')
      .expect(200)
    expect(programs.body).toEqual(all.body)
    expect(findActivePublic).toHaveBeenCalledTimes(2)
    expect(findActivePublic).toHaveBeenLastCalledWith(expect.objectContaining({ text: 'fire' }))
  })

  it('no longer serves the retired programs path', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/programs?q=zzcanaryzz')
      .expect(404)
    expect(response.body).toEqual({ statusCode: 404, message: 'Not Found' })
    expect(JSON.stringify(response.body)).not.toContain('zzcanaryzz')
    expect(findActivePublic).not.toHaveBeenCalled()
  })

  it('rejects a NUL character in q with a 400 that does not echo it', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/search?q=zzcanaryzz%00test')
      .expect(400)
    expect(findActivePublic).not.toHaveBeenCalled()
    expect(JSON.stringify(response.body)).not.toContain('zzcanaryzz')
  })

  it('rejects an empty type with a 400', async () => {
    await request(app.getHttpServer()).get('/api/v1/search?type=').expect(400)
    expect(findActivePublic).not.toHaveBeenCalled()
  })

  const longQuery = 'zzcanaryzz'.padEnd(101, 'z')
  it.each([
    ['a page below 1', 'page=-424242', '424242'],
    ['a non-numeric page', 'page=abc', 'abc'],
    ['a 101-character q', `q=${longQuery}`, 'zzcanaryzz'],
    ['a repeated q', 'q=repeatcanary1&q=repeatcanary2', 'repeatcanary'],
    ['an unknown type', 'type=zzcanaryzz', 'zzcanaryzz'],
    ['a repeated type', 'type=program&type=zzcanaryzz', 'zzcanaryzz'],
  ])('rejects %s with a 400 that does not echo it', async (_name, query, canary) => {
    const response = await request(app.getHttpServer()).get(`/api/v1/search?${query}`).expect(400)
    expect(findActivePublic).not.toHaveBeenCalled()
    expect(JSON.stringify(response.body)).not.toContain(canary)
  })
})
