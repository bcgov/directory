import { active, isCurrent } from './repository-filters'

const now = new Date('2026-06-01T12:00:00Z')

describe('active', () => {
  it('is started on or before now, and ended after now or not at all', () => {
    expect(active(now)).toEqual({
      effectiveDate: { lte: now },
      OR: [{ endDate: null }, { endDate: { gt: now } }],
    })
  })
})

describe('isCurrent', () => {
  const at = (offsetMs: number) => new Date(now.getTime() + offsetMs)

  it('is current from the instant it starts', () => {
    expect(isCurrent({ effectiveDate: now, endDate: null }, now)).toBe(true)
    expect(isCurrent({ effectiveDate: at(-1), endDate: null }, now)).toBe(true)
  })

  it('is not current before it starts', () => {
    expect(isCurrent({ effectiveDate: at(1), endDate: null }, now)).toBe(false)
  })

  it('is not current from the instant it ends', () => {
    expect(isCurrent({ effectiveDate: at(-1000), endDate: now }, now)).toBe(false)
    expect(isCurrent({ effectiveDate: at(-1000), endDate: at(-1) }, now)).toBe(false)
  })

  it('is current until just before it ends, or with no end', () => {
    expect(isCurrent({ effectiveDate: at(-1000), endDate: at(1) }, now)).toBe(true)
    expect(isCurrent({ effectiveDate: at(-1000), endDate: null }, now)).toBe(true)
  })
})
