import { Injectable, NotFoundException } from '@nestjs/common'
import type { MinistryGroup, MinistryList, MinistryPage, MinistrySummary } from '@directory/shared'
import type { LeadershipHolder, MinistryLeadership, MinistryListRow } from './ministries.repository'
import { MinistryPagesRepository } from './ministry-pages.repository'

// Office of the Premier first. The key is the API's own, so organization_type.code stays on the
// server (ADR 0018).
const GROUP_KEYS = [
  { code: 'P', key: 'premier-office' },
  { code: 'M', key: 'ministry' },
] as const

const fullName = ({ givenName, surname }: LeadershipHolder) => `${givenName} ${surname}`

// Named field by field (ADR 0008): a new column is never exposed by accident.
const toGroup = (row: MinistryListRow, key: MinistryGroup['key']): MinistryGroup => ({
  key,
  name: row.organizationType.description,
})

const toSummary = (row: MinistryListRow, leadership?: MinistryLeadership): MinistrySummary => {
  const leader = leadership?.leader
  const leaderHolder = leader?.holders[0]
  const deputy = leadership?.deputy[0]
  return {
    publicId: row.publicId,
    name: row.name,
    leader:
      leader && leaderHolder
        ? { role: leader.role, name: fullName(leaderHolder), acting: leaderHolder.isActing }
        : null,
    deputy: deputy ? { name: fullName(deputy), acting: deputy.isActing } : null,
  }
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
            ministries: rows.map((row) => toSummary(row, leadership.get(row.publicId))),
          }
        : undefined
    })
    return { groups: groups.filter((group) => group !== undefined) }
  }

  async findOne(publicId: string): Promise<MinistryPage> {
    const row = await this.repository.findOne({ publicId })
    const key = GROUP_KEYS.find(({ code }) => code === row?.organizationType.code)?.key
    // One not-found for every record that is not shown, so a caller cannot tell why.
    if (!row || !key) throw new NotFoundException()
    return { publicId: row.publicId, name: row.name, group: toGroup(row, key) }
  }
}
