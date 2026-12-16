import { Link } from '@tanstack/react-router'
import type { MinistryPage as MinistryPageData } from '@directory/shared'
import { breadcrumbLabel, browseMinistriesTitle, groupHeadings } from '@/content/ministries'
import MinistryLeadership from './MinistryLeadership'
import MinistrySidePanel from './MinistrySidePanel'

export default function MinistryPage({ ministry }: Readonly<{ ministry: MinistryPageData }>) {
  const hasLeadership = ministry.positions.length > 0
  return (
    <section>
      <nav aria-label={breadcrumbLabel} className="text-sm">
        <Link to="/browse-ministries">{browseMinistriesTitle}</Link> &rsaquo;{' '}
        {groupHeadings[ministry.group.key]}
      </nav>
      <h1 className="my-2 text-[32px] leading-tight font-bold">{ministry.name}</h1>
      <div
        className={`mt-6 grid grid-cols-1 gap-6 ${hasLeadership ? 'min-[800px]:grid-cols-[2fr_1fr]' : 'max-w-[400px]'}`}
      >
        {hasLeadership && <MinistryLeadership positions={ministry.positions} />}
        <aside>
          <MinistrySidePanel page={ministry} />
        </aside>
      </div>
    </section>
  )
}
