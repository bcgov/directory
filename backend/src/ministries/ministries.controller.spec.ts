import { VersioningType, type INestApplication } from '@nestjs/common'
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import type { App } from 'supertest/types'
import { NotFoundFilter } from '../common/not-found.filter'
import { ZodResponseInterceptor } from '../common/zod/zod-response.interceptor'
import { PrismaService } from '../prisma.service'
import { MinistriesModule } from './ministries.module'
import type { MinistryListRow } from './ministries.repository'
import { MinistriesService } from './ministries.service'
import { MinistryPagesRepository } from './ministry-pages.repository'

describe('ministries endpoints', () => {
  let app: INestApplication<App>
  const list = vi.fn<MinistryPagesRepository['list']>()
  const findOne = vi.fn<MinistryPagesRepository['findOne']>()
  const publicId = '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21'
  const row: MinistryListRow = {
    publicId,
    name: 'Forests',
    organizationType: { code: 'M', description: 'Ministry' },
  }

  const entries = new Map([[publicId, { leader: null, deputy: [] }]])

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [MinistriesModule],
      providers: [
        { provide: APP_INTERCEPTOR, useClass: ZodResponseInterceptor },
        { provide: APP_FILTER, useClass: NotFoundFilter },
      ],
    })
      .overrideProvider(MinistryPagesRepository)
      .useValue({ list, findOne })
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
    list.mockReset()
    findOne.mockReset()
    list.mockResolvedValue({ ministries: [row], leadership: entries })
    findOne.mockResolvedValue(row)
  })

  describe('GET /api/v1/ministries', () => {
    it('answers without a sign-in, grouped', async () => {
      const response = await request(app.getHttpServer()).get('/api/v1/ministries').expect(200)
      expect(response.body).toEqual({
        groups: [
          {
            group: { key: 'ministry', name: 'Ministry' },
            ministries: [{ publicId, name: 'Forests', leader: null, deputy: null }],
          },
        ],
      })
    })
  })

  describe('GET /api/v1/ministries/:publicId', () => {
    it('answers without a sign-in', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/ministries/${publicId}`)
        .expect(200)
      expect(response.body).toEqual({
        publicId,
        name: 'Forests',
        group: { key: 'ministry', name: 'Ministry' },
      })
      expect(findOne).toHaveBeenCalledWith({ publicId })
    })

    it('answers an unknown id with the standard 404 body', async () => {
      findOne.mockResolvedValue(null)
      const response = await request(app.getHttpServer())
        .get(`/api/v1/ministries/${publicId}`)
        .expect(404)
      expect(response.body).toEqual({ statusCode: 404, message: 'Not Found' })
    })

    it('answers a malformed id with 400 and reads nothing', async () => {
      await request(app.getHttpServer()).get('/api/v1/ministries/12').expect(400)
      expect(findOne).not.toHaveBeenCalled()
    })
  })
})

// A service that returns more than the schema allows, so the response check is what holds it back.
describe('ministries responses', () => {
  let app: INestApplication<App>
  const publicId = '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21'
  const group = { key: 'ministry', name: 'Ministry' }
  const leaky = { id: 7, organizationTypeCode: 'M' }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [MinistriesModule],
      providers: [
        { provide: APP_INTERCEPTOR, useClass: ZodResponseInterceptor },
        { provide: APP_FILTER, useClass: NotFoundFilter },
      ],
    })
      .overrideProvider(MinistriesService)
      .useValue({
        list: () =>
          Promise.resolve({
            groups: [{ group, ministries: [{ publicId, name: 'Forests', ...leaky }] }],
          }),
        findOne: () => Promise.resolve({ publicId, name: 'Forests', group, ...leaky }),
      })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile()
    app = moduleRef.createNestApplication()
    app.setGlobalPrefix('api')
    app.enableVersioning({ type: VersioningType.URI, prefix: 'v' })
    await app.init()
  })

  afterAll(() => app.close())

  it('strips a field outside the schema from the list', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/ministries').expect(200)
    expect(response.body).toEqual({
      groups: [
        {
          group,
          ministries: [{ publicId, name: 'Forests', leader: null, deputy: null }],
        },
      ],
    })
  })

  it('strips a field outside the schema from the page', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/ministries/${publicId}`)
      .expect(200)
    expect(response.body).toEqual({ publicId, name: 'Forests', group })
  })
})
