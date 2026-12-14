import { Injectable } from '@nestjs/common'
import type { SearchResultType } from '@directory/shared'
import { Prisma } from '../../generated/prisma/client.js'
import { MinistriesRepository, type MinistryRow } from '../ministries/ministries.repository'
import { PrismaService } from '../prisma.service'
import { ProgramsRepository, type ProgramRow } from '../programs/programs.repository'

type FindPageArgs = {
  text?: string
  types: readonly SearchResultType[]
  skip: number
  take: number
  now?: Date
}

type Page = { ministries: MinistryRow[]; programs: ProgramRow[]; total: number }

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
        // A type that was not asked for is neither counted nor read.
        const ministryTotal = types.includes('ministry')
          ? await this.ministries.countActivePublic(db, { text, now })
          : 0
        const programTotal = types.includes('program')
          ? await this.programs.countActivePublic(db, { text, now })
          : 0

        const ministryTake = Math.min(take, Math.max(0, ministryTotal - skip))
        const programTake = take - ministryTake
        const programSkip = Math.max(0, skip - ministryTotal)

        const ministries =
          ministryTake > 0
            ? await this.ministries.findActivePublic(db, { text, skip, take: ministryTake, now })
            : []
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
}
