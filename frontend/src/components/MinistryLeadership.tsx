import { useId } from 'react'
import type { MinistryPosition } from '@directory/shared'
import {
  actingTitle,
  deputyHeading,
  leadershipHeading,
  noOfficeContact,
  roleHeadings,
} from '@/content/ministries'
import OfficeDetails from './OfficeDetails'

const ROLE_ORDER = ['premier', 'minister', 'minister-of-state', 'deputy-minister'] as const

const headingFor = (role: MinistryPosition['role'], count: number) =>
  role === 'deputy-minister' ? deputyHeading(count) : roleHeadings[role]

function PositionRow({ position }: Readonly<{ position: MinistryPosition }>) {
  const { holder, title, office } = position
  return (
    <li className="border-b border-border py-4">
      <h4 className="m-0 text-lg font-bold">{holder.name}</h4>
      <p className="mt-0.5 mb-1.5 text-text-secondary">
        {holder.acting ? actingTitle(title) : title}
      </p>
      {office ? (
        <OfficeDetails office={office} variant="row" />
      ) : (
        <p className="hint my-2">{noOfficeContact}</p>
      )}
    </li>
  )
}

function RoleSection({
  role,
  positions,
}: Readonly<{ role: MinistryPosition['role']; positions: MinistryPosition[] }>) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId}>
      <h3
        id={headingId}
        className="mt-7 mb-0 text-sm font-bold tracking-wide text-text-secondary uppercase"
      >
        {headingFor(role, positions.length)}
      </h3>
      <ul className="m-0 list-none border-t border-border p-0">
        {positions.map((position, index) => (
          // eslint-disable-next-line @eslint-react/no-array-index-key -- static list in API order, never reordered; rows have no unique key
          <PositionRow key={`${index}:${position.title}`} position={position} />
        ))}
      </ul>
    </section>
  )
}

export default function MinistryLeadership({
  positions,
}: Readonly<{ positions: MinistryPosition[] }>) {
  return (
    <div>
      <h2 className="mt-0 mb-1 text-2xl font-bold">{leadershipHeading}</h2>
      {ROLE_ORDER.map((role) => {
        const inRole = positions.filter((position) => position.role === role)
        return inRole.length > 0 && <RoleSection key={role} role={role} positions={inRole} />
      })}
    </div>
  )
}
