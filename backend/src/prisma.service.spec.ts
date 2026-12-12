import type { TestingModule } from '@nestjs/testing'
import { Test } from '@nestjs/testing'
import type { Prisma } from '../generated/prisma/client.js'
import { PrismaService } from './prisma.service'

describe('PrismaService', () => {
  let service: PrismaService

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PrismaService],
    }).compile()

    service = module.get<PrismaService>(PrismaService)
  })

  afterEach(async () => {
    await service.$disconnect()
  })

  it('should be defined', () => {
    expect(service).toBeDefined()
  })

  it('logs the query and duration but not the parameter values', async () => {
    vi.spyOn(service, '$connect').mockResolvedValue()
    const on = vi.spyOn(service, '$on')
    const log = vi.spyOn(service['logger'], 'log').mockImplementation(() => {})
    await service.onModuleInit()

    const onQuery = on.mock.calls.find(([event]) => event === 'query')![1] as (
      e: Prisma.QueryEvent,
    ) => void
    onQuery({
      query: 'SELECT * FROM program WHERE name ILIKE $1',
      params: '["%paramcanary%"]',
      duration: 4,
    } as Prisma.QueryEvent)

    expect(log).toHaveBeenCalledWith(
      'Query: SELECT * FROM program WHERE name ILIKE $1 - Duration: 4ms',
    )
    expect(JSON.stringify(log.mock.calls)).not.toContain('paramcanary')
  })
})
