import { Injectable } from '@nestjs/common'
import {
  SEARCH_PAGE_SIZE,
  type ProgramResult,
  type SearchQuery,
  type SearchResults,
} from '@directory/shared'
import { ProgramsRepository, type ProgramRow } from '../programs/programs.repository'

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

@Injectable()
export class SearchService {
  constructor(private readonly programs: ProgramsRepository) {}

  async search({ q, page }: SearchQuery): Promise<SearchResults> {
    // Programs are the only result type, so an absent `type` and `type=program` run the same query.
    const { rows, total } = await this.programs.findActivePublic({
      text: q || undefined,
      skip: (page - 1) * SEARCH_PAGE_SIZE,
      take: SEARCH_PAGE_SIZE,
    })
    return {
      items: rows.map(toProgramResult),
      page,
      pageSize: SEARCH_PAGE_SIZE,
      total,
    }
  }
}
