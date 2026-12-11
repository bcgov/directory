import { useId } from 'react'
import type { ProgramContact } from '@directory/shared'
import { priorityServiceBadge } from '@/content/programSearch'

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+$/.test(value)

/** One program's contact card: name, what it handles, and how to reach it. */
export default function ProgramCard({ program }: Readonly<{ program: ProgramContact }>) {
  const headingId = useId()
  return (
    <article
      aria-labelledby={headingId}
      className={`mb-3 rounded border border-border bg-white px-5 py-4 ${program.priorityService ? 'border-l-6 border-l-danger' : ''}`}
    >
      <h3 id={headingId} className="m-0 text-lg font-bold">
        {program.name}
        {program.priorityService && (
          <span className="ml-2 inline-block rounded bg-bg-blue-light px-1.5 py-px align-middle text-xs font-bold text-bc-blue">
            {priorityServiceBadge}
          </span>
        )}
      </h3>
      {program.organizationName && <p className="hint mt-0.5">{program.organizationName}</p>}
      <p className="mt-1 mb-2.5 text-[15px] text-text-secondary">{program.description}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-[15px]">
        {program.contactMethods.map((method) => (
          <div key={`${method.label}:${method.value}`} className="contents">
            <dt className="text-text-secondary">{method.label}</dt>
            <dd className="m-0 break-words">
              {isEmail(method.value) ? (
                <a href={`mailto:${method.value}`}>{method.value}</a>
              ) : (
                method.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </article>
  )
}
