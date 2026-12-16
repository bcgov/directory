import type { Prisma } from '../../generated/prisma/client.js'
import { ProgramsRepository } from './programs.repository'

const now = new Date('2026-06-01T12:00:00Z')
const past = new Date('2020-01-01T00:00:00Z')
const future = new Date('2099-01-01T00:00:00Z')

const activeFilter = {
  effectiveDate: { lte: now },
  OR: [{ endDate: null }, { endDate: { gt: now } }],
}
const insensitive = (text: string) => ({ contains: text, mode: 'insensitive' })

const organization = {
  name: 'Ministry of Wellness',
  entryIsPublic: true,
  effectiveDate: past,
  endDate: null as Date | null,
}
const program = (overrides: Partial<typeof organization> = {}) => ({
  publicId: '3f2b8c1e-6a4d-4c1a-9d0e-5b7a1c2d3e4f',
  name: 'Fire information line',
  description: 'Wildfire updates.',
  isUrgent: false,
  isAvailable24h: false,
  organization: { ...organization, ...overrides },
  contactMethods: [{ label: 'Phone', value: '1-800-000-0000' }],
})

const containsValues = (node: unknown): string[] => {
  if (Array.isArray(node)) return node.flatMap(containsValues)
  if (node === null || typeof node !== 'object') return []
  return Object.entries(node).flatMap(([key, value]) =>
    key === 'contains' ? [String(value)] : containsValues(value),
  )
}

type FindManyArgs = { where: unknown; select: Record<string, unknown> }

const setup = (programs: ReturnType<typeof program>[] = [], total = programs.length) => {
  const findMany = vi.fn<(args: FindManyArgs) => Promise<unknown>>().mockResolvedValue(programs)
  const count = vi.fn().mockResolvedValue(total)
  const db = { program: { findMany, count } } as unknown as Prisma.TransactionClient
  return { findMany, count, db, repository: new ProgramsRepository() }
}

describe('ProgramsRepository', () => {
  it('lists only public, active programs when there is no search text', async () => {
    const { repository, db, findMany, count } = setup()
    await repository.findActivePublic(db, { skip: 0, take: 10, now })
    await repository.countActivePublic(db, { now })
    const where = { entryIsPublic: true, AND: [activeFilter] }
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(count).toHaveBeenCalledWith({ where })
  })

  it('matches name, description, search term and active topic, ignoring case', async () => {
    const { repository, db, findMany, count } = setup()
    await repository.findActivePublic(db, { text: 'fire', skip: 0, take: 10, now })
    await repository.countActivePublic(db, { text: 'fire', now })

    const text = insensitive('fire')
    const textMatch = {
      OR: [
        { name: text },
        { description: text },
        { searchTerms: { some: { term: text } } },
        {
          topics: {
            some: {
              topic: {
                AND: [
                  activeFilter,
                  { OR: [{ name: text }, { searchTerms: { some: { term: text } } }] },
                ],
              },
            },
          },
        },
      ],
    }
    const where = { entryIsPublic: true, AND: [activeFilter, textMatch] }
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(count).toHaveBeenCalledWith({ where })
  })

  it('escapes LIKE wildcards in every contains value', async () => {
    const { repository, db, findMany } = setup()
    await repository.findActivePublic(db, { text: '50%_off\\', skip: 0, take: 10, now })
    const values = containsValues(findMany.mock.calls[0]![0].where)
    expect(values).toHaveLength(5)
    expect(new Set(values)).toEqual(new Set(['50\\%\\_off\\\\']))
  })

  it('sorts by name then id, and pages with skip and take', async () => {
    const { repository, db, findMany } = setup()
    await repository.findActivePublic(db, { skip: 20, take: 10, now })
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: [{ name: 'asc' }, { id: 'asc' }], skip: 20, take: 10 }),
    )
  })

  it('selects only the displayed columns, with contact methods in display order', async () => {
    const { repository, db, findMany } = setup()
    await repository.findActivePublic(db, { skip: 0, take: 10, now })
    const { select } = findMany.mock.calls[0]![0]
    expect(Object.keys(select).sort()).toEqual([
      'contactMethods',
      'description',
      'isAvailable24h',
      'isUrgent',
      'name',
      'organization',
      'publicId',
    ])
    expect(select.contactMethods).toEqual({
      select: { label: true, value: true },
      orderBy: { displayOrder: 'asc' },
    })
  })

  it('returns plain rows', async () => {
    const { repository, db } = setup([program()])
    await expect(repository.findActivePublic(db, { skip: 0, take: 10, now })).resolves.toEqual([
      {
        publicId: '3f2b8c1e-6a4d-4c1a-9d0e-5b7a1c2d3e4f',
        name: 'Fire information line',
        description: 'Wildfire updates.',
        isUrgent: false,
        isAvailable24h: false,
        organizationName: 'Ministry of Wellness',
        contactMethods: [{ label: 'Phone', value: '1-800-000-0000' }],
      },
    ])
  })

  it('returns the count from the same client', async () => {
    const { repository, db } = setup([], 13)
    await expect(repository.countActivePublic(db, { now })).resolves.toBe(13)
  })

  it.each([
    ['not public', { entryIsPublic: false }],
    ['ended', { endDate: past }],
    ['not yet effective', { effectiveDate: future }],
  ])('keeps the program but hides the name of an organization that is %s', async (_n, change) => {
    const { repository, db } = setup([program(change)])
    const rows = await repository.findActivePublic(db, { skip: 0, take: 10, now })
    expect(rows).toHaveLength(1)
    expect(rows[0]!.organizationName).toBeNull()
  })

  it('shows the name of an organization that ends in the future', async () => {
    const { repository, db } = setup([program({ endDate: future })])
    const rows = await repository.findActivePublic(db, { skip: 0, take: 10, now })
    expect(rows[0]!.organizationName).toBe('Ministry of Wellness')
  })
})

describe('ProgramsRepository.findActivePublicByOrganization', () => {
  const organizationPublicId = '7e2c9a14-6d3b-4f85-b1a0-3c5e7d9f1a24'

  it('reads the programs one organization owns, public and active, by name', async () => {
    const { repository, db, findMany } = setup()
    await repository.findActivePublicByOrganization(db, { organizationPublicId, now })
    expect(findMany).toHaveBeenCalledExactlyOnceWith({
      where: {
        entryIsPublic: true,
        AND: [activeFilter],
        organization: { publicId: organizationPublicId },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: {
        publicId: true,
        name: true,
        description: true,
        isUrgent: true,
        isAvailable24h: true,
        contactMethods: {
          select: { label: true, value: true },
          orderBy: { displayOrder: 'asc' },
        },
      },
    })
  })

  it('returns the rows as read, and passes a failed read on', async () => {
    const { repository, db, findMany } = setup([program()])
    await expect(
      repository.findActivePublicByOrganization(db, { organizationPublicId, now }),
    ).resolves.toEqual([program()])
    findMany.mockRejectedValue(new Error('down'))
    await expect(
      repository.findActivePublicByOrganization(db, { organizationPublicId, now }),
    ).rejects.toThrow('down')
  })
})
