import type { LeadershipHolder, MinistryLeadership } from './ministries.repository'

export const toName = ({ givenName, surname }: LeadershipHolder) => `${givenName} ${surname}`

// The repository gives no holder or one, so the first is the one shown.
const toHolder = ([holder]: LeadershipHolder[]) =>
  holder ? { name: toName(holder), acting: holder.isActing } : null

const toLeader = (leader: MinistryLeadership['leader']) => {
  const holder = leader && toHolder(leader.holders)
  return leader && holder ? { role: leader.role, ...holder } : null
}

/** The leader and deputy of a ministry card, by name only; the same for search and Browse. */
export const toCardLeadership = ({ leader, deputy }: MinistryLeadership) => ({
  leader: toLeader(leader),
  deputy: toHolder(deputy),
})
