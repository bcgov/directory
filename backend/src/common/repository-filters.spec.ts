import { active } from './repository-filters'

const now = new Date('2026-06-01T12:00:00Z')

describe('active', () => {
  it('is started on or before now, and ended after now or not at all', () => {
    expect(active(now)).toEqual({
      effectiveDate: { lte: now },
      OR: [{ endDate: null }, { endDate: { gt: now } }],
    })
  })
})
