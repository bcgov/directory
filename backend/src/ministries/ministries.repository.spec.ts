import type { Prisma } from '../../generated/prisma/client.js'
import {
  GENERAL_ENQUIRIES_OFFICE,
  MEDIA_ENQUIRIES_OFFICE,
  MinistriesRepository,
} from './ministries.repository'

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

describe('MinistriesRepository.findLeadership', () => {
  type Holder = { isActing?: boolean; given: string; surname?: string; ended?: boolean }
  const row = (
    organization: string,
    positionTypeCode: string,
    holders: Holder[] = [],
  ): Record<string, unknown> => ({
    positionTypeCode,
    organization: { publicId: organization },
    appointments: holders.map(({ isActing = false, given, surname = 'Sample', ended = false }) => ({
      isActing,
      person: {
        givenName: given,
        surname,
        effectiveDate: new Date('2020-01-01T00:00:00Z'),
        endDate: ended ? new Date('2026-01-01T00:00:00Z') : null,
      },
    })),
  })
  const holder = (givenName: string, isActing = false, surname = 'Sample') => ({
    givenName,
    surname,
    isActing,
  })

  const setupPositions = (rows: Record<string, unknown>[] = []) => {
    const findMany = vi.fn<(args: FindManyArgs) => Promise<unknown>>().mockResolvedValue(rows)
    const db = { position: { findMany } } as unknown as Prisma.TransactionClient
    return { findMany, db, repository: new MinistriesRepository() }
  }
  const find = (
    { repository, db }: ReturnType<typeof setupPositions>,
    ids: readonly string[] = ['a'],
  ) => repository.findLeadership(db, { organizationPublicIds: ids, now })
  type PositionQuery = {
    where: Record<string, unknown>
    orderBy: unknown
    select: {
      positionTypeCode: boolean
      organization: unknown
      appointments: { where: unknown; orderBy: unknown; take: number; select: unknown }
    }
  }
  const query = ({ findMany }: ReturnType<typeof setupPositions>) =>
    findMany.mock.calls[0]![0] as unknown as PositionQuery

  it('asks only for premier, minister and deputy minister positions of public, active organizations', async () => {
    const setup = setupPositions()
    await find(setup, ['a', 'b'])
    expect(query(setup).where).toEqual({
      positionTypeCode: { in: ['premier', 'minister', 'deputy_minister'] },
      organization: { publicId: { in: ['a', 'b'] }, entryIsPublic: true, AND: [activeFilter] },
      AND: [activeFilter],
    })
  })

  it('takes positions in display order then id, and appointments acting first', async () => {
    const setup = setupPositions()
    await find(setup)
    const { orderBy, select } = query(setup)
    expect(orderBy).toEqual([{ displayOrder: 'asc' }, { id: 'asc' }])
    expect(select.appointments.orderBy).toEqual([{ isActing: 'desc' }, { id: 'asc' }])
  })

  it('takes the one current appointment that decides, acting first, without filtering the person', async () => {
    const setup = setupPositions()
    await find(setup)
    const { appointments } = query(setup).select
    expect(appointments.where).toEqual({ AND: [activeFilter] })
    expect(appointments.orderBy).toEqual([{ isActing: 'desc' }, { id: 'asc' }])
    expect(appointments.take).toBe(1)
  })

  it('selects only names, the person dates that decide, the acting flag and what groups the rows', async () => {
    const setup = setupPositions()
    await find(setup)
    const { appointments, ...position } = query(setup).select
    expect(position).toEqual({
      positionTypeCode: true,
      organization: { select: { publicId: true } },
    })
    expect(appointments.select).toEqual({
      isActing: true,
      person: { select: { givenName: true, surname: true, effectiveDate: true, endDate: true } },
    })
  })

  it('reads once for any number of ministries', async () => {
    const setup = setupPositions()
    const ids = Array.from({ length: 10 }, (_, i) => `m-${i}`)
    const result = await find(setup, ids)
    expect(setup.findMany).toHaveBeenCalledTimes(1)
    expect([...result.keys()]).toEqual(ids)
  })

  it('reads nothing for no ids', async () => {
    const setup = setupPositions()
    await expect(find(setup, [])).resolves.toEqual(new Map())
    expect(setup.findMany).not.toHaveBeenCalled()
  })

  it('gives an organization with no positions an empty entry', async () => {
    const result = await find(setupPositions(), ['a'])
    expect(result.get('a')).toEqual({ leader: null, deputy: [] })
  })

  it('takes the first minister and the first deputy', async () => {
    const result = await find(
      setupPositions([
        row('a', 'minister', [{ given: 'Yarrow' }]),
        row('a', 'deputy_minister', [{ given: 'Tatum' }]),
        row('a', 'deputy_minister', [{ given: 'Associate' }]),
      ]),
    )
    expect(result.get('a')).toEqual({
      leader: { role: 'minister', holders: [holder('Yarrow')] },
      deputy: [holder('Tatum')],
    })
  })

  it('leaves minister of state and parliamentary secretary out even if returned', async () => {
    const result = await find(
      setupPositions([
        row('a', 'minister_of_state', [{ given: 'State' }]),
        row('a', 'parliamentary_secretary', [{ given: 'Secretary' }]),
      ]),
    )
    expect(result.get('a')).toEqual({ leader: null, deputy: [] })
  })

  it('shows the acting holder the query put first, and only that holder', async () => {
    const result = await find(
      setupPositions([
        row('a', 'minister', [{ given: 'Acting', isActing: true }, { given: 'Substantive' }]),
      ]),
    )
    expect(result.get('a')!.leader!.holders).toEqual([holder('Acting', true)])
  })

  it('treats a position as vacant when the deciding appointment is the acting one and its person has ended', async () => {
    const result = await find(
      setupPositions([
        row('a', 'minister', [
          { given: 'ActingEnded', isActing: true, ended: true },
          { given: 'Substantive' },
        ]),
        row('a', 'deputy_minister', [
          { given: 'ActingEnded', isActing: true, ended: true },
          { given: 'SubstantiveDeputy' },
        ]),
      ]),
    )
    expect(result.get('a')).toEqual({
      leader: { role: 'minister', holders: [] },
      deputy: [],
    })
  })

  it('does not fall through to a second position when the first one is vacant by an ended person', async () => {
    const result = await find(
      setupPositions([
        row('a', 'premier', [{ given: 'Gone', ended: true }]),
        row('a', 'premier', [{ given: 'Second' }]),
        row('a', 'minister', [{ given: 'Minister' }]),
        row('a', 'deputy_minister', [{ given: 'Gone', ended: true }]),
        row('a', 'deputy_minister', [{ given: 'Associate' }]),
      ]),
    )
    expect(result.get('a')).toEqual({
      leader: { role: 'premier', holders: [] },
      deputy: [],
    })
  })

  it('shows a substantive holder whose person is current when nobody is acting', async () => {
    const result = await find(setupPositions([row('a', 'minister', [{ given: 'Substantive' }])]))
    expect(result.get('a')!.leader!.holders).toEqual([holder('Substantive')])
  })

  it('keeps a vacant first deputy position empty rather than using the associate deputy', async () => {
    const result = await find(
      setupPositions([
        row('a', 'deputy_minister'),
        row('a', 'deputy_minister', [{ given: 'Associate' }]),
      ]),
    )
    expect(result.get('a')!.deputy).toEqual([])
  })

  it('keeps a vacant minister position as a leader with no holders', async () => {
    const result = await find(
      setupPositions([row('a', 'minister'), row('a', 'minister', [{ given: 'Second' }])]),
    )
    expect(result.get('a')!.leader).toEqual({ role: 'minister', holders: [] })
  })

  it('keeps a vacant premier position as the leader ahead of a held minister position', async () => {
    const result = await find(
      setupPositions([row('a', 'premier'), row('a', 'minister', [{ given: 'Minister' }])]),
    )
    expect(result.get('a')!.leader).toEqual({ role: 'premier', holders: [] })
  })

  it('puts the premier in the leader slot ahead of a minister position', async () => {
    const result = await find(
      setupPositions([
        row('a', 'minister', [{ given: 'Minister' }]),
        row('a', 'premier', [{ given: 'Premier' }]),
      ]),
    )
    expect(result.get('a')!.leader).toEqual({ role: 'premier', holders: [holder('Premier')] })
  })

  it('uses the minister when the premier position is absent', async () => {
    const result = await find(setupPositions([row('a', 'minister', [{ given: 'Minister' }])]))
    expect(result.get('a')!.leader!.role).toBe('minister')
  })

  it('keeps each ministry to its own rows when the batch interleaves them', async () => {
    const result = await find(
      setupPositions([
        row('a', 'minister', [{ given: 'MinisterA' }]),
        row('b', 'minister', [{ given: 'MinisterB', isActing: true }, { given: 'SubstantiveB' }]),
        row('a', 'deputy_minister', [{ given: 'DeputyA' }]),
        row('c', 'premier', [{ given: 'PremierC' }]),
        row('b', 'deputy_minister'),
        row('a', 'deputy_minister', [{ given: 'AssociateA' }]),
        row('b', 'deputy_minister', [{ given: 'AssociateB' }]),
        row('c', 'minister', [{ given: 'MinisterC' }]),
        row('b', 'minister', [{ given: 'SecondB' }]),
        row('c', 'deputy_minister', [{ given: 'DeputyC' }]),
      ]),
      ['a', 'b', 'c', 'd'],
    )
    expect(Object.fromEntries(result)).toEqual({
      a: {
        leader: { role: 'minister', holders: [holder('MinisterA')] },
        deputy: [holder('DeputyA')],
      },
      b: {
        leader: {
          role: 'minister',
          holders: [holder('MinisterB', true)],
        },
        deputy: [],
      },
      c: {
        leader: { role: 'premier', holders: [holder('PremierC')] },
        deputy: [holder('DeputyC')],
      },
      d: { leader: null, deputy: [] },
    })
  })

  it('passes a failed read on', async () => {
    const setup = setupPositions()
    setup.findMany.mockRejectedValue(new Error('down'))
    await expect(find(setup)).rejects.toThrow('down')
  })
})

describe('MinistriesRepository.findPagePositions', () => {
  const organizationPublicId = '7e2c9a14-6d3b-4f85-b1a0-3c5e7d9f1a24'
  const officeRow = {
    mailAddress1: '1 ZZ Test Street',
    mailAddress2: null,
    mailCity: 'Victoria',
    mailProvince: 'BC',
    mailPostalCode: 'V8W 0A1',
    contactMethods: [{ label: 'Phone', value: '250-555-0110' }],
  }
  const appointment = (ended = false, isActing = true, givenName = 'Linden') => ({
    isActing,
    person: {
      givenName,
      surname: 'Example',
      effectiveDate: new Date('2020-01-01T00:00:00Z'),
      endDate: ended ? new Date('2026-01-01T00:00:00Z') : null,
    },
  })
  const position = (overrides: Record<string, unknown> = {}) => ({
    positionTypeCode: 'minister',
    title: 'ZZ Test Minister',
    appointments: [appointment()],
    offices: [officeRow],
    ...overrides,
  })

  const setupPositions = (rows: Record<string, unknown>[] = []) => {
    const findMany = vi.fn<(args: FindManyArgs) => Promise<unknown>>().mockResolvedValue(rows)
    const db = { position: { findMany } } as unknown as Prisma.TransactionClient
    return { findMany, db, repository: new MinistriesRepository() }
  }
  const find = ({ repository, db }: ReturnType<typeof setupPositions>) =>
    repository.findPagePositions(db, { organizationPublicId, now })
  type Query = {
    where: unknown
    orderBy: unknown
    select: {
      appointments: unknown
      offices: { where: unknown; orderBy: unknown; take: number; select: Record<string, unknown> }
    } & Record<string, unknown>
  }
  const query = ({ findMany }: ReturnType<typeof setupPositions>) =>
    findMany.mock.calls[0]![0] as unknown as Query

  it('asks for the four page types only, so parliamentary secretaries are never read', async () => {
    const setup = setupPositions()
    await find(setup)
    expect(query(setup).where).toEqual({
      positionTypeCode: { in: ['premier', 'minister', 'minister_of_state', 'deputy_minister'] },
      organization: {
        entryIsPublic: true,
        organizationTypeCode: { in: ['M', 'P'] },
        AND: [activeFilter],
        publicId: organizationPublicId,
      },
      AND: [activeFilter],
      appointments: { some: { AND: [activeFilter] } },
    })
    expect(query(setup).orderBy).toEqual([{ displayOrder: 'asc' }, { id: 'asc' }])
  })

  it('reads the one deciding appointment, acting first, and one current office', async () => {
    const setup = setupPositions()
    await find(setup)
    const { appointments, offices } = query(setup).select
    expect(appointments).toEqual({
      where: { AND: [activeFilter] },
      orderBy: [{ isActing: 'desc' }, { id: 'asc' }],
      take: 1,
      select: {
        isActing: true,
        person: { select: { givenName: true, surname: true, effectiveDate: true, endDate: true } },
      },
    })
    expect(offices.where).toEqual({ AND: [activeFilter] })
    expect(offices.orderBy).toEqual([{ effectiveDate: 'desc' }, { id: 'asc' }])
    expect(offices.take).toBe(1)
    expect(offices.select['contactMethods']).toEqual({
      select: { label: true, value: true, contactMethodTypeCode: true },
      orderBy: { displayOrder: 'asc' },
    })
  })

  it('selects no id and no date', async () => {
    const setup = setupPositions()
    await find(setup)
    const { select } = query(setup)
    expect(Object.keys(select).sort()).toEqual([
      'appointments',
      'offices',
      'positionTypeCode',
      'title',
    ])
    expect(Object.keys(query(setup).select.offices.select).sort()).toEqual([
      'contactMethods',
      'mailAddress1',
      'mailAddress2',
      'mailCity',
      'mailPostalCode',
      'mailProvince',
    ])
  })

  it('only asks for positions with a current appointment', async () => {
    const setup = setupPositions()
    await find(setup)
    expect(query(setup).where).toMatchObject({
      appointments: { some: { AND: [activeFilter] } },
    })
  })

  it('returns the holder and the office, and no position without an appointment', async () => {
    const result = await find(
      setupPositions([position(), position({ appointments: [], offices: [officeRow] })]),
    )
    expect(result).toEqual([
      {
        positionTypeCode: 'minister',
        title: 'ZZ Test Minister',
        holder: { givenName: 'Linden', surname: 'Example', isActing: true },
        office: officeRow,
      },
    ])
  })

  it('drops a position, and its office, when the deciding acting appointment has an ended person, whatever else is read', async () => {
    const result = await find(
      setupPositions([
        position({
          appointments: [appointment(true), appointment(false, false, 'Jules')],
          offices: [officeRow],
        }),
      ]),
    )
    expect(result).toEqual([])
  })

  it('shows the substantive holder when nobody is acting', async () => {
    const result = await find(
      setupPositions([position({ appointments: [appointment(false, false, 'Jules')] })]),
    )
    expect(result.map(({ holder }) => holder.givenName)).toEqual(['Jules'])
  })

  it('passes a failed read on', async () => {
    const setup = setupPositions()
    setup.findMany.mockRejectedValue(new Error('down'))
    await expect(find(setup)).rejects.toThrow('down')
  })
})

describe('MinistriesRepository.findNamedOffices', () => {
  const organizationPublicId = '7e2c9a14-6d3b-4f85-b1a0-3c5e7d9f1a24'

  it('finds the named offices of one public, active organization that are current', async () => {
    const findMany = vi.fn<(args: FindManyArgs) => Promise<unknown>>().mockResolvedValue([])
    const db = { office: { findMany } } as unknown as Prisma.TransactionClient
    await new MinistriesRepository().findNamedOffices(db, {
      organizationPublicId,
      names: [GENERAL_ENQUIRIES_OFFICE, MEDIA_ENQUIRIES_OFFICE],
      now,
    })
    const args = findMany.mock.calls[0]![0]
    expect(args.where).toEqual({
      name: { in: ['General enquiries', 'Media enquiries'] },
      organization: {
        entryIsPublic: true,
        organizationTypeCode: { in: ['M', 'P'] },
        AND: [activeFilter],
        publicId: organizationPublicId,
      },
      AND: [activeFilter],
    })
    expect(Object.keys(args.select).sort()).toEqual([
      'contactMethods',
      'mailAddress1',
      'mailAddress2',
      'mailCity',
      'mailPostalCode',
      'mailProvince',
      'name',
    ])
  })
})
