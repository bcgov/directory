import { Injectable } from '@nestjs/common'
import {
  SEARCH_PAGE_SIZE,
  searchResultTypeSchema,
  type MinistryResult,
  type ProgramResult,
  type SearchQuery,
  type SearchResults,
} from '@directory/shared'
import type {
  LeadershipHolder,
  MinistryLeadership,
  MinistryWithLeadership,
} from '../ministries/ministries.repository'
import type { ProgramRow } from '../programs/programs.repository'
import { SearchRepository } from './search.repository'

// Named field by field (ADR 0008): a new column is never exposed by accident.
const toProgramResult = (row: ProgramRow): ProgramResult => ({
  type: 'program',
  publicId: row.publicId,
  name: row.name,
  description: row.description,
  organizationName: row.organizationName,
  urgent: row.isUrgent,
  available24h: row.isAvailable24h,
  contactMethods: row.contactMethods.map((method) => ({
    label: method.label,
    value: method.value,
  })),
})

// The first holder is the acting one when there is one (the repository orders them that way).
const toHolder = ([holder]: LeadershipHolder[]) =>
  holder ? { name: `${holder.givenName} ${holder.surname}`, acting: holder.isActing } : null

const toLeader = (leader: MinistryLeadership['leader']) => {
  const holder = leader && toHolder(leader.holders)
  return leader && holder ? { role: leader.role, ...holder } : null
}

const toMinistryResult = (row: MinistryWithLeadership): MinistryResult => ({
  type: 'ministry',
  publicId: row.publicId,
  name: row.name,
  leader: toLeader(row.leadership.leader),
  deputy: toHolder(row.leadership.deputy),
})

@Injectable()
export class SearchService {
  constructor(private readonly repository: SearchRepository) {}

  async search({ q, type, page }: SearchQuery): Promise<SearchResults> {
    const { ministries, programs, total } = await this.repository.findPage({
      text: q || undefined,
      types: type ? [type] : searchResultTypeSchema.options,
      skip: (page - 1) * SEARCH_PAGE_SIZE,
      take: SEARCH_PAGE_SIZE,
    })
    return {
      items: [...ministries.map(toMinistryResult), ...programs.map(toProgramResult)],
      page,
      pageSize: SEARCH_PAGE_SIZE,
      total,
    }
  }
}
