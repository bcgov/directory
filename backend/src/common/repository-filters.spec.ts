import { active } from './repository-filters'

const now = new Date('2026-06-01T12:00:00Z')

// Applies the filter's two clauses the way Postgres does, so the boundaries are checked and not just the shape.
const isActive = (row: { effectiveDate: Date; endDate: Date | null }) => {
  const filter = active(now)
  const started = row.effectiveDate <= filter.effectiveDate.lte
  const notEnded = filter.OR.some((clause) =>
    'endDate' in clause && clause.endDate !== null
      ? row.endDate !== null && row.endDate > clause.endDate.gt
      : row.endDate === null,
  )
  return started && notEnded
}

describe('active', () => {
  it('is started on or before now, and ended after now or not at all', () => {
    expect(active(now)).toEqual({
      effectiveDate: { lte: now },
      OR: [{ endDate: null }, { endDate: { gt: now } }],
    })
  })

  it('is active on the start instant and inactive just before it', () => {
    expect(isActive({ effectiveDate: now, endDate: null })).toBe(true)
    expect(isActive({ effectiveDate: new Date(now.getTime() + 1), endDate: null })).toBe(false)
  })

  it('is inactive on the end instant and active just before it', () => {
    const effectiveDate = new Date('2026-01-01T00:00:00Z')
    expect(isActive({ effectiveDate, endDate: now })).toBe(false)
    expect(isActive({ effectiveDate, endDate: new Date(now.getTime() + 1) })).toBe(true)
  })
})
