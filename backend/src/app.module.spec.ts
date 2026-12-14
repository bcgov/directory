import { VersioningType, type INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import type { App } from 'supertest/types'
import { AppModule } from './app.module'
import { PrismaService } from './prisma.service'
import { ProgramsRepository } from './programs/programs.repository'

describe('AppModule', () => {
  let app: INestApplication<App>

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(ProgramsRepository)
      .useValue({})
      .compile()
    app = moduleRef.createNestApplication()
    app.setGlobalPrefix('api')
    app.enableVersioning({ type: VersioningType.URI, prefix: 'v' })
    await app.init()
  })

  afterAll(() => app.close())

  it('answers an unknown API path with a 404 that does not echo the URL', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/zzcanaryzz?q=zzcanaryzz')
      .expect(404)
    expect(response.body).toEqual({ statusCode: 404, message: 'Not Found' })
    expect(JSON.stringify(response.body)).not.toContain('zzcanaryzz')
  })
})
