import { Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client.js'
import { active, contains } from '../common/repository-filters'

export type MinistryRow = { publicId: string; name: string }

type CountArgs = { text?: string; now?: Date }
type FindArgs = CountArgs & { skip: number; take: number }

// M is Ministry and P is the Office of the Premier and Cabinet Office.
const MINISTRY_TYPE_CODES = ['M', 'P']

// A ministry matches on its name, its group (the organization type's description) and its
// keywords, never on its description.
const textMatch = (text: string) => ({
  OR: [
    { name: contains(text) },
    { organizationType: { description: contains(text) } },
    { searchTerms: { some: { term: contains(text) } } },
  ],
})

const whereActivePublic = (text: string | undefined, now: Date) => ({
  entryIsPublic: true,
  organizationTypeCode: { in: MINISTRY_TYPE_CODES },
  AND: text ? [active(now), textMatch(text)] : [active(now)],
})

/** The only code that reads ministries and offices for search. */
@Injectable()
export class MinistriesRepository {
  /** Takes the transaction client so the count and the page read one snapshot. */
  countActivePublic(db: Prisma.TransactionClient, { text, now = new Date() }: CountArgs) {
    return db.organization.count({ where: whereActivePublic(text, now) })
  }

  /** Public, active ministries and offices by name. */
  findActivePublic(
    db: Prisma.TransactionClient,
    { text, skip, take, now = new Date() }: FindArgs,
  ): Promise<MinistryRow[]> {
    return db.organization.findMany({
      where: whereActivePublic(text, now),
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip,
      take,
      select: { publicId: true, name: true },
    })
  }
}
