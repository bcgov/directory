import { Link } from '@tanstack/react-router'
import type { MinistryPage as MinistryPageData } from '@directory/shared'
import { breadcrumbLabel, browseMinistriesTitle, groupHeadings } from '@/content/ministries'
import { ComingSoonCallout } from './ComingSoon'

/** One ministry. Leadership and offices come next, so the Coming soon callout stands in. */
export default function MinistryPage({ ministry }: Readonly<{ ministry: MinistryPageData }>) {
  return (
    <section>
      <nav aria-label={breadcrumbLabel} className="text-sm">
        <Link to="/browse-ministries">{browseMinistriesTitle}</Link> &rsaquo;{' '}
        {groupHeadings[ministry.group.key]}
      </nav>
      <h1 className="my-2 text-[32px] leading-tight font-bold">{ministry.name}</h1>
      <ComingSoonCallout />
    </section>
  )
}
