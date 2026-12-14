import { VersioningType, type INestApplication } from '@nestjs/common'
import { APP_FILTER } from '@nestjs/core'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import type { App } from 'supertest/types'
import { NotFoundFilter } from './not-found.filter'

describe('NotFoundFilter', () => {
  let app: INestApplication<App>

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [{ provide: APP_FILTER, useClass: NotFoundFilter }],
    }).compile()
    app = moduleRef.createNestApplication()
    app.setGlobalPrefix('api')
    app.enableVersioning({ type: VersioningType.URI, prefix: 'v' })
    await app.init()
  })

  afterAll(() => app.close())

  it.each([
    '/api/v1/zzcanaryzz?q=zzcanaryzz',
    '/api/zzcanaryzz/unknown?q=zzcanaryzz',
    '/api/v2/zzcanaryzz?q=zzcanaryzz',
  ])('answers %s without echoing the URL', async (url) => {
    const response = await request(app.getHttpServer()).get(url).expect(404)
    expect(response.body).toEqual({ statusCode: 404, message: 'Not Found' })
    expect(JSON.stringify(response.body)).not.toContain('zzcanaryzz')
  })
})
