import { useId } from 'react'
import type { MinistryResult } from '@directory/shared'
import { leadershipLine } from '@/content/programSearch'

/** Has no link until there is a ministry page to go to. */
export default function MinistryCard({ ministry }: Readonly<{ ministry: MinistryResult }>) {
  const headingId = useId()
  const { leader, deputy } = ministry
  return (
    <article aria-labelledby={headingId} className="rounded border border-border bg-white p-4">
      <h3 id={headingId} className="m-0 text-lg font-bold">
        {ministry.name}
      </h3>
      {leader && <p className="hint mt-0.5">{leadershipLine(leader.role, leader)}</p>}
      {deputy && <p className="hint mt-0.5">{leadershipLine('deputy', deputy)}</p>}
    </article>
  )
}
