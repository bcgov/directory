import type { MinistryList } from '@directory/shared'
import { browseMinistriesLede, browseMinistriesTitle, groupHeadings } from '@/content/ministries'
import MinistryCard from './MinistryCard'

/** Every public, active ministry, by group. */
export default function BrowseMinistriesPage({ list }: Readonly<{ list: MinistryList }>) {
  return (
    <section>
      <h1 className="my-2 text-[32px] leading-tight font-bold">{browseMinistriesTitle}</h1>
      <p className="max-w-[760px] text-lg text-text-secondary">{browseMinistriesLede}</p>
      {list.groups.map(({ group, ministries }) => (
        <section key={group.key} aria-labelledby={`group-${group.key}`}>
          <h2 id={`group-${group.key}`} className="mt-8 mb-3 text-2xl font-bold">
            {groupHeadings[group.key]}
          </h2>
          <div className="mb-3 grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4">
            {ministries.map((ministry) => (
              <MinistryCard key={ministry.publicId} ministry={ministry} />
            ))}
          </div>
        </section>
      ))}
    </section>
  )
}
