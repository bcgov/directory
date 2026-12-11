import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma.service'

export type ProgramRow = {
  publicId: string
  name: string
  description: string
  isPriorityService: boolean
  organizationName: string | null
  contactMethods: { label: string; value: string }[]
}

type FindArgs = { text?: string; skip: number; take: number; now?: Date }

// ADR 0019: effective_date <= now and (end_date is null or end_date > now).
const active = (now: Date) => ({
  effectiveDate: { lte: now },
  OR: [{ endDate: null }, { endDate: { gt: now } }],
})

const isActive = (row: { effectiveDate: Date; endDate: Date | null }, now: Date) =>
  row.effectiveDate <= now && (row.endDate === null || row.endDate > now)

// Prisma 7 passes `contains` values into ILIKE unescaped, so a search for "%" would match everything.
const escapeLike = (text: string) => text.replace(/[\\%_]/g, (char) => `\\${char}`)

const contains = (text: string) => ({ contains: escapeLike(text), mode: 'insensitive' as const })

// A topic only counts while it is active, so an ended topic never surfaces its programs.
const textMatch = (text: string, now: Date) => ({
  OR: [
    { name: contains(text) },
    { description: contains(text) },
    { searchTerms: { some: { term: contains(text) } } },
    {
      topics: {
        some: {
          topic: {
            AND: [
              active(now),
              {
                OR: [{ name: contains(text) }, { searchTerms: { some: { term: contains(text) } } }],
              },
            ],
          },
        },
      },
    },
  ],
})

/** The only code that reads program tables. */
@Injectable()
export class ProgramsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Active, public programs sorted by name. With `text`, only those whose name,
   * description, search term, or active topic name or search term contains it,
   * ignoring case. An organization that is not public and active is left out of
   * the row (name null) but does not hide the program.
   */
  async findActivePublic({
    text,
    skip,
    take,
    now = new Date(),
  }: FindArgs): Promise<{ rows: ProgramRow[]; total: number }> {
    // The two OR groups must sit in AND: separate OR keys in one object keep only the last.
    const where = {
      entryIsPublic: true,
      AND: text ? [active(now), textMatch(text, now)] : [active(now)],
    }
    const [programs, total] = await this.prisma.$transaction([
      this.prisma.program.findMany({
        where,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip,
        take,
        select: {
          publicId: true,
          name: true,
          description: true,
          isPriorityService: true,
          organization: {
            select: { name: true, entryIsPublic: true, effectiveDate: true, endDate: true },
          },
          contactMethods: {
            select: { label: true, value: true },
            orderBy: { displayOrder: 'asc' },
          },
        },
      }),
      this.prisma.program.count({ where }),
    ])

    const rows = programs.map(({ organization, ...program }): ProgramRow => ({
      ...program,
      organizationName:
        organization.entryIsPublic && isActive(organization, now) ? organization.name : null,
    }))
    return { rows, total }
  }
}
