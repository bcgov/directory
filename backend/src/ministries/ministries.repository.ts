import { Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client.js'
import { active, contains } from '../common/repository-filters'

export type MinistryRow = { publicId: string; name: string }

export type MinistryListRow = MinistryRow & {
  organizationType: { code: string; description: string }
}

export type LeadershipHolder = { givenName: string; surname: string; isActing: boolean }

export type LeaderRole = 'premier' | 'minister'

export type MinistryLeadership = {
  /** The first premier position if the organization has an active one, otherwise its first minister position; null with neither. */
  leader: { role: LeaderRole; holders: LeadershipHolder[] } | null
  /** Current holders of its first deputy minister position. */
  deputy: LeadershipHolder[]
}

type CardLeadershipArgs = { organizationPublicIds: readonly string[]; now: Date }

type CountArgs = { text?: string; now: Date }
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

const LISTED_ORGANIZATION = {
  publicId: true,
  name: true,
  organizationType: { select: { code: true, description: true } },
} as const

const CARD_POSITION_TYPE_CODES = ['premier', 'minister', 'deputy_minister']

// `active()` carries an OR, so each use sits inside AND.
const publicActiveOrganization = (organizationPublicIds: readonly string[], now: Date) => ({
  publicId: { in: [...organizationPublicIds] },
  entryIsPublic: true,
  AND: [active(now)],
})

// A holder needs an active appointment of an active person; the acting holder comes first.
const currentHolders = (now: Date) => ({
  where: { AND: [active(now), { person: active(now) }] },
  orderBy: [{ isActing: 'desc' as const }, { id: 'asc' as const }],
})

@Injectable()
export class MinistriesRepository {
  countActivePublic(db: Prisma.TransactionClient, { text, now }: CountArgs) {
    return db.organization.count({ where: whereActivePublic(text, now) })
  }

  findActivePublic(
    db: Prisma.TransactionClient,
    { text, skip, take, now }: FindArgs,
  ): Promise<MinistryRow[]> {
    return db.organization.findMany({
      where: whereActivePublic(text, now),
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip,
      take,
      select: { publicId: true, name: true },
    })
  }

  listActivePublic(
    db: Prisma.TransactionClient,
    { now }: { now: Date },
  ): Promise<MinistryListRow[]> {
    return db.organization.findMany({
      where: whereActivePublic(undefined, now),
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: LISTED_ORGANIZATION,
    })
  }

  findActivePublicByPublicId(
    db: Prisma.TransactionClient,
    { publicId, now }: { publicId: string; now: Date },
  ): Promise<MinistryListRow | null> {
    return db.organization.findFirst({
      where: { ...whereActivePublic(undefined, now), publicId },
      select: LISTED_ORGANIZATION,
    })
  }

  /**
   * The leader and first deputy of each public, active organization, for a Browse card, in one
   * read. An id with nothing to show still has an entry. The first active position of a type
   * decides, so a vacant first position never falls through to the next one.
   */
  async findCardLeadership(
    db: Prisma.TransactionClient,
    { organizationPublicIds, now }: CardLeadershipArgs,
  ): Promise<Map<string, MinistryLeadership>> {
    const leadership = new Map<string, MinistryLeadership>(
      organizationPublicIds.map((id) => [id, { leader: null, deputy: [] }]),
    )
    if (organizationPublicIds.length === 0) return leadership

    const positions = await db.position.findMany({
      where: {
        positionTypeCode: { in: CARD_POSITION_TYPE_CODES },
        organization: publicActiveOrganization(organizationPublicIds, now),
        AND: [active(now)],
      },
      orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }],
      select: {
        positionTypeCode: true,
        organization: { select: { publicId: true } },
        appointments: {
          ...currentHolders(now),
          select: { isActing: true, person: { select: { givenName: true, surname: true } } },
        },
      },
    })

    // Rows arrive in display order, so the first row per organization and type is the first position.
    const firstPositions = new Map<string, LeadershipHolder[]>()
    for (const position of positions) {
      const key = `${position.organization.publicId}:${position.positionTypeCode}`
      if (firstPositions.has(key)) continue
      firstPositions.set(
        key,
        position.appointments.map(({ isActing, person }) => ({
          givenName: person.givenName,
          surname: person.surname,
          isActing,
        })),
      )
    }

    for (const [id, entry] of leadership) {
      entry.deputy = firstPositions.get(`${id}:deputy_minister`) ?? []
      const premier = firstPositions.get(`${id}:premier`)
      const minister = firstPositions.get(`${id}:minister`)
      if (premier) entry.leader = { role: 'premier', holders: premier }
      else if (minister) entry.leader = { role: 'minister', holders: minister }
    }
    return leadership
  }
}
