import type { MinistrySummary } from '@directory/shared'
import { leadershipLine } from '@/content/programSearch'

type Props = Readonly<Partial<Pick<MinistrySummary, 'leader' | 'deputy'>>>

/** The leader and deputy lines of a ministry card; a line shows only when there is someone to name. */
export default function MinistryLeadershipLines({ leader, deputy }: Props) {
  return (
    <>
      {leader && <p className="hint mt-0.5">{leadershipLine(leader.role, leader)}</p>}
      {deputy && <p className="hint mt-0.5">{leadershipLine('deputy', deputy)}</p>}
    </>
  )
}
