import { Injectable } from '@nestjs/common'
import { Prisma } from '../../generated/prisma/client.js'
import { PrismaService } from '../prisma.service'
import {
  MinistriesRepository,
  type MinistryLeadership,
  type MinistryListRow,
} from './ministries.repository'

type ReadArgs = { now?: Date }

type List = { ministries: MinistryListRow[]; leadership: Map<string, MinistryLeadership> }

/** Composes the ministry reads for the Browse and ministry page endpoints on one snapshot. */
@Injectable()
export class MinistryPagesRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ministries: MinistriesRepository,
  ) {}

  list({ now = new Date() }: ReadArgs = {}): Promise<List> {
    return this.prisma.$transaction(
      async (db) => {
        const ministries = await this.ministries.listActivePublic(db, { now })
        const leadership = await this.ministries.findCardLeadership(db, {
          organizationPublicIds: ministries.map((ministry) => ministry.publicId),
          now,
        })
        return { ministries, leadership }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    )
  }

  findOne({
    publicId,
    now = new Date(),
  }: { publicId: string } & ReadArgs): Promise<MinistryListRow | null> {
    return this.prisma.$transaction(
      (db) => this.ministries.findActivePublicByPublicId(db, { publicId, now }),
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    )
  }
}
