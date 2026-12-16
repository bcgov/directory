// The active window from ADR 0019.
export const active = (now: Date) => ({
  effectiveDate: { lte: now },
  OR: [{ endDate: null }, { endDate: { gt: now } }],
})

// The same window as `active`, for a row already read.
export const isCurrent = (row: { effectiveDate: Date; endDate: Date | null }, now: Date) =>
  row.effectiveDate <= now && (row.endDate === null || row.endDate > now)

// Prisma 7 passes `contains` values into ILIKE unescaped, so a search for "%" would match everything.
const escapeLike = (text: string) => text.replace(/[\\%_]/g, (char) => `\\${char}`)

export const contains = (text: string) => ({
  contains: escapeLike(text),
  mode: 'insensitive' as const,
})
