import { Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client.js'
import { active, contains } from '../common/repository-filters'

export type ProgramRow = {
  publicId: string
  name: string
  description: string
  isUrgent: boolean
  isAvailable24h: boolean
  organizationName: string | null
  contactMethods: { label: string; value: string }[]
}

type CountArgs = { text?: string; now?: Date }
type FindArgs = CountArgs & { skip: number; take: number }

const isActive = (row: { effectiveDate: Date; endDate: Date | null }, now: Date) =>
  row.effectiveDate <= now && (row.endDate === null || row.endDate > now)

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

const whereActivePublic = (text: string | undefined, now: Date) => ({
  entryIsPublic: true,
  // The two OR groups must sit in AND: separate OR keys in one object keep only the last.
  AND: text ? [active(now), textMatch(text, now)] : [active(now)],
})

/** The only code that reads program tables. */
@Injectable()
export class ProgramsRepository {
  /** Takes the transaction client so the count and the page read one snapshot. */
  countActivePublic(db: Prisma.TransactionClient, { text, now = new Date() }: CountArgs) {
    return db.program.count({ where: whereActivePublic(text, now) })
  }

  /**
   * Active, public programs by name. An organization that is not public and
   * active gives `organizationName` null but does not hide the program.
   */
  async findActivePublic(
    db: Prisma.TransactionClient,
    { text, skip, take, now = new Date() }: FindArgs,
  ): Promise<ProgramRow[]> {
    const programs = await db.program.findMany({
      where: whereActivePublic(text, now),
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
    })

    return programs.map(({ organization, ...program }): ProgramRow => ({
      ...program,
      organizationName:
        organization.entryIsPublic && isActive(organization, now) ? organization.name : null,
    }))
  }
}
