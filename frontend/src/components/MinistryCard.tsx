import { useId } from 'react'
import type { MinistryResult } from '@directory/shared'

/** A ministry or office. It has no link until there is a ministry page to go to. */
export default function MinistryCard({ ministry }: Readonly<{ ministry: MinistryResult }>) {
  const headingId = useId()
  return (
    <article aria-labelledby={headingId} className="rounded border border-border bg-white p-4">
      <h3 id={headingId} className="m-0 text-lg font-bold">
        {ministry.name}
      </h3>
    </article>
  )
}
