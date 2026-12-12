import { Injectable } from '@nestjs/common'
import { Prisma } from '../../generated/prisma/client.js'
import { PrismaService } from '../prisma.service'

export type ProgramRow = {
  publicId: string
  name: string
  description: string
  isUrgent: boolean
  isAvailable24h: boolean
  organizationName: string | null
  contactMethods: { label: string; value: string }[]
}

type FindArgs = { text?: string; skip: number; take: number; now?: Date }

// The active window from ADR 0019.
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
   * Active, public programs by name. An organization that is not public and
   * active gives `organizationName` null but does not hide the program.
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
    // Prisma runs a program's relations as separate queries; repeatable read keeps them,
    // and the count, on one snapshot so a concurrent edit cannot leak a half-updated record.
    const [programs, total] = await this.prisma.$transaction(
      [
        this.prisma.program.findMany({
          where,
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          skip,
          take,
          select: {
            publicId: true,
            name: true,
            description: true,
            isUrgent: true,
            isAvailable24h: true,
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
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    )

    const rows = programs.map(({ organization, ...program }): ProgramRow => ({
      ...program,
      organizationName:
        organization.entryIsPublic && isActive(organization, now) ? organization.name : null,
    }))
    return { rows, total }
  }
}
