import type { Prisma } from '../../generated/prisma/client.js'
import { MinistriesRepository } from './ministries.repository'

const now = new Date('2026-06-01T12:00:00Z')

const activeFilter = {
  effectiveDate: { lte: now },
  OR: [{ endDate: null }, { endDate: { gt: now } }],
}
const insensitive = (text: string) => ({ contains: text, mode: 'insensitive' })

const containsValues = (node: unknown): string[] => {
  if (Array.isArray(node)) return node.flatMap(containsValues)
  if (node === null || typeof node !== 'object') return []
  return Object.entries(node).flatMap(([key, value]) =>
    key === 'contains' ? [String(value)] : containsValues(value),
  )
}

type FindManyArgs = { where: unknown; select: Record<string, unknown> }

const setup = (total = 0) => {
  const findMany = vi
    .fn<(args: FindManyArgs) => Promise<unknown>>()
    .mockResolvedValue([{ publicId: '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21', name: 'Agriculture' }])
  const count = vi.fn().mockResolvedValue(total)
  const db = { organization: { findMany, count } } as unknown as Prisma.TransactionClient
  return { findMany, count, db, repository: new MinistriesRepository() }
}

describe('MinistriesRepository', () => {
  it('lists only public, active ministries and offices when there is no search text', async () => {
    const { repository, db, findMany, count } = setup()
    await repository.findActivePublic(db, { skip: 0, take: 10, now })
    await repository.countActivePublic(db, { now })
    const where = {
      entryIsPublic: true,
      organizationTypeCode: { in: ['M', 'P'] },
      AND: [activeFilter],
    }
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(count).toHaveBeenCalledWith({ where })
  })

  it('matches name, group and keyword, ignoring case, and never the description', async () => {
    const { repository, db, findMany, count } = setup()
    await repository.findActivePublic(db, { text: 'farming', skip: 0, take: 10, now })
    await repository.countActivePublic(db, { text: 'farming', now })

    const text = insensitive('farming')
    const where = {
      entryIsPublic: true,
      organizationTypeCode: { in: ['M', 'P'] },
      AND: [
        activeFilter,
        {
          OR: [
            { name: text },
            { organizationType: { description: text } },
            { searchTerms: { some: { term: text } } },
          ],
        },
      ],
    }
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(count).toHaveBeenCalledWith({ where })
  })

  it('escapes LIKE wildcards in every contains value', async () => {
    const { repository, db, findMany } = setup()
    await repository.findActivePublic(db, { text: '50%_off\\', skip: 0, take: 10, now })
    const values = containsValues(findMany.mock.calls[0]![0].where)
    expect(values).toHaveLength(3)
    expect(new Set(values)).toEqual(new Set(['50\\%\\_off\\\\']))
  })

  it('sorts by name then id, and pages with skip and take', async () => {
    const { repository, db, findMany } = setup()
    await repository.findActivePublic(db, { skip: 20, take: 7, now })
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: [{ name: 'asc' }, { id: 'asc' }], skip: 20, take: 7 }),
    )
  })

  it('selects only the public id and the name', async () => {
    const { repository, db, findMany } = setup()
    await repository.findActivePublic(db, { skip: 0, take: 10, now })
    expect(findMany.mock.calls[0]![0].select).toEqual({ publicId: true, name: true })
  })

  it('returns the rows and the count from the passed client', async () => {
    const { repository, db } = setup(19)
    await expect(repository.findActivePublic(db, { skip: 0, take: 10, now })).resolves.toEqual([
      { publicId: '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21', name: 'Agriculture' },
    ])
    await expect(repository.countActivePublic(db, { now })).resolves.toBe(19)
  })
})
