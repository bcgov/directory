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

const forestsId = '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21'
const healthId = '4c7e2a19-83b5-4d06-a1f2-6e9d0b3c5a78'

const publicActiveWhere = {
  entryIsPublic: true,
  organizationTypeCode: { in: ['M', 'P'] },
  AND: [activeFilter],
}

describe('MinistriesRepository Browse and page reads', () => {
  const listed = {
    publicId: forestsId,
    name: 'Forests',
    organizationType: { code: 'M', description: 'Ministry' },
  }

  it('lists public, active ministries and offices by name then id', async () => {
    const findMany = vi.fn<(args: FindManyArgs) => Promise<unknown>>().mockResolvedValue([listed])
    const db = { organization: { findMany } } as unknown as Prisma.TransactionClient
    await expect(new MinistriesRepository().listActivePublic(db, { now })).resolves.toEqual([
      listed,
    ])
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: publicActiveWhere,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      }),
    )
  })

  it('finds one by public id under the same public, active filter', async () => {
    const findFirst = vi.fn().mockResolvedValue(listed)
    const db = { organization: { findFirst } } as unknown as Prisma.TransactionClient
    await expect(
      new MinistriesRepository().findActivePublicByPublicId(db, { publicId: forestsId, now }),
    ).resolves.toEqual(listed)
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { ...publicActiveWhere, publicId: forestsId } }),
    )
  })

  it('is null when nothing matches', async () => {
    const findFirst = vi.fn().mockResolvedValue(null)
    const db = { organization: { findFirst } } as unknown as Prisma.TransactionClient
    await expect(
      new MinistriesRepository().findActivePublicByPublicId(db, { publicId: forestsId, now }),
    ).resolves.toBeNull()
  })

  it('selects only the public id, name and group, never a database id', async () => {
    const findMany = vi.fn<(args: FindManyArgs) => Promise<unknown>>().mockResolvedValue([])
    const findFirst = vi.fn<(args: FindManyArgs) => Promise<unknown>>().mockResolvedValue(null)
    const db = { organization: { findMany, findFirst } } as unknown as Prisma.TransactionClient
    const repository = new MinistriesRepository()
    await repository.listActivePublic(db, { now })
    await repository.findActivePublicByPublicId(db, { publicId: forestsId, now })
    const select = {
      publicId: true,
      name: true,
      organizationType: { select: { code: true, description: true } },
    }
    expect(findMany.mock.calls[0]![0].select).toEqual(select)
    expect(findFirst.mock.calls[0]![0].select).toEqual(select)
  })
})

type PositionArgs = {
  where: unknown
  orderBy: unknown
  select: { appointments: unknown } & Record<string, unknown>
}
type HolderRow = { given: string; surname: string; acting?: boolean }
type PositionRow = {
  type: string
  org?: string
  holders?: HolderRow[]
}

// Rows as the database returns them: positions in (display_order, id) order, each with the
// appointments the query's own filter and order let through.
const leadershipSetup = (positions: PositionRow[]) => {
  const findMany = vi.fn<(args: PositionArgs) => Promise<unknown>>().mockResolvedValue(
    positions.map(({ type, org = forestsId, holders = [] }) => ({
      positionTypeCode: type,
      organization: { publicId: org },
      appointments: holders.map(({ given, surname, acting = false }) => ({
        isActing: acting,
        person: { givenName: given, surname },
      })),
    })),
  )
  const db = { position: { findMany } } as unknown as Prisma.TransactionClient
  const leadership = (ids: readonly string[] = [forestsId]) =>
    new MinistriesRepository().findCardLeadership(db, { organizationPublicIds: ids, now })
  return { findMany, leadership }
}

const pat = { given: 'Pat', surname: 'Example' }
const sam = { given: 'Sam', surname: 'Sample' }
const holder = ({ given, surname, acting = false }: HolderRow) => ({
  givenName: given,
  surname,
  isActing: acting,
})

describe('MinistriesRepository.findCardLeadership', () => {
  it('reads positions once, for the ids passed, with each active window applied', async () => {
    const { findMany, leadership } = leadershipSetup([])
    await leadership([forestsId, healthId])
    expect(findMany).toHaveBeenCalledTimes(1)
    const args = findMany.mock.calls[0]![0]
    expect(args.where).toEqual({
      positionTypeCode: { in: ['premier', 'minister', 'deputy_minister'] },
      organization: {
        publicId: { in: [forestsId, healthId] },
        entryIsPublic: true,
        AND: [activeFilter],
      },
      AND: [activeFilter],
    })
    expect(args.orderBy).toEqual([{ displayOrder: 'asc' }, { id: 'asc' }])
    expect(args.select.appointments).toEqual(
      expect.objectContaining({
        where: { AND: [activeFilter, { person: activeFilter }] },
        orderBy: [{ isActing: 'desc' }, { id: 'asc' }],
      }),
    )
  })

  it('makes no query for an empty list of ids', async () => {
    const { findMany, leadership } = leadershipSetup([])
    await expect(leadership([])).resolves.toEqual(new Map())
    expect(findMany).not.toHaveBeenCalled()
  })

  it('gives every id an entry, empty when it has no position', async () => {
    const { leadership } = leadershipSetup([])
    await expect(leadership([forestsId, healthId])).resolves.toEqual(
      new Map([
        [forestsId, { leader: null, deputy: [] }],
        [healthId, { leader: null, deputy: [] }],
      ]),
    )
  })

  it('returns the minister and the deputy, with the acting holder before the substantive one', async () => {
    const acting = { ...pat, acting: true }
    const { leadership } = leadershipSetup([
      { type: 'minister', holders: [acting, sam] },
      { type: 'deputy_minister', holders: [{ ...pat, acting: true }, sam] },
    ])
    const entry = (await leadership()).get(forestsId)
    expect(entry?.leader).toEqual({ role: 'minister', holders: [holder(acting), holder(sam)] })
    expect(entry?.deputy).toEqual([holder({ ...pat, acting: true }), holder(sam)])
  })

  it('prefers the premier to the minister', async () => {
    const { leadership } = leadershipSetup([
      { type: 'minister', holders: [sam] },
      { type: 'premier', holders: [pat] },
    ])
    expect((await leadership()).get(forestsId)?.leader).toEqual({
      role: 'premier',
      holders: [holder(pat)],
    })
  })

  it('uses the first position of a type, and a vacant first position does not fall through', async () => {
    const { leadership } = leadershipSetup([
      { type: 'minister', holders: [] },
      { type: 'minister', holders: [sam] },
      { type: 'deputy_minister', holders: [] },
      { type: 'deputy_minister', holders: [pat] },
    ])
    expect((await leadership()).get(forestsId)).toEqual({
      leader: { role: 'minister', holders: [] },
      deputy: [],
    })
  })

  it('does not fall through from a vacant premier position to the minister', async () => {
    const { leadership } = leadershipSetup([
      { type: 'premier', holders: [] },
      { type: 'minister', holders: [sam] },
    ])
    expect((await leadership()).get(forestsId)?.leader).toEqual({ role: 'premier', holders: [] })
  })

  it('asks for active positions only, so an ended first position gives way to the next one', async () => {
    // The ended position is not in the rows: the filter removes it, and the next active one leads.
    const { findMany, leadership } = leadershipSetup([
      { type: 'minister', holders: [sam] },
      { type: 'minister', holders: [pat] },
    ])
    const entry = (await leadership()).get(forestsId)
    expect(findMany.mock.calls[0]![0].where).toMatchObject({ AND: [activeFilter] })
    expect(entry?.leader).toEqual({ role: 'minister', holders: [holder(sam)] })
  })

  it('does not use an associate deputy as the deputy', async () => {
    const { leadership } = leadershipSetup([
      { type: 'deputy_minister', holders: [pat] },
      { type: 'deputy_minister', holders: [sam] },
    ])
    expect((await leadership()).get(forestsId)?.deputy).toEqual([holder(pat)])
  })

  it('keeps each organization to its own positions', async () => {
    const { leadership } = leadershipSetup([
      { type: 'minister', org: healthId, holders: [sam] },
      { type: 'minister', org: forestsId, holders: [pat] },
    ])
    const map = await leadership([forestsId, healthId])
    expect(map.get(forestsId)?.leader?.holders).toEqual([holder(pat)])
    expect(map.get(healthId)?.leader?.holders).toEqual([holder(sam)])
  })

  it('selects only names and acting, never an id, a date or a title', async () => {
    const { findMany, leadership } = leadershipSetup([])
    await leadership()
    const { appointments, ...select } = findMany.mock.calls[0]![0].select
    expect(select).toEqual({ positionTypeCode: true, organization: { select: { publicId: true } } })
    expect(appointments).toEqual(
      expect.objectContaining({
        select: { isActing: true, person: { select: { givenName: true, surname: true } } },
      }),
    )
  })
})
