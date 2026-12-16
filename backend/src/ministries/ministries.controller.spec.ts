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
    findOne.mockResolvedValue({ ministry: row, positions: [], offices: [], programs: [] })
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
        positions: [],
        generalEnquiries: null,
        mediaEnquiries: null,
        programs: [],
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
  const office = (extra = {}) => ({
    mail: {
      address1: '1 ZZ Test Street',
      address2: null,
      city: 'Victoria',
      province: 'BC',
      postalCode: 'V8W 0A1',
      id: 8,
      ...extra,
    },
    contactMethods: [
      { label: 'Phone', value: '250-555-0110', id: 9, contactMethodTypeCode: 'phone' },
    ],
    id: 10,
    endDate: '2099-01-01T00:00:00Z',
  })
  const fullPage = {
    publicId,
    name: 'Forests',
    group,
    ...leaky,
    positions: [
      {
        role: 'minister',
        title: 'ZZ Test Minister',
        // A service that let a second holder through would still be stripped here.
        holder: { name: 'Linden Example', acting: true, personPublicId: publicId, id: 11 },
        holders: [{ name: 'Jules Placeholder', acting: false }],
        positionTypeCode: 'minister',
        effectiveDate: '2026-11-20T00:00:00Z',
        office: office(),
        id: 12,
      },
    ],
    generalEnquiries: office(),
    mediaEnquiries: null,
    programs: [
      {
        publicId,
        name: 'Report a wildfire',
        urgent: true,
        available24h: true,
        description: 'Call 9-1-1 first.',
        contactMethods: [{ label: 'Phone', value: '1-800-555-0100', id: 13 }],
        organizationName: 'Forests',
        id: 14,
      },
    ],
  }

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
        findOne: () => Promise.resolve(fullPage),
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

  it('strips a field outside the schema from every level of the page', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/ministries/${publicId}`)
      .expect(200)
    const contact = {
      mail: {
        address1: '1 ZZ Test Street',
        address2: null,
        city: 'Victoria',
        province: 'BC',
        postalCode: 'V8W 0A1',
      },
      contactMethods: [{ label: 'Phone', value: '250-555-0110' }],
    }
    expect(response.body).toEqual({
      publicId,
      name: 'Forests',
      group,
      positions: [
        {
          role: 'minister',
          title: 'ZZ Test Minister',
          holder: { name: 'Linden Example', acting: true },
          office: contact,
        },
      ],
      generalEnquiries: contact,
      mediaEnquiries: null,
      programs: [
        {
          publicId,
          name: 'Report a wildfire',
          urgent: true,
          available24h: true,
          description: 'Call 9-1-1 first.',
          contactMethods: [{ label: 'Phone', value: '1-800-555-0100' }],
        },
      ],
    })
    expect(JSON.stringify(response.body)).not.toMatch(
      /Jules|personPublicId|positionTypeCode|effectiveDate|endDate|organizationName|"(id|holders)"/,
    )
  })
})

// The real repositories and service over a stub database, so the rule that decides who is shown
// is tested through the HTTP layer: an acting appointment whose person has ended makes the
// position vacant, and the substantive holder's name never reaches the response.
describe('ministries responses when the acting person has ended', () => {
  let app: INestApplication<App>
  const publicId = '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21'
  const person = (givenName: string, endDate: Date | null) => ({
    givenName,
    surname: 'Example',
    effectiveDate: new Date('2020-01-01T00:00:00Z'),
    endDate,
  })
  // The database returns the deciding (acting) appointment first.
  const appointments = [
    { isActing: true, person: person('Linden', new Date('2026-01-01T00:00:00Z')) },
    { isActing: false, person: person('Jules', null) },
  ]
  const ministry = {
    publicId,
    name: 'Forests',
    organizationType: { code: 'M', description: 'Ministry' },
  }
  const db = {
    organization: {
      findFirst: () => Promise.resolve(ministry),
      findMany: () => Promise.resolve([ministry]),
    },
    position: {
      findMany: () =>
        Promise.resolve(
          ['minister', 'deputy_minister'].map((positionTypeCode) => ({
            positionTypeCode,
            title: `Title of ${positionTypeCode}`,
            organization: { publicId },
            appointments,
            offices: [],
          })),
        ),
    },
    office: { findMany: () => Promise.resolve([]) },
    program: { findMany: () => Promise.resolve([]) },
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [MinistriesModule],
      providers: [
        { provide: APP_INTERCEPTOR, useClass: ZodResponseInterceptor },
        { provide: APP_FILTER, useClass: NotFoundFilter },
      ],
    })
      .overrideProvider(PrismaService)
      .useValue({ $transaction: (work: (client: typeof db) => unknown) => work(db) })
      .compile()
    app = moduleRef.createNestApplication()
    app.setGlobalPrefix('api')
    app.enableVersioning({ type: VersioningType.URI, prefix: 'v' })
    await app.init()
  })

  afterAll(() => app.close())

  it('leaves the position out of the ministry page, with no substantive name', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/ministries/${publicId}`)
      .expect(200)
    expect(response.body).toMatchObject({ positions: [] })
    expect(JSON.stringify(response.body)).not.toMatch(/Jules|Linden/)
  })

  it('gives the Browse card no leader and no deputy, with no substantive name', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/ministries').expect(200)
    expect(response.body).toEqual({
      groups: [
        {
          group: { key: 'ministry', name: 'Ministry' },
          ministries: [{ publicId, name: 'Forests', leader: null, deputy: null }],
        },
      ],
    })
    expect(JSON.stringify(response.body)).not.toMatch(/Jules|Linden/)
  })
})
