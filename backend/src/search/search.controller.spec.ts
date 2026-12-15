import { VersioningType, type INestApplication } from '@nestjs/common'
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import type { App } from 'supertest/types'
import { NotFoundFilter } from '../common/not-found.filter'
import { ZodResponseInterceptor } from '../common/zod/zod-response.interceptor'
import { PrismaService } from '../prisma.service'
import { SearchModule } from './search.module'
import { SearchRepository } from './search.repository'

describe('GET /api/v1/search', () => {
  let app: INestApplication<App>
  const findPage = vi.fn<SearchRepository['findPage']>()
  const program = {
    publicId: '3f2b8c1e-6a4d-4c1a-9d0e-5b7a1c2d3e4f',
    name: 'Fire information line',
    description: 'Wildfire updates.',
    isUrgent: false,
    isAvailable24h: false,
    organizationName: null,
    contactMethods: [],
  }
  const ministry = {
    publicId: '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21',
    name: 'Forests',
    leadership: {
      leader: {
        role: 'minister' as const,
        holders: [{ givenName: 'Yarrow', surname: 'Imaginary', isActing: true }],
      },
      deputy: [{ givenName: 'Tatum', surname: 'Sample', isActing: false }],
    },
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [SearchModule],
      providers: [
        { provide: APP_INTERCEPTOR, useClass: ZodResponseInterceptor },
        { provide: APP_FILTER, useClass: NotFoundFilter },
      ],
    })
      .overrideProvider(SearchRepository)
      .useValue({ findPage })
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
    findPage.mockReset()
    findPage.mockImplementation(({ types }) =>
      Promise.resolve({
        ministries: types.includes('ministry') ? [ministry] : [],
        programs: types.includes('program') ? [program] : [],
        total: types.length,
      }),
    )
  })

  const programItem = {
    type: 'program',
    publicId: program.publicId,
    name: 'Fire information line',
    description: 'Wildfire updates.',
    organizationName: null,
    urgent: false,
    available24h: false,
    contactMethods: [],
  }
  const ministryItem = {
    type: 'ministry',
    publicId: ministry.publicId,
    name: 'Forests',
    leader: { role: 'minister', name: 'Yarrow Imaginary', acting: true },
    deputy: { name: 'Tatum Sample', acting: false },
  }

  it('answers without a sign-in, with ministries before programs', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/search?q=fire').expect(200)
    expect(response.body).toEqual({
      items: [ministryItem, programItem],
      page: 1,
      pageSize: 10,
      total: 2,
    })
    expect(findPage).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'fire', types: ['program', 'ministry'] }),
    )
  })

  it('searches only ministries when the type is ministry', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/search?q=fire&type=ministry')
      .expect(200)
    expect(response.body).toEqual({ items: [ministryItem], page: 1, pageSize: 10, total: 1 })
    expect(findPage).toHaveBeenCalledWith(expect.objectContaining({ types: ['ministry'] }))
  })

  it('searches only programs when the type is program', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/search?q=fire&type=program')
      .expect(200)
    expect(response.body).toEqual({ items: [programItem], page: 1, pageSize: 10, total: 1 })
    expect(findPage).toHaveBeenCalledWith(expect.objectContaining({ types: ['program'] }))
  })

  it('no longer serves the retired programs path', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/programs?q=zzcanaryzz')
      .expect(404)
    expect(response.body).toEqual({ statusCode: 404, message: 'Not Found' })
    expect(JSON.stringify(response.body)).not.toContain('zzcanaryzz')
    expect(findPage).not.toHaveBeenCalled()
  })

  it('rejects a NUL character in q with a 400 that does not echo it', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/search?q=zzcanaryzz%00test')
      .expect(400)
    expect(findPage).not.toHaveBeenCalled()
    expect(JSON.stringify(response.body)).not.toContain('zzcanaryzz')
  })

  it('rejects an empty type with a 400', async () => {
    await request(app.getHttpServer()).get('/api/v1/search?type=').expect(400)
    expect(findPage).not.toHaveBeenCalled()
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
    expect(findPage).not.toHaveBeenCalled()
    expect(JSON.stringify(response.body)).not.toContain(canary)
  })
})
