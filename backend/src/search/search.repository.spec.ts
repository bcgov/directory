import type { Prisma } from '../../generated/prisma/client.js'
import type {
  MinistriesRepository,
  MinistryLeadership,
  MinistryRow,
} from '../ministries/ministries.repository'
import type { PrismaService } from '../prisma.service'
import type { ProgramRow } from '../programs/programs.repository'
import { SearchRepository } from './search.repository'

const now = new Date('2026-06-01T12:00:00Z')
const tx = { tag: 'transaction client' } as unknown as Prisma.TransactionClient

const ministryRows = (count: number): MinistryRow[] =>
  Array.from({ length: count }, (_, i) => ({ publicId: `m-${i}`, name: `Ministry ${i}` }))
const programRows = (count: number): ProgramRow[] =>
  Array.from({ length: count }, (_, i) => ({
    publicId: `p-${i}`,
    name: `Program ${i}`,
    description: '',
    isUrgent: false,
    isAvailable24h: false,
    organizationName: null,
    contactMethods: [],
  }))

const leadershipFor = (id: string): MinistryLeadership => ({
  leader: { role: 'minister', holders: [{ givenName: id, surname: 'Sample', isActing: false }] },
  deputy: [],
})

const setup = (ministryTotal: number, programTotal: number) => {
  const allMinistries = ministryRows(ministryTotal)
  const allPrograms = programRows(programTotal)
  const $transaction = vi.fn((work: (db: Prisma.TransactionClient) => Promise<unknown>) => work(tx))
  const ministries = {
    countActivePublic: vi.fn().mockResolvedValue(ministryTotal),
    findActivePublic: vi.fn((_db: unknown, { skip, take }: { skip: number; take: number }) =>
      Promise.resolve(allMinistries.slice(skip, skip + take)),
    ),
    findLeadership: vi.fn(
      (_db: unknown, { organizationPublicIds }: { organizationPublicIds: readonly string[] }) =>
        Promise.resolve(new Map(organizationPublicIds.map((id) => [id, leadershipFor(id)]))),
    ),
  }
  const programs = {
    countActivePublic: vi.fn().mockResolvedValue(programTotal),
    findActivePublic: vi.fn((_db: unknown, { skip, take }: { skip: number; take: number }) =>
      Promise.resolve(allPrograms.slice(skip, skip + take)),
    ),
    findActivePublicByOrganization: vi.fn(),
  }
  const repository = new SearchRepository(
    { $transaction } as unknown as PrismaService,
    ministries as unknown as MinistriesRepository,
    programs,
  )
  return { repository, $transaction, ministries, programs }
}

const both = ['program', 'ministry'] as const
const ids = (rows: { publicId: string }[]) => rows.map((row) => row.publicId)

describe('SearchRepository.findPage', () => {
  it('reads both types in one repeatable-read transaction with one clock', async () => {
    const { repository, $transaction, ministries, programs } = setup(19, 23)
    await repository.findPage({ text: 'fire', types: both, skip: 10, take: 10, now })

    expect($transaction).toHaveBeenCalledTimes(1)
    expect($transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
    })
    for (const repo of [ministries, programs]) {
      expect(repo.countActivePublic).toHaveBeenCalledWith(tx, { text: 'fire', now })
    }
    expect(ministries.findActivePublic).toHaveBeenCalledWith(tx, {
      text: 'fire',
      skip: 10,
      take: 9,
      now,
    })
    expect(programs.findActivePublic).toHaveBeenCalledWith(tx, {
      text: 'fire',
      skip: 0,
      take: 1,
      now,
    })
  })

  describe('with 19 ministries and 23 programs', () => {
    it.each([
      [0, 10, 0],
      [10, 9, 1],
      [20, 0, 10],
      [40, 0, 2],
      [50, 0, 0],
    ])(
      'at skip %i gives %i ministries then %i programs',
      async (skip, ministryCount, programCount) => {
        const { repository } = setup(19, 23)
        const page = await repository.findPage({ types: both, skip, take: 10, now })
        expect(page.total).toBe(42)
        expect(page.ministries).toHaveLength(ministryCount)
        expect(page.programs).toHaveLength(programCount)
      },
    )

    it('continues the programs where the ministries stopped, with none repeated or skipped', async () => {
      const { repository } = setup(19, 23)
      const seen: string[] = []
      for (let skip = 0; skip < 42; skip += 10) {
        const page = await repository.findPage({ types: both, skip, take: 10, now })
        seen.push(...ids(page.ministries), ...ids(page.programs))
      }
      expect(seen).toEqual([...ids(ministryRows(19)), ...ids(programRows(23))])
    })

    it('skips the program read for a page of ministries only', async () => {
      const { repository, programs } = setup(19, 23)
      await repository.findPage({ types: both, skip: 0, take: 10, now })
      expect(programs.findActivePublic).not.toHaveBeenCalled()
    })

    it('skips the ministry read once the ministries are used up', async () => {
      const { repository, ministries } = setup(19, 23)
      await repository.findPage({ types: both, skip: 20, take: 10, now })
      expect(ministries.findActivePublic).not.toHaveBeenCalled()
    })

    it('reads nothing past the last page', async () => {
      const { repository, ministries, programs } = setup(19, 23)
      await repository.findPage({ types: both, skip: 50, take: 10, now })
      expect(ministries.findActivePublic).not.toHaveBeenCalled()
      expect(programs.findActivePublic).not.toHaveBeenCalled()
    })
  })

  describe('for one type', () => {
    it('counts and reads only ministries for type=ministry', async () => {
      const { repository, programs } = setup(19, 23)
      const page = await repository.findPage({ types: ['ministry'], skip: 10, take: 10, now })
      expect(page.total).toBe(19)
      expect(ids(page.ministries)).toEqual(ids(ministryRows(19).slice(10)))
      expect(page.programs).toEqual([])
      expect(programs.countActivePublic).not.toHaveBeenCalled()
      expect(programs.findActivePublic).not.toHaveBeenCalled()
    })

    it('counts and reads only programs for type=program, from the first program', async () => {
      const { repository, ministries } = setup(19, 23)
      const page = await repository.findPage({ types: ['program'], skip: 0, take: 10, now })
      expect(page.total).toBe(23)
      expect(ids(page.programs)).toEqual(ids(programRows(23).slice(0, 10)))
      expect(page.ministries).toEqual([])
      expect(ministries.countActivePublic).not.toHaveBeenCalled()
      expect(ministries.findActivePublic).not.toHaveBeenCalled()
    })

    it('returns an empty page past the end of the only type', async () => {
      const { repository } = setup(19, 23)
      const page = await repository.findPage({ types: ['ministry'], skip: 30, take: 10, now })
      expect(page).toEqual({ ministries: [], programs: [], total: 19 })
    })

    it('returns a partly filled page', async () => {
      const { repository } = setup(0, 23)
      const page = await repository.findPage({ types: ['program'], skip: 20, take: 10, now })
      expect(page.programs).toHaveLength(3)
    })
  })

  describe('leadership', () => {
    it('reads it once for the page, on the same client and clock', async () => {
      const { repository, ministries } = setup(19, 23)
      const page = await repository.findPage({ types: both, skip: 0, take: 10, now })
      expect(ministries.findLeadership).toHaveBeenCalledTimes(1)
      expect(ministries.findLeadership).toHaveBeenCalledWith(tx, {
        organizationPublicIds: ids(ministryRows(10)),
        now,
      })
      expect(page.ministries.map((ministry) => ministry.leadership)).toEqual(
        ids(ministryRows(10)).map(leadershipFor),
      )
    })

    it('reads it for the ministries on a page shared with programs', async () => {
      const { repository, ministries } = setup(19, 23)
      await repository.findPage({ types: both, skip: 10, take: 10, now })
      expect(ministries.findLeadership).toHaveBeenCalledWith(tx, {
        organizationPublicIds: ids(ministryRows(19).slice(10)),
        now,
      })
    })

    it('is not read for programs only', async () => {
      const { repository, ministries } = setup(19, 23)
      await repository.findPage({ types: ['program'], skip: 0, take: 10, now })
      expect(ministries.findLeadership).not.toHaveBeenCalled()
    })

    it('is not read on a page with no ministries', async () => {
      const { repository, ministries } = setup(19, 23)
      await repository.findPage({ types: both, skip: 20, take: 10, now })
      expect(ministries.findLeadership).not.toHaveBeenCalled()
    })

    it('fails the page when a ministry has no leadership entry, rather than showing none', async () => {
      const { repository, ministries } = setup(2, 0)
      ministries.findLeadership.mockResolvedValue(new Map())
      await expect(repository.findPage({ types: both, skip: 0, take: 10, now })).rejects.toThrow(
        'no entry',
      )
    })

    it('fails the page when the read fails, rather than showing none', async () => {
      const { repository, ministries } = setup(19, 23)
      ministries.findLeadership.mockRejectedValue(new Error('down'))
      await expect(repository.findPage({ types: both, skip: 0, take: 10, now })).rejects.toThrow(
        'down',
      )
    })
  })

  it('returns an empty page when nothing matches', async () => {
    const { repository, ministries, programs } = setup(0, 0)
    await expect(repository.findPage({ types: both, skip: 0, take: 10, now })).resolves.toEqual({
      ministries: [],
      programs: [],
      total: 0,
    })
    expect(ministries.findActivePublic).not.toHaveBeenCalled()
    expect(programs.findActivePublic).not.toHaveBeenCalled()
  })
})
