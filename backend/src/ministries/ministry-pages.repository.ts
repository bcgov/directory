import { Injectable } from '@nestjs/common'
import { Prisma } from '../../generated/prisma/client.js'
import { PrismaService } from '../prisma.service'
import { ProgramsRepository, type OwnedProgramRow } from '../programs/programs.repository'
import {
  GENERAL_ENQUIRIES_OFFICE,
  MEDIA_ENQUIRIES_OFFICE,
  MinistriesRepository,
  type MinistryLeadership,
  type MinistryListRow,
  type PageOffice,
  type PagePosition,
} from './ministries.repository'

type ReadArgs = { now?: Date }

type List = { ministries: MinistryListRow[]; leadership: Map<string, MinistryLeadership> }

type Page = {
  ministry: MinistryListRow
  positions: PagePosition[]
  offices: (PageOffice & { name: string | null })[]
  programs: OwnedProgramRow[]
}

/** Composes the ministry reads for the Browse and ministry page endpoints on one snapshot. */
@Injectable()
export class MinistryPagesRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ministries: MinistriesRepository,
    private readonly programs: ProgramsRepository,
  ) {}

  list({ now = new Date() }: ReadArgs = {}): Promise<List> {
    return this.prisma.$transaction(
      async (db) => {
        const ministries = await this.ministries.listActivePublic(db, { now })
        const leadership = await this.ministries.findLeadership(db, {
          organizationPublicIds: ministries.map((ministry) => ministry.publicId),
          now,
        })
        return { ministries, leadership }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    )
  }

  /** Any read that fails rejects the whole page, so a failure never shows as "nothing to show". */
  findOne({ publicId, now = new Date() }: { publicId: string } & ReadArgs): Promise<Page | null> {
    return this.prisma.$transaction(
      async (db) => {
        const ministry = await this.ministries.findActivePublicByPublicId(db, { publicId, now })
        if (!ministry) return null
        const organizationPublicId = ministry.publicId
        const positions = await this.ministries.findPagePositions(db, { organizationPublicId, now })
        const offices = await this.ministries.findNamedOffices(db, {
          organizationPublicId,
          names: [GENERAL_ENQUIRIES_OFFICE, MEDIA_ENQUIRIES_OFFICE],
          now,
        })
        const programs = await this.programs.findActivePublicByOrganization(db, {
          organizationPublicId,
          now,
        })
        return { ministry, positions, offices, programs }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    )
  }
}
