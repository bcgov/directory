import { searchResultsSchema, type SearchResults } from '@directory/shared'
import { apiGet } from './apiFetch'

type DirectorySearch = { q?: string; page: number }

// Sent without the access token: the endpoint is public, and a search must not start a
// token renewal of its own.
export function searchDirectory({ q, page }: DirectorySearch): Promise<SearchResults> {
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  params.set('page', String(page))
  return apiGet(`/v1/search?${params}`, searchResultsSchema, { anonymous: true })
}
