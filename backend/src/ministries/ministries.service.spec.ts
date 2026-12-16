import { NotFoundException } from '@nestjs/common'
import type {
  LeadershipHolder,
  MinistryLeadership,
  MinistryListRow,
  PageOffice,
  PagePosition,
  PageTypeCode,
} from './ministries.repository'
import { MinistriesService } from './ministries.service'
import type { OwnedProgramRow } from '../programs/programs.repository'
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

const page = (
  ministry: MinistryListRow | undefined,
  rest: { positions?: PagePosition[]; offices?: unknown[]; programs?: OwnedProgramRow[] } = {},
) => (ministry ? { ministry, positions: [], offices: [], programs: [], ...rest } : null)

// Every row gets an empty entry, as the repository gives, unless the test says otherwise.
const setup = (rows: MinistryListRow[], given = new Map<string, MinistryLeadership>()) => {
  const leadership = new Map([...rows.map((row) => [row.publicId, empty] as const), ...given])
  const list = vi.fn().mockResolvedValue({ ministries: rows, leadership })
  const findOne = vi.fn().mockResolvedValue(page(rows[0]))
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
  const method = (label: string, value: string, contactMethodTypeCode = 'phone') => ({
    label,
    value,
    contactMethodTypeCode,
  })
  const office = (overrides: Partial<PageOffice> = {}): PageOffice => ({
    mailAddress1: '1 ZZ Test Street',
    mailAddress2: null,
    mailCity: 'Victoria',
    mailProvince: 'BC',
    mailPostalCode: 'V8W 0A1',
    contactMethods: [method('Phone', '250-555-0110')],
    ...overrides,
  })
  const position = (overrides: Partial<PagePosition> = {}): PagePosition => ({
    positionTypeCode: 'minister',
    title: 'ZZ Test Minister',
    holder: holder('Pat', 'Example'),
    office: office(),
    ...overrides,
  })
  const program = (overrides: Partial<OwnedProgramRow> = {}): OwnedProgramRow => ({
    publicId: 'p1',
    name: 'Report a wildfire',
    description: 'Call 9-1-1 first.',
    isUrgent: true,
    isAvailable24h: false,
    contactMethods: [{ label: 'Phone', value: '1-800-555-0100' }],
    ...overrides,
  })
  const given = async (rest: Parameters<typeof page>[1]) => {
    const { service, findOne } = setup([ministry('a', 'Agriculture')])
    findOne.mockResolvedValue(page(ministry('a', 'Agriculture'), rest))
    return service.findOne('a')
  }

  it('returns the ministry with its group, and nothing else to show', async () => {
    const { service, findOne } = setup([ministry('a', 'Agriculture')])
    await expect(service.findOne('a')).resolves.toEqual({
      publicId: 'a',
      name: 'Agriculture',
      group: { key: 'ministry', name: 'Ministry' },
      positions: [],
      generalEnquiries: null,
      mediaEnquiries: null,
      programs: [],
    })
    expect(findOne).toHaveBeenCalledWith({ publicId: 'a' })
  })

  it('maps the Office of the Premier to its key, and never returns the type code', async () => {
    const { service } = setup([ministry('p', 'Premier', 'P')])
    const result = await service.findOne('p')
    expect(result.group.key).toBe('premier-office')
    expect(JSON.stringify(result)).not.toContain('"code"')
  })

  it('throws NotFoundException when the repository has no such ministry', async () => {
    const { service } = setup([])
    await expect(service.findOne('a')).rejects.toBeInstanceOf(NotFoundException)
  })

  it('throws NotFoundException for a type that has no group', async () => {
    const { service } = setup([ministry('a', 'Crown', 'C')])
    await expect(service.findOne('a')).rejects.toBeInstanceOf(NotFoundException)
  })

  it.each<[PageTypeCode, string]>([
    ['premier', 'premier'],
    ['minister', 'minister'],
    ['minister_of_state', 'minister-of-state'],
    ['deputy_minister', 'deputy-minister'],
  ])('gives the position type %s the role %s', async (positionTypeCode, role) => {
    const result = await given({ positions: [position({ positionTypeCode })] })
    expect(result.positions[0]!.role).toBe(role)
  })

  it('shows the holder by name and the acting flag, in the order read', async () => {
    const result = await given({
      positions: [
        position({ title: 'First', holder: holder('Linden', 'Example', true) }),
        position({ title: 'Second', holder: holder('Jules', 'Placeholder') }),
      ],
    })
    expect(result.positions.map(({ title, holder }) => [title, holder])).toEqual([
      ['First', { name: 'Linden Example', acting: true }],
      ['Second', { name: 'Jules Placeholder', acting: false }],
    ])
  })

  it('maps an office to its address and methods, and a missing address to null mail', async () => {
    const result = await given({
      positions: [
        position({ office: office({ mailAddress2: 'Suite 2' }) }),
        position({ office: office({ mailAddress1: null }) }),
      ],
    })
    expect(result.positions[0]!.office).toEqual({
      mail: {
        address1: '1 ZZ Test Street',
        address2: 'Suite 2',
        city: 'Victoria',
        province: 'BC',
        postalCode: 'V8W 0A1',
      },
      contactMethods: [{ label: 'Phone', value: '250-555-0110' }],
    })
    expect(result.positions[1]!.office).toEqual({
      mail: null,
      contactMethods: [{ label: 'Phone', value: '250-555-0110' }],
    })
  })

  it('gives null for an office with no address and no methods, or no office', async () => {
    const result = await given({
      positions: [
        position({ office: office({ mailAddress1: null, contactMethods: [] }) }),
        position({ office: null }),
      ],
    })
    expect(result.positions.map(({ office }) => office)).toEqual([null, null])
  })

  it('picks general and media enquiries by name, and ignores another office', async () => {
    const result = await given({
      offices: [
        {
          name: 'Other',
          ...office({ contactMethods: [method('Phone', '250-555-0199')] }),
        },
        {
          name: 'Media enquiries',
          ...office({ contactMethods: [method('Telephone', '250-555-0121')] }),
        },
        {
          name: 'General enquiries',
          ...office({ contactMethods: [method('Fax', '250-555-0120')] }),
        },
      ],
    })
    expect(result.generalEnquiries?.contactMethods).toEqual([
      { label: 'Fax', value: '250-555-0120' },
    ])
    expect(result.mediaEnquiries?.contactMethods).toEqual([
      { label: 'Telephone', value: '250-555-0121' },
    ])
    expect(JSON.stringify(result)).not.toContain('0199')
  })

  it('takes the first of two offices with the same name, as read', async () => {
    const result = await given({
      offices: [
        { name: 'General enquiries', ...office({ contactMethods: [method('A', '1')] }) },
        { name: 'General enquiries', ...office({ contactMethods: [method('B', '2')] }) },
      ],
    })
    expect(result.generalEnquiries?.contactMethods).toEqual([{ label: 'A', value: '1' }])
  })

  it('never sends the media office address, only its numbers', async () => {
    const result = await given({
      offices: [{ name: 'Media enquiries', ...office({ mailAddress2: 'Suite 2' }) }],
    })
    expect(result.mediaEnquiries).toEqual({
      mail: null,
      contactMethods: [{ label: 'Phone', value: '250-555-0110' }],
    })
    expect(JSON.stringify(result)).not.toContain('ZZ Test Street')
  })

  it('drops a mail-type method from the media office, and keeps the other methods', async () => {
    const result = await given({
      offices: [
        {
          name: 'Media enquiries',
          ...office({
            contactMethods: [
              method('Telephone', '250-555-0121'),
              method('Mail', 'PO Box 999 Test City', 'mail'),
              method('Email', 'media@example.invalid', 'email'),
            ],
          }),
        },
      ],
    })
    expect(result.mediaEnquiries).toEqual({
      mail: null,
      contactMethods: [
        { label: 'Telephone', value: '250-555-0121' },
        { label: 'Email', value: 'media@example.invalid' },
      ],
    })
    expect(JSON.stringify(result)).not.toContain('PO Box 999')
  })

  it('gives no media enquiries when its only method is a mail-type method', async () => {
    const result = await given({
      offices: [
        {
          name: 'Media enquiries',
          ...office({ contactMethods: [method('Mail', 'PO Box 999 Test City', 'mail')] }),
        },
      ],
    })
    expect(result.mediaEnquiries).toBeNull()
  })

  it('leaves a mail-type method on the general office as it is', async () => {
    const result = await given({
      offices: [
        {
          name: 'General enquiries',
          ...office({ contactMethods: [method('Mail', 'PO Box 1 Test City', 'mail')] }),
        },
      ],
    })
    expect(result.generalEnquiries?.contactMethods).toEqual([
      { label: 'Mail', value: 'PO Box 1 Test City' },
    ])
  })

  it('gives no media enquiries for an office with an address but no numbers', async () => {
    const result = await given({
      offices: [{ name: 'Media enquiries', ...office({ contactMethods: [] }) }],
    })
    expect(result.mediaEnquiries).toBeNull()
    expect(JSON.stringify(result)).not.toContain('ZZ Test Street')
  })

  it('gives null enquiries when there is no such office', async () => {
    const result = await given({ offices: [{ name: 'Other', ...office() }] })
    expect(result.generalEnquiries).toBeNull()
    expect(result.mediaEnquiries).toBeNull()
  })

  it('maps programs, with the description for urgent ones only', async () => {
    const result = await given({
      programs: [
        program(),
        program({
          publicId: 'p2',
          name: 'Health line',
          description: 'Not carried.',
          isUrgent: false,
          isAvailable24h: true,
        }),
      ],
    })
    expect(result.programs).toEqual([
      {
        publicId: 'p1',
        name: 'Report a wildfire',
        urgent: true,
        available24h: false,
        description: 'Call 9-1-1 first.',
        contactMethods: [{ label: 'Phone', value: '1-800-555-0100' }],
      },
      {
        publicId: 'p2',
        name: 'Health line',
        urgent: false,
        available24h: true,
        description: null,
        contactMethods: [{ label: 'Phone', value: '1-800-555-0100' }],
      },
    ])
  })

  it('passes a failed read on', async () => {
    const { service, findOne } = setup([ministry('a', 'Agriculture')])
    findOne.mockRejectedValue(new Error('down'))
    await expect(service.findOne('a')).rejects.toThrow('down')
  })
})
