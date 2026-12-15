import type { LeadershipHolder, MinistryLeadership } from './ministries.repository'

// The first holder is the acting one when there is one (the repository orders them that way).
const toHolder = ([holder]: LeadershipHolder[]) =>
  holder ? { name: `${holder.givenName} ${holder.surname}`, acting: holder.isActing } : null

const toLeader = (leader: MinistryLeadership['leader']) => {
  const holder = leader && toHolder(leader.holders)
  return leader && holder ? { role: leader.role, ...holder } : null
}

/** The leader and deputy of a ministry card, by name only; the same for search and Browse. */
export const toCardLeadership = ({ leader, deputy }: MinistryLeadership) => ({
  leader: toLeader(leader),
  deputy: toHolder(deputy),
})
