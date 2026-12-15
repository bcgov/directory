import { Injectable } from '@nestjs/common'
import type { SearchResultType } from '@directory/shared'
import { Prisma } from '../../generated/prisma/client.js'
import {
  MinistriesRepository,
  type MinistryWithLeadership,
} from '../ministries/ministries.repository'
import { PrismaService } from '../prisma.service'
import { ProgramsRepository, type ProgramRow } from '../programs/programs.repository'

type FindPageArgs = {
  text?: string
  types: readonly SearchResultType[]
  skip: number
  take: number
  now?: Date
}

type Page = { ministries: MinistryWithLeadership[]; programs: ProgramRow[]; total: number }

/**
 * One list across result types: ministries first, then programs. The programs' offset depends on
 * how many ministries match, so both are counted and read on one snapshot.
 */
@Injectable()
export class SearchRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ministries: MinistriesRepository,
    private readonly programs: ProgramsRepository,
  ) {}

  findPage({ text, types, skip, take, now = new Date() }: FindPageArgs): Promise<Page> {
    return this.prisma.$transaction(
      async (db) => {
        const ministryTotal = types.includes('ministry')
          ? await this.ministries.countActivePublic(db, { text, now })
          : 0
        const programTotal = types.includes('program')
          ? await this.programs.countActivePublic(db, { text, now })
          : 0

        const ministryTake = Math.min(take, Math.max(0, ministryTotal - skip))
        const programTake = take - ministryTake
        const programSkip = Math.max(0, skip - ministryTotal)

        const ministries = await this.readMinistries(db, { text, skip, take: ministryTake, now })
        const programs =
          programTake > 0 && programSkip < programTotal
            ? await this.programs.findActivePublic(db, {
                text,
                skip: programSkip,
                take: programTake,
                now,
              })
            : []
        return { ministries, programs, total: ministryTotal + programTotal }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    )
  }

  // Leadership is read once for the page, in the page's transaction, so each card matches its snapshot.
  private async readMinistries(
    db: Prisma.TransactionClient,
    args: { text?: string; skip: number; take: number; now: Date },
  ): Promise<MinistryWithLeadership[]> {
    if (args.take <= 0) return []
    const rows = await this.ministries.findActivePublic(db, args)
    if (rows.length === 0) return []
    const leadership = await this.ministries.findLeadership(db, {
      organizationPublicIds: rows.map((row) => row.publicId),
      now: args.now,
    })
    return rows.map((row) => {
      const entry = leadership.get(row.publicId)
      if (!entry) throw new Error('Leadership read returned no entry for a ministry on the page')
      return { ...row, leadership: entry }
    })
  }
}
