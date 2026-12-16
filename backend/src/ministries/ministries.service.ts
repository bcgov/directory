import { Injectable, NotFoundException } from '@nestjs/common'
import type { MinistryGroup, MinistryList, MinistryPage, MinistrySummary } from '@directory/shared'
import { toCardLeadership } from './leadership.mapper'
import type { MinistryLeadership, MinistryListRow } from './ministries.repository'
import { toMediaContact, toOfficeContact, toPositions, toPrograms } from './ministry-page.mapper'
import { MinistryPagesRepository } from './ministry-pages.repository'
import { GENERAL_ENQUIRIES_OFFICE, MEDIA_ENQUIRIES_OFFICE } from './ministries.repository'

const GROUP_KEYS = [
  { code: 'P', key: 'premier-office' },
  { code: 'M', key: 'ministry' },
] as const

// Named field by field (ADR 0008): a new column is never exposed by accident.
const toGroup = (row: MinistryListRow, key: MinistryGroup['key']): MinistryGroup => ({
  key,
  name: row.organizationType.description,
})

const toSummary = (row: MinistryListRow, leadership: MinistryLeadership): MinistrySummary => ({
  publicId: row.publicId,
  name: row.name,
  ...toCardLeadership(leadership),
})

// Every listed ministry has an entry; a missing one is a bug, so it fails the request rather than
// showing a card with no leadership.
const leadershipOf = (leadership: Map<string, MinistryLeadership>, row: MinistryListRow) => {
  const entry = leadership.get(row.publicId)
  if (!entry) throw new Error('Leadership was not read for every listed ministry')
  return entry
}

@Injectable()
export class MinistriesService {
  constructor(private readonly repository: MinistryPagesRepository) {}

  async list(): Promise<MinistryList> {
    const { ministries, leadership } = await this.repository.list()
    const groups = GROUP_KEYS.map(({ code, key }) => {
      const rows = ministries.filter((row) => row.organizationType.code === code)
      return rows[0]
        ? {
            group: toGroup(rows[0], key),
            ministries: rows.map((row) => toSummary(row, leadershipOf(leadership, row))),
          }
        : undefined
    })
    return { groups: groups.filter((group) => group !== undefined) }
  }

  async findOne(publicId: string): Promise<MinistryPage> {
    const page = await this.repository.findOne({ publicId })
    const key = GROUP_KEYS.find(({ code }) => code === page?.ministry.organizationType.code)?.key
    // One not-found for every record that is not shown, so a caller cannot tell why.
    if (!page || !key) throw new NotFoundException()
    const { ministry, positions, offices, programs } = page
    const namedOffice = (name: string) => offices.find((o) => o.name === name) ?? null
    return {
      publicId: ministry.publicId,
      name: ministry.name,
      group: toGroup(ministry, key),
      positions: toPositions(positions),
      generalEnquiries: toOfficeContact(namedOffice(GENERAL_ENQUIRIES_OFFICE)),
      mediaEnquiries: toMediaContact(namedOffice(MEDIA_ENQUIRIES_OFFICE)),
      programs: toPrograms(programs),
    }
  }
}
