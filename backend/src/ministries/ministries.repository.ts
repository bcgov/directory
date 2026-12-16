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

export type MinistryWithLeadership = MinistryRow & { leadership: MinistryLeadership }

type LeadershipArgs = { organizationPublicIds: readonly string[]; now: Date }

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

const LEADERSHIP_TYPE_CODES = ['premier', 'minister', 'deputy_minister']

const PAGE_TYPE_CODES = ['premier', 'minister', 'minister_of_state', 'deputy_minister']

/** The organization's offices that the ministry page finds by name, not by position. */
export const GENERAL_ENQUIRIES_OFFICE = 'General enquiries'
export const MEDIA_ENQUIRIES_OFFICE = 'Media enquiries'

/** Current appointments of a position, acting first, with the person's name only. */
const currentHolders = (now: Date) =>
  ({
    where: { AND: [active(now), { person: active(now) }] },
    orderBy: [{ isActing: 'desc' }, { id: 'asc' }],
    select: {
      isActing: true,
      person: { select: { givenName: true, surname: true } },
    },
  }) satisfies Prisma.Position$appointmentsArgs

const OFFICE_CONTACT = {
  mailAddress1: true,
  mailAddress2: true,
  mailCity: true,
  mailProvince: true,
  mailPostalCode: true,
  contactMethods: {
    select: { label: true, value: true },
    orderBy: { displayOrder: 'asc' },
  },
} as const

export type PageOffice = {
  mailAddress1: string | null
  mailAddress2: string | null
  mailCity: string | null
  mailProvince: string | null
  mailPostalCode: string | null
  contactMethods: { label: string; value: string }[]
}

/** The holder who is shown: the acting one while there is one, else the substantive one. */
export type PagePosition = {
  positionTypeCode: string
  title: string
  holder: LeadershipHolder | null
  office: PageOffice | null
}

type PagePositionsArgs = { organizationPublicId: string; now: Date }
type NamedOfficesArgs = PagePositionsArgs & { names: readonly string[] }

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
   * Current leader and first deputy of each public, active organization, in one read. An id with
   * nothing to show still has an entry. The first active position of a type decides, so a vacant
   * first position never falls through to the next one.
   */
  async findLeadership(
    db: Prisma.TransactionClient,
    { organizationPublicIds, now }: LeadershipArgs,
  ): Promise<Map<string, MinistryLeadership>> {
    const leadership = new Map<string, MinistryLeadership>(
      organizationPublicIds.map((id) => [id, { leader: null, deputy: [] }]),
    )
    if (organizationPublicIds.length === 0) return leadership

    // `active()` carries an OR, so each use sits inside AND.
    const positions = await db.position.findMany({
      where: {
        positionTypeCode: { in: LEADERSHIP_TYPE_CODES },
        organization: {
          publicId: { in: [...organizationPublicIds] },
          entryIsPublic: true,
          AND: [active(now)],
        },
        AND: [active(now)],
      },
      orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }],
      select: {
        positionTypeCode: true,
        organization: { select: { publicId: true } },
        appointments: currentHolders(now),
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

  /**
   * The premier, minister, minister of state and deputy minister positions of one public, active
   * organization, in display order, each with its one shown holder and its current office. A
   * position with no current holder comes back with `holder: null`.
   */
  async findPagePositions(
    db: Prisma.TransactionClient,
    { organizationPublicId, now }: PagePositionsArgs,
  ): Promise<PagePosition[]> {
    const positions = await db.position.findMany({
      where: {
        positionTypeCode: { in: PAGE_TYPE_CODES },
        organization: { ...whereActivePublic(undefined, now), publicId: organizationPublicId },
        AND: [active(now)],
      },
      orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }],
      select: {
        positionTypeCode: true,
        title: true,
        appointments: { ...currentHolders(now), take: 1 },
        offices: {
          where: { AND: [active(now)] },
          orderBy: [{ effectiveDate: 'desc' }, { id: 'asc' }],
          take: 1,
          select: OFFICE_CONTACT,
        },
      },
    })

    return positions.map(({ positionTypeCode, title, appointments, offices }) => {
      const [appointment] = appointments
      return {
        positionTypeCode,
        title,
        holder: appointment
          ? {
              givenName: appointment.person.givenName,
              surname: appointment.person.surname,
              isActing: appointment.isActing,
            }
          : null,
        office: offices[0] ?? null,
      }
    })
  }

  /** The current offices of one public, active organization that are found by name. */
  findNamedOffices(
    db: Prisma.TransactionClient,
    { organizationPublicId, names, now }: NamedOfficesArgs,
  ): Promise<(PageOffice & { name: string | null })[]> {
    return db.office.findMany({
      where: {
        name: { in: [...names] },
        organization: { ...whereActivePublic(undefined, now), publicId: organizationPublicId },
        AND: [active(now)],
      },
      orderBy: [{ name: 'asc' }, { effectiveDate: 'desc' }, { id: 'asc' }],
      select: { name: true, ...OFFICE_CONTACT },
    })
  }
}
