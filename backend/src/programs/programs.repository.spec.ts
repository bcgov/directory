import type { PrismaService } from '../prisma.service'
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

const $transaction = vi.fn((operations: Promise<unknown>[]) => Promise.all(operations))

type FindManyArgs = { where: unknown; select: Record<string, unknown> }

const setup = (programs: ReturnType<typeof program>[] = [], total = programs.length) => {
  const findMany = vi.fn<(args: FindManyArgs) => Promise<unknown>>().mockResolvedValue(programs)
  const count = vi.fn().mockResolvedValue(total)
  const prisma = {
    program: { findMany, count },
    $transaction,
  }
  return { findMany, count, repository: new ProgramsRepository(prisma as unknown as PrismaService) }
}

describe('ProgramsRepository.findActivePublic', () => {
  it('lists only public, active programs when there is no search text', async () => {
    const { repository, findMany, count } = setup()
    await repository.findActivePublic({ skip: 0, take: 10, now })
    const where = { entryIsPublic: true, AND: [activeFilter] }
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(count).toHaveBeenCalledWith({ where })
  })

  it('matches name, description, search term and active topic, ignoring case', async () => {
    const { repository, findMany, count } = setup()
    await repository.findActivePublic({ text: 'fire', skip: 0, take: 10, now })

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
    const { repository, findMany } = setup()
    await repository.findActivePublic({ text: '50%_off\\', skip: 0, take: 10, now })
    const values = containsValues(findMany.mock.calls[0]![0].where)
    expect(values).toHaveLength(5)
    expect(new Set(values)).toEqual(new Set(['50\\%\\_off\\\\']))
  })

  it('reads the rows and the count on one repeatable-read snapshot', async () => {
    const { repository } = setup()
    await repository.findActivePublic({ skip: 0, take: 10, now })
    expect($transaction).toHaveBeenCalledWith(expect.any(Array), {
      isolationLevel: 'RepeatableRead',
    })
  })

  it('sorts by name then id, and pages with skip and take', async () => {
    const { repository, findMany } = setup()
    await repository.findActivePublic({ skip: 20, take: 10, now })
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: [{ name: 'asc' }, { id: 'asc' }], skip: 20, take: 10 }),
    )
  })

  it('selects only the displayed columns, with contact methods in display order', async () => {
    const { repository, findMany } = setup()
    await repository.findActivePublic({ skip: 0, take: 10, now })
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

  it('returns plain rows and the total', async () => {
    const { repository } = setup([program()], 13)
    await expect(repository.findActivePublic({ skip: 0, take: 10, now })).resolves.toEqual({
      rows: [
        {
          publicId: '3f2b8c1e-6a4d-4c1a-9d0e-5b7a1c2d3e4f',
          name: 'Fire information line',
          description: 'Wildfire updates.',
          isUrgent: false,
          isAvailable24h: false,
          organizationName: 'Ministry of Wellness',
          contactMethods: [{ label: 'Phone', value: '1-800-000-0000' }],
        },
      ],
      total: 13,
    })
  })

  it.each([
    ['not public', { entryIsPublic: false }],
    ['ended', { endDate: past }],
    ['not yet effective', { effectiveDate: future }],
  ])('keeps the program but hides the name of an organization that is %s', async (_n, change) => {
    const { repository } = setup([program(change)])
    const { rows } = await repository.findActivePublic({ skip: 0, take: 10, now })
    expect(rows).toHaveLength(1)
    expect(rows[0]!.organizationName).toBeNull()
  })

  it('shows the name of an organization that ends in the future', async () => {
    const { repository } = setup([program({ endDate: future })])
    const { rows } = await repository.findActivePublic({ skip: 0, take: 10, now })
    expect(rows[0]!.organizationName).toBe('Ministry of Wellness')
  })
})
