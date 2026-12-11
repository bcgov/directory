import type { TestingModule } from '@nestjs/testing'
import { Test } from '@nestjs/testing'
import { PrismaService, formatQueryLog } from './prisma.service'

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
})

describe('formatQueryLog', () => {
  it('keeps the query and duration but not the parameter values', () => {
    const line = formatQueryLog({
      query: 'SELECT * FROM program WHERE name ILIKE $1',
      duration: 4,
      params: '["%secret%"]',
    } as Parameters<typeof formatQueryLog>[0])
    expect(line).toBe('Query: SELECT * FROM program WHERE name ILIKE $1 - Duration: 4ms')
    expect(line).not.toContain('secret')
  })
})
