import { programSearchResultsSchema, type ProgramSearchResults } from '@directory/shared'
import { apiGet } from './apiFetch'

type ProgramSearch = { q?: string; page: number }

/**
 * One page of program contacts. An empty `q` lists every program. Sent without
 * the access token: the endpoint is public, and a search must not start a
 * token renewal of its own.
 */
export function searchPrograms({ q, page }: ProgramSearch): Promise<ProgramSearchResults> {
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  params.set('page', String(page))
  return apiGet(`/v1/programs?${params}`, programSearchResultsSchema, { anonymous: true })
}
