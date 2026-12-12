import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { SEARCH_MAX_PAGE, SEARCH_MAX_QUERY_LENGTH, type SearchResults } from '@directory/shared'
import { SESSION_EXPIRED_FLAG } from '@/auth/SessionTimeout'
import Pagination from './Pagination'
import ProgramCard from './ProgramCard'

export const SERVICE_BC_PHONE = '1-800-663-7867'

type Props = Readonly<{
  /** The committed search, if any. The box follows it when the URL changes (Back, the logo). */
  query?: string
  /** Present whenever `query` is. */
  results?: SearchResults
  onSearch: (query: string) => void
  /** Back to the default view: no search, first page. */
  onReset: () => void
  onPageChange: (page: number) => void
}>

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

/** The splash page: search, the Service BC callout, and a page of search results. */
export default function FindContactPage({
  query = '',
  results,
  onSearch,
  onReset,
  onPageChange,
}: Props) {
  const [draft, setDraft] = useState(query)
  // A search submitted from here whose results have not arrived, so `query` has not changed yet.
  const [pending, setPending] = useState<string>()
  const [seenQuery, setSeenQuery] = useState(query)
  const sessionExpired = useSessionExpiredNotice()

  // The box stays mounted, so it follows `query` itself, except when `query` is the search just
  // submitted: the user may have typed on since.
  if (query !== seenQuery) {
    setSeenQuery(query)
    setPending(undefined)
    if (query !== pending) setDraft(query)
  }

  // Clearing the box leaves the search, committed or pending; typing is submit-only, so nothing
  // searches as you type.
  const onDraftChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value
    setDraft(next)
    if ((query || pending) && draft && !next) {
      setPending(undefined)
      onReset()
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const text = draft.trim()
    if (text) {
      setPending(text)
      onSearch(text)
    } else {
      setPending(undefined)
      onReset()
    }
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
          maxLength={SEARCH_MAX_QUERY_LENGTH}
          value={draft}
          onChange={onDraftChange}
          placeholder="Try “tenancy”, “student loans” or a ministry name"
          className="flex-1 rounded border border-input-border px-3 py-2.5"
        />
        <button className="btn btn-primary" type="submit">
          Search
        </button>
      </form>
      <p className="hint">Search by program, ministry, job title or name.</p>

      <div aria-live="polite">
        {query && results && (
          <SearchResultsView query={query} results={results} onPageChange={onPageChange} />
        )}
      </div>

      {!query && <DefaultView />}
    </section>
  )
}

type ListProps = Readonly<{
  results: SearchResults
  onPageChange: (page: number) => void
}>

/** A page past the end shows only the pager. */
function ProgramList({ results, onPageChange }: ListProps) {
  const totalPages = Math.min(
    Math.max(1, Math.ceil(results.total / results.pageSize)),
    SEARCH_MAX_PAGE,
  )
  return (
    <>
      {results.items.map((program) => (
        <ProgramCard key={program.publicId} program={program} />
      ))}
      <Pagination page={results.page} totalPages={totalPages} onPageChange={onPageChange} />
    </>
  )
}

function DefaultView() {
  return (
    <>
      <div className="callout">
        <h2 className="m-0 text-lg font-bold">Not sure who to contact?</h2>
        <p className="my-1">
          Service BC can connect you with the right program. Call{' '}
          <strong>{SERVICE_BC_PHONE}</strong> toll free, 250-387-6121 in Victoria or 604-660-2421 in
          Vancouver.
        </p>
      </div>
      {/* TODO(GPD-27): topic cards under a "Program contacts" heading. */}
    </>
  )
}

function NoMatches() {
  return (
    <div className="callout">
      <h3 className="m-0 text-lg font-bold">No matches</h3>
      <p className="my-1">Try a broader word, or call Service BC at {SERVICE_BC_PHONE}.</p>
    </div>
  )
}

function SearchResultsView({
  query,
  results,
  onPageChange,
}: Readonly<{ query: string } & ListProps>) {
  const { total } = results
  return (
    <>
      <p className="mt-4">
        <strong>
          {total} result{total === 1 ? '' : 's'}
        </strong>{' '}
        for &ldquo;{query}&rdquo;
      </p>
      {total > 0 ? (
        <>
          <h2 className="mt-8 mb-3 text-2xl font-bold">Program contacts</h2>
          <ProgramList results={results} onPageChange={onPageChange} />
        </>
      ) : (
        <NoMatches />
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
