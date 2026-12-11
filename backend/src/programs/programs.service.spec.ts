import { PROGRAM_SEARCH_PAGE_SIZE } from '@directory/shared'
import type { ProgramRow, ProgramsRepository } from './programs.repository'
import { ProgramsService } from './programs.service'

const row: ProgramRow & { id: number; organizationId: number } = {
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

describe('ProgramsService', () => {
  const findActivePublic = vi.fn<ProgramsRepository['findActivePublic']>()
  const service = new ProgramsService({ findActivePublic } as unknown as ProgramsRepository)

  beforeEach(() => {
    findActivePublic.mockReset()
    findActivePublic.mockResolvedValue({ rows: [row], total: 23 })
  })

  it('returns exactly the fields the page shows, identified by public id', async () => {
    const { items } = await service.search({ q: 'fire', page: 1 })
    expect(items).toHaveLength(1)
    expect(Object.keys(items[0]!).sort()).toEqual([
      'available24h',
      'contactMethods',
      'description',
      'name',
      'organizationName',
      'publicId',
      'urgent',
    ])
    expect(items[0]).toEqual({
      publicId: row.publicId,
      name: row.name,
      description: row.description,
      organizationName: row.organizationName,
      urgent: true,
      available24h: false,
      contactMethods: [{ label: 'Phone', value: '1-800-000-0000' }],
    })
  })

  it('skips the earlier pages and passes the paging fields through', async () => {
    const results = await service.search({ q: 'fire', page: 3 })
    expect(findActivePublic).toHaveBeenCalledWith({
      text: 'fire',
      skip: 2 * PROGRAM_SEARCH_PAGE_SIZE,
      take: PROGRAM_SEARCH_PAGE_SIZE,
    })
    expect(results).toMatchObject({ page: 3, pageSize: PROGRAM_SEARCH_PAGE_SIZE, total: 23 })
  })

  it('asks for every program when there is no search text', async () => {
    await service.search({ q: '', page: 1 })
    expect(findActivePublic).toHaveBeenCalledWith({
      text: undefined,
      skip: 0,
      take: PROGRAM_SEARCH_PAGE_SIZE,
    })
  })
})
