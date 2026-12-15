import { NotFoundException } from '@nestjs/common'
import type { LeadershipHolder, MinistryLeadership, MinistryListRow } from './ministries.repository'
import { MinistriesService } from './ministries.service'
import type { MinistryPagesRepository } from './ministry-pages.repository'

const ministry = (publicId: string, name: string, code = 'M'): MinistryListRow => ({
  publicId,
  name,
  organizationType: {
    code,
    description: code === 'P' ? 'Office of the Premier and Cabinet Office' : 'Ministry',
  },
})
const holder = (givenName: string, surname: string, isActing = false): LeadershipHolder => ({
  givenName,
  surname,
  isActing,
})

const empty: MinistryLeadership = { leader: null, deputy: [] }

// Every row gets an empty entry, as the repository gives, unless the test says otherwise.
const setup = (rows: MinistryListRow[], given = new Map<string, MinistryLeadership>()) => {
  const leadership = new Map([...rows.map((row) => [row.publicId, empty] as const), ...given])
  const list = vi.fn().mockResolvedValue({ ministries: rows, leadership })
  const findOne = vi.fn().mockResolvedValue(rows[0] ?? null)
  const service = new MinistriesService({ list, findOne } as unknown as MinistryPagesRepository)
  return { service, list, findOne }
}

describe('MinistriesService.list', () => {
  it('puts the Office of the Premier before the ministries, whatever order the rows arrive in', async () => {
    const { service } = setup([
      ministry('a', 'Agriculture'),
      ministry('b', 'Forests'),
      ministry('p', 'Premier', 'P'),
    ])
    const { groups } = await service.list()
    expect(groups.map(({ group }) => group)).toEqual([
      { key: 'premier-office', name: 'Office of the Premier and Cabinet Office' },
      { key: 'ministry', name: 'Ministry' },
    ])
    expect(groups.map(({ ministries }) => ministries.map(({ name }) => name))).toEqual([
      ['Premier'],
      ['Agriculture', 'Forests'],
    ])
  })

  it('keeps the order of the rows, and ministries with equal names', async () => {
    const { service } = setup([ministry('b', 'Same'), ministry('a', 'Same')])
    const { groups } = await service.list()
    expect(groups[0]!.ministries.map(({ publicId }) => publicId)).toEqual(['b', 'a'])
  })

  it('leaves out a group with no ministries', async () => {
    const { service } = setup([ministry('a', 'Agriculture')])
    expect((await service.list()).groups.map(({ group }) => group.key)).toEqual(['ministry'])
  })

  it('has no groups when there are no ministries', async () => {
    const { service } = setup([])
    await expect(service.list()).resolves.toEqual({ groups: [] })
  })

  it('shows the leader and deputy by name, acting first holder as acting', async () => {
    const leadership = new Map<string, MinistryLeadership>([
      [
        'a',
        {
          leader: {
            role: 'minister',
            holders: [holder('Pat', 'Example', true), holder('Sam', 'Sample')],
          },
          deputy: [holder('Lee', 'Placeholder')],
        },
      ],
    ])
    const { service } = setup([ministry('a', 'Agriculture')], leadership)
    expect((await service.list()).groups[0]!.ministries[0]).toEqual({
      publicId: 'a',
      name: 'Agriculture',
      leader: { role: 'minister', name: 'Pat Example', acting: true },
      deputy: { name: 'Lee Placeholder', acting: false },
    })
  })

  it('shows the premier as the leader of the Office of the Premier', async () => {
    const leadership = new Map<string, MinistryLeadership>([
      ['p', { leader: { role: 'premier', holders: [holder('Pat', 'Example')] }, deputy: [] }],
    ])
    const { service } = setup([ministry('p', 'Premier', 'P')], leadership)
    expect((await service.list()).groups[0]!.ministries[0]!.leader).toEqual({
      role: 'premier',
      name: 'Pat Example',
      acting: false,
    })
  })

  it('shows no leader or deputy for a vacant position or an empty entry', async () => {
    const leadership = new Map<string, MinistryLeadership>([
      ['a', { leader: { role: 'minister', holders: [] }, deputy: [] }],
    ])
    const { service } = setup([ministry('a', 'Agriculture'), ministry('b', 'Forests')], leadership)
    const [a, b] = (await service.list()).groups[0]!.ministries
    expect(a).toMatchObject({ leader: null, deputy: null })
    expect(b).toMatchObject({ leader: null, deputy: null })
  })

  it('fails when a listed ministry has no leadership entry', async () => {
    const { service, list } = setup([ministry('a', 'Agriculture')])
    list.mockResolvedValue({ ministries: [ministry('a', 'Agriculture')], leadership: new Map() })
    await expect(service.list()).rejects.toThrow('Leadership was not read')
  })

  it('carries no database id, organization type code or person id', async () => {
    const leadership = new Map<string, MinistryLeadership>([
      ['a', { leader: { role: 'minister', holders: [holder('Pat', 'Example')] }, deputy: [] }],
    ])
    const { service } = setup([ministry('a', 'Agriculture')], leadership)
    const json = JSON.stringify(await service.list())
    expect(json).not.toMatch(/"(id|code|organizationTypeCode|personPublicId|givenName|surname)"/)
  })
})

describe('MinistriesService.findOne', () => {
  it('returns the ministry with its group', async () => {
    const { service, findOne } = setup([ministry('a', 'Agriculture')])
    await expect(service.findOne('a')).resolves.toEqual({
      publicId: 'a',
      name: 'Agriculture',
      group: { key: 'ministry', name: 'Ministry' },
    })
    expect(findOne).toHaveBeenCalledWith({ publicId: 'a' })
  })

  it('maps the Office of the Premier to its key, and never returns the type code', async () => {
    const { service } = setup([ministry('p', 'Premier', 'P')])
    const page = await service.findOne('p')
    expect(page.group.key).toBe('premier-office')
    expect(JSON.stringify(page)).not.toContain('"code"')
  })

  it('throws NotFoundException when the repository has no such ministry', async () => {
    const { service } = setup([])
    await expect(service.findOne('a')).rejects.toBeInstanceOf(NotFoundException)
  })
})
