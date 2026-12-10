import { useEffect, useState, type FormEvent } from 'react'
import type { ProgramTopic, SearchResults } from '@directory/shared'
import { SESSION_EXPIRED_FLAG } from '@/auth/SessionTimeout'
import ProgramCard from './ProgramCard'

export const SERVICE_BC_PHONE = '1-800-663-7867'

/**
 * Render with `key={query}` so the search box resets when the URL changes
 * underneath it (Back, the logo).
 */
type Props = Readonly<{
  topics: ProgramTopic[]
  /** The current search, if any. */
  query?: string
  results?: SearchResults
  /** The topic being drilled into, if any. */
  topicId?: string
  onSearch: (query: string) => void
  onSelectTopic: (topicId: string) => void
  /** Back to the default view: no search, no topic. */
  onReset: () => void
}>

/** "Mary, Sam and Lee" from ["Mary", "Sam", "Lee"]. */
const listOf = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

/**
 * Reads, and clears, the flag SessionTimeout leaves before an inactivity
 * logout, so the notice shows once after the Keycloak round trip.
 */
const useSessionExpiredNotice = () => {
  const [expired] = useState(() => {
    try {
      return sessionStorage.getItem(SESSION_EXPIRED_FLAG) === '1'
    } catch {
      return false
    }
  })
  useEffect(() => {
    try {
      sessionStorage.removeItem(SESSION_EXPIRED_FLAG)
    } catch {
      /* storage disabled */
    }
  }, [])
  return expired
}

/** The splash page: search, the Service BC callout, and program contacts by topic. */
export default function FindContactPage({
  topics,
  query = '',
  results,
  topicId,
  onSearch,
  onSelectTopic,
  onReset,
}: Props) {
  const [draft, setDraft] = useState(query)
  const sessionExpired = useSessionExpiredNotice()
  const topic = topicId ? topics.find((t) => t.id === topicId) : undefined

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (draft.trim()) onSearch(draft.trim())
    else onReset()
  }

  return (
    <section>
      {sessionExpired && (
        <div className="callout callout-warn">
          <h2 className="m-0 text-lg font-bold">You&rsquo;ve been logged out</h2>
          <p className="my-1">
            For your security, your session ended after 25 minutes of inactivity.
          </p>
        </div>
      )}

      <h1 className="my-2 text-[32px] leading-tight font-bold">
        Find the right government contact
      </h1>
      <p className="max-w-[760px] text-lg text-text-secondary">
        Find contact information for government programs, ministries, ministers and deputy
        ministers.
      </p>

      <form role="search" onSubmit={submit} className="mt-5 mb-2 flex max-w-[760px] gap-2">
        <label htmlFor="q" className="sr-only">
          Search the directory
        </label>
        <input
          id="q"
          type="search"
          autoComplete="off"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Try “tenancy”, “student loans” or a ministry name"
          className="flex-1 rounded border border-input-border px-3 py-2.5"
        />
        <button className="btn btn-primary" type="submit">
          Search
        </button>
      </form>
      <p className="hint">Search by program, ministry, job title or name.</p>

      <div aria-live="polite">
        {results && <SearchResultsView results={results} />}
        {!results && topic && <TopicView topic={topic} onBack={onReset} />}
      </div>

      {!results && !topic && (
        <>
          <div className="callout">
            <h2 className="m-0 text-lg font-bold">Not sure who to contact?</h2>
            <p className="my-1">
              Service BC can connect you with the right program. Call{' '}
              <strong>{SERVICE_BC_PHONE}</strong> toll free, 250-387-6121 in Victoria or
              604-660-2421 in Vancouver.
            </p>
          </div>
          <h2 className="mt-8 mb-3 text-2xl font-bold">Program contacts</h2>
          <p className="hint -mt-1 mb-4">
            Phone numbers and emails for government programs that serve the public, grouped by
            topic. For general information about a topic, visit gov.bc.ca.
          </p>
          <ul className="grid list-none grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4 p-0">
            {topics.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => onSelectTopic(t.id)}
                  className="flex h-full w-full cursor-pointer flex-col items-start justify-start rounded border border-border bg-white p-4 text-left hover:border-bc-blue-light hover:shadow-[0_2px_6px_rgba(0,0,0,0.08)]"
                >
                  <span className="mb-1 block text-lg font-bold text-link underline">
                    {t.title}
                  </span>
                  <span className="block text-[15px] text-text-secondary">
                    Contacts for {listOf(t.programs.map((p) => p.name))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function SearchResultsView({ results }: Readonly<{ results: SearchResults }>) {
  const count = results.programs.length
  return (
    <>
      <p className="mt-4">
        <strong>
          {count} result{count === 1 ? '' : 's'}
        </strong>{' '}
        for &ldquo;{results.query}&rdquo;
      </p>
      {count > 0 ? (
        <>
          <h2 className="mt-8 mb-3 text-2xl font-bold">Program contacts</h2>
          {results.programs.map((program) => (
            <ProgramCard key={program.name} program={program} />
          ))}
        </>
      ) : (
        <div className="callout">
          <h3 className="m-0 text-lg font-bold">No matches</h3>
          <p className="my-1">Try a broader word, or call Service BC at {SERVICE_BC_PHONE}.</p>
        </div>
      )}
      <div className="callout callout-warn">
        <p className="m-0">
          Looking for a specific employee? The public directory lists ministers and deputy
          ministers. Employee contact details are shown only to people who sign in.
        </p>
      </div>
    </>
  )
}

function TopicView({ topic, onBack }: Readonly<{ topic: ProgramTopic; onBack: () => void }>) {
  return (
    <>
      <p className="mt-4 mb-2 text-sm">
        <button
          type="button"
          onClick={onBack}
          className="cursor-pointer text-link underline hover:no-underline"
        >
          All program contacts
        </button>{' '}
        › {topic.title}
      </p>
      <h2 className="mt-0 mb-3 text-2xl font-bold">{topic.title}: program contacts</h2>
      <p className="hint -mt-1 mb-4">
        Contact these programs directly. For general information about this topic, visit gov.bc.ca.
      </p>
      {topic.programs.map((program) => (
        <ProgramCard key={program.name} program={program} />
      ))}
    </>
  )
}
