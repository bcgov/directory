import { SEARCH_PAGE_SIZE } from '@directory/shared'
import type { MinistryRow } from '../ministries/ministries.repository'
import type { ProgramRow } from '../programs/programs.repository'
import type { SearchRepository } from './search.repository'
import { SearchService } from './search.service'

const programRow: ProgramRow & { id: number; organizationId: number } = {
  id: 7,
  organizationId: 3,
  publicId: '3f2b8c1e-6a4d-4c1a-9d0e-5b7a1c2d3e4f',
  name: 'Wellness crisis line',
  description: 'Support for mental health crises.',
  isUrgent: true,
  isAvailable24h: false,
  organizationName: 'Ministry of Wellness and Recreation',
  contactMethods: [{ label: 'Phone', value: '1-800-000-0000' }],
}

const ministryRow: MinistryRow & { id: number; organizationCode: string } = {
  id: 4,
  organizationCode: 'WR',
  publicId: '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21',
  name: 'Ministry of Wellness and Recreation',
}

describe('SearchService', () => {
  const findPage = vi.fn<SearchRepository['findPage']>()
  const service = new SearchService({ findPage } as unknown as SearchRepository)

  beforeEach(() => {
    findPage.mockReset()
    findPage.mockResolvedValue({ ministries: [], programs: [programRow], total: 23 })
  })

  it('returns exactly the program fields the page shows, identified by public id', async () => {
    const { items } = await service.search({ q: 'fire', page: 1 })
    expect(items).toHaveLength(1)
    expect(Object.keys(items[0]!).sort()).toEqual([
      'available24h',
      'contactMethods',
      'description',
      'name',
      'organizationName',
      'publicId',
      'type',
      'urgent',
    ])
    expect(items[0]).toEqual({
      type: 'program',
      publicId: programRow.publicId,
      name: programRow.name,
      description: programRow.description,
      organizationName: programRow.organizationName,
      urgent: true,
      available24h: false,
      contactMethods: [{ label: 'Phone', value: '1-800-000-0000' }],
    })
  })

  it('returns exactly the public id, name and type of a ministry', async () => {
    findPage.mockResolvedValue({ ministries: [ministryRow], programs: [], total: 1 })
    const { items } = await service.search({ q: 'wellness', page: 1 })
    expect(Object.keys(items[0]!).sort()).toEqual(['name', 'publicId', 'type'])
    expect(items[0]).toEqual({
      type: 'ministry',
      publicId: ministryRow.publicId,
      name: ministryRow.name,
    })
  })

  it('lists ministries before programs and totals both', async () => {
    findPage.mockResolvedValue({ ministries: [ministryRow], programs: [programRow], total: 2 })
    const results = await service.search({ q: 'wellness', page: 1 })
    expect(results.items.map((item) => item.type)).toEqual(['ministry', 'program'])
    expect(results.total).toBe(2)
  })

  it('skips the earlier pages and passes the paging fields through', async () => {
    const results = await service.search({ q: 'fire', page: 3 })
    expect(findPage).toHaveBeenCalledWith({
      text: 'fire',
      types: ['program', 'ministry'],
      skip: 2 * SEARCH_PAGE_SIZE,
      take: SEARCH_PAGE_SIZE,
    })
    expect(results).toMatchObject({ page: 3, pageSize: SEARCH_PAGE_SIZE, total: 23 })
  })

  it.each(['program', 'ministry'] as const)(
    'asks only for %s when the type is given',
    async (type) => {
      await service.search({ q: 'fire', type, page: 1 })
      expect(findPage).toHaveBeenCalledWith(expect.objectContaining({ types: [type] }))
    },
  )

  it('asks for every result when there is no search text', async () => {
    await service.search({ q: '', page: 1 })
    expect(findPage).toHaveBeenCalledWith({
      text: undefined,
      types: ['program', 'ministry'],
      skip: 0,
      take: SEARCH_PAGE_SIZE,
    })
  })
})
