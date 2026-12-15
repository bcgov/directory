import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import type { MinistrySummary } from '@directory/shared'
import { leadershipLine } from '@/content/programSearch'

// Leadership is optional, so a card with none (a search result today) renders as a name alone.
type Props = Readonly<{
  ministry: Pick<MinistrySummary, 'publicId' | 'name'> &
    Partial<Pick<MinistrySummary, 'leader' | 'deputy'>>
}>

export default function MinistryCard({ ministry }: Props) {
  const headingId = useId()
  const { leader, deputy } = ministry
  return (
    <article aria-labelledby={headingId} className="rounded border border-border bg-white p-4">
      <h3 id={headingId} className="m-0 text-lg font-bold">
        <Link to="/browse-ministries/$publicId" params={{ publicId: ministry.publicId }}>
          {ministry.name}
        </Link>
      </h3>
      {leader && <p className="hint mt-0.5">{leadershipLine(leader.role, leader)}</p>}
      {deputy && <p className="hint mt-0.5">{leadershipLine('deputy', deputy)}</p>}
    </article>
  )
}
