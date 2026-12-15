import { searchResultsSchema, type SearchResults } from '@directory/shared'
import { apiGet } from './apiFetch'

type DirectorySearch = { q?: string; page: number }

// Search serves everyone (ADR 0022). Signed in, it sends the stored token so the search is
// audited under the sign-in session rather than the public session's limits, but never
// starts a token renewal of its own. Signed out, the API's public session cookie goes along.
export function searchDirectory({ q, page }: DirectorySearch): Promise<SearchResults> {
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  params.set('page', String(page))
  return apiGet(`/v1/search?${params}`, searchResultsSchema, { renew: false })
}
