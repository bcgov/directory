import type { Prisma } from '../../generated/prisma/client.js'
import type { PrismaService } from '../prisma.service'
import type {
  MinistriesRepository,
  MinistryLeadership,
  MinistryListRow,
} from './ministries.repository'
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
    findCardLeadership: vi.fn().mockResolvedValue(new Map([['a', leadership]])),
  }
  const repository = new MinistryPagesRepository(
    { $transaction } as unknown as PrismaService,
    ministries as unknown as MinistriesRepository,
  )
  return { repository, $transaction, ministries }
}

const repeatableRead = { isolationLevel: 'RepeatableRead' }

describe('MinistryPagesRepository.list', () => {
  it('reads the ministries and their leadership in one repeatable-read transaction with one clock', async () => {
    const { repository, $transaction, ministries } = setup()
    const result = await repository.list({ now })

    expect($transaction).toHaveBeenCalledTimes(1)
    expect($transaction).toHaveBeenCalledWith(expect.any(Function), repeatableRead)
    expect(ministries.listActivePublic).toHaveBeenCalledWith(tx, { now })
    expect(ministries.findCardLeadership).toHaveBeenCalledTimes(1)
    expect(ministries.findCardLeadership).toHaveBeenCalledWith(tx, {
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
    expect(ministries.findCardLeadership).toHaveBeenCalledWith(tx, {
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
  it('reads in one repeatable-read transaction, passing the client and the clock', async () => {
    const { repository, $transaction, ministries } = setup()
    await expect(repository.findOne({ publicId: 'a', now })).resolves.toEqual(row('a'))
    expect($transaction).toHaveBeenCalledTimes(1)
    expect($transaction).toHaveBeenCalledWith(expect.any(Function), repeatableRead)
    expect(ministries.findActivePublicByPublicId).toHaveBeenCalledWith(tx, {
      publicId: 'a',
      now,
    })
  })
})
