import { Injectable } from '@nestjs/common'
import {
  PROGRAM_SEARCH_PAGE_SIZE,
  type ProgramContact,
  type ProgramSearchQuery,
  type ProgramSearchResults,
} from '@directory/shared'
import { ProgramsRepository, type ProgramRow } from './programs.repository'

// Named field by field (ADR 0008): a new column is never exposed by accident.
const toProgramContact = (row: ProgramRow): ProgramContact => ({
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
export class ProgramsService {
  constructor(private readonly repository: ProgramsRepository) {}

  async search({ q, page }: ProgramSearchQuery): Promise<ProgramSearchResults> {
    const { rows, total } = await this.repository.findActivePublic({
      text: q || undefined,
      skip: (page - 1) * PROGRAM_SEARCH_PAGE_SIZE,
      take: PROGRAM_SEARCH_PAGE_SIZE,
    })
    return {
      items: rows.map(toProgramContact),
      page,
      pageSize: PROGRAM_SEARCH_PAGE_SIZE,
      total,
    }
  }
}
