import type { Prisma } from '../../generated/prisma/client.js'
import type { PrismaService } from '../prisma.service'
import type {
  MinistriesRepository,
  MinistryLeadership,
  MinistryListRow,
} from './ministries.repository'
import type { ProgramsRepository } from '../programs/programs.repository'
import { MinistryPagesRepository } from './ministry-pages.repository'

const now = new Date('2026-06-01T12:00:00Z')
const tx = { tag: 'transaction client' } as unknown as Prisma.TransactionClient
const row = (publicId: string): MinistryListRow => ({
  publicId,
  name: `Ministry ${publicId}`,
  organizationType: { code: 'M', description: 'Ministry' },
})
const leadership: MinistryLeadership = { leader: null, deputy: [] }

const setup = () => {
  const $transaction = vi.fn((work: (db: Prisma.TransactionClient) => Promise<unknown>) => work(tx))
  const ministries = {
    listActivePublic: vi
      .fn<(db: unknown, args: { now: Date }) => Promise<MinistryListRow[]>>()
      .mockResolvedValue([row('a'), row('b')]),
    findActivePublicByPublicId: vi.fn().mockResolvedValue(row('a')),
    findLeadership: vi.fn().mockResolvedValue(new Map([['a', leadership]])),
    findPagePositions: vi.fn().mockResolvedValue([]),
    findNamedOffices: vi.fn().mockResolvedValue([]),
  }
  const programs = { findActivePublicByOrganization: vi.fn().mockResolvedValue([]) }
  const prisma = { $transaction } as unknown as PrismaService
  const repository = new MinistryPagesRepository(
    prisma,
    ministries as unknown as MinistriesRepository,
    programs as unknown as ProgramsRepository,
  )
  return { repository, $transaction, prisma, ministries, programs }
}

const repeatableRead = { isolationLevel: 'RepeatableRead' }

describe('MinistryPagesRepository.list', () => {
  it('reads the ministries and their leadership in one repeatable-read transaction with one clock', async () => {
    const { repository, $transaction, ministries } = setup()
    const result = await repository.list({ now })

    expect($transaction).toHaveBeenCalledTimes(1)
    expect($transaction).toHaveBeenCalledWith(expect.any(Function), repeatableRead)
    expect(ministries.listActivePublic).toHaveBeenCalledWith(tx, { now })
    expect(ministries.findLeadership).toHaveBeenCalledTimes(1)
    expect(ministries.findLeadership).toHaveBeenCalledWith(tx, {
      organizationPublicIds: ['a', 'b'],
      now,
    })
    expect(result.ministries).toEqual([row('a'), row('b')])
    expect(result.leadership).toEqual(new Map([['a', leadership]]))
  })

  it('reads the leadership of exactly the ministries it listed', async () => {
    const { repository, ministries } = setup()
    ministries.listActivePublic.mockResolvedValue([])
    await repository.list({ now })
    expect(ministries.findLeadership).toHaveBeenCalledWith(tx, {
      organizationPublicIds: [],
      now,
    })
  })

  it('defaults to the current time', async () => {
    const { repository, ministries } = setup()
    await repository.list()
    expect(ministries.listActivePublic.mock.calls[0]![1].now).toBeInstanceOf(Date)
  })
})

describe('MinistryPagesRepository.findOne', () => {
  const args = { organizationPublicId: 'a', now }

  it('reads the ministry, its positions, named offices and programs in one repeatable-read transaction with one clock', async () => {
    const { repository, $transaction, ministries, programs } = setup()
    const result = await repository.findOne({ publicId: 'a', now })

    expect($transaction).toHaveBeenCalledTimes(1)
    expect($transaction).toHaveBeenCalledWith(expect.any(Function), repeatableRead)
    expect(ministries.findActivePublicByPublicId).toHaveBeenCalledExactlyOnceWith(tx, {
      publicId: 'a',
      now,
    })
    expect(ministries.findPagePositions).toHaveBeenCalledExactlyOnceWith(tx, args)
    expect(ministries.findNamedOffices).toHaveBeenCalledExactlyOnceWith(tx, {
      ...args,
      names: ['General enquiries', 'Media enquiries'],
    })
    expect(programs.findActivePublicByOrganization).toHaveBeenCalledExactlyOnceWith(tx, args)
    expect(result).toEqual({ ministry: row('a'), positions: [], offices: [], programs: [] })
  })

  it('makes no further read when the ministry is not found', async () => {
    const { repository, ministries, programs } = setup()
    ministries.findActivePublicByPublicId.mockResolvedValue(null)
    await expect(repository.findOne({ publicId: 'a', now })).resolves.toBeNull()
    expect(ministries.findPagePositions).not.toHaveBeenCalled()
    expect(ministries.findNamedOffices).not.toHaveBeenCalled()
    expect(programs.findActivePublicByOrganization).not.toHaveBeenCalled()
  })

  it.each([
    ['the ministry', (s: ReturnType<typeof setup>) => s.ministries.findActivePublicByPublicId],
    ['the positions', (s: ReturnType<typeof setup>) => s.ministries.findPagePositions],
    ['the named offices', (s: ReturnType<typeof setup>) => s.ministries.findNamedOffices],
    ['the programs', (s: ReturnType<typeof setup>) => s.programs.findActivePublicByOrganization],
  ])('rejects the whole page when the read of %s fails', async (_name, read) => {
    const given = setup()
    read(given).mockRejectedValue(new Error('down'))
    await expect(given.repository.findOne({ publicId: 'a', now })).rejects.toThrow('down')
  })

  it('defaults to the current time', async () => {
    const { repository, ministries } = setup()
    await repository.findOne({ publicId: 'a' })
    expect((ministries.findPagePositions.mock.calls[0]![1] as { now: Date }).now).toBeInstanceOf(
      Date,
    )
  })
})
