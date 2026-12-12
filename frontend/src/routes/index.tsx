import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { PROGRAM_SEARCH_MAX_PAGE, PROGRAM_SEARCH_MAX_QUERY_LENGTH, z } from '@directory/shared'
import FindContactPage from '@/components/FindContactPage'
import RouteError from '@/components/RouteError'
import { searchPrograms } from '@/services/programs'

const searchParamsSchema = z.object({
  // The router parses ?q=811 as a number, and ?q=true as a boolean.
  q: z
    .union([z.string(), z.number(), z.boolean()])
    .transform(String)
    .pipe(z.string().trim().max(PROGRAM_SEARCH_MAX_QUERY_LENGTH))
    .optional()
    .catch(undefined),
  page: z.coerce.number().int().min(1).max(PROGRAM_SEARCH_MAX_PAGE).optional().catch(undefined),
})

export const Route = createFileRoute('/')({
  validateSearch: searchParamsSchema,
  loaderDeps: ({ search }) => ({ q: search.q || undefined, page: search.page ?? 1 }),
  // Blocking, so Back never shows a cached card for a program withdrawn since (ADR 0019).
  // The default view needs no data until topic cards arrive (GPD-27), so it makes no request.
  loader: {
    // TODO(GPD-30): search ministries and offices too.
    handler: ({ deps }) => (deps.q ? searchPrograms(deps) : undefined),
    staleReloadMode: 'blocking',
  },
  component: Index,
  // Rendered inside the layout, so the header and the session timeout stay mounted.
  errorComponent: RouteError,
})

function Index() {
  const results = Route.useLoaderData()
  const { q } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })

  return (
    <FindContactPage
      key={q ?? ''}
      query={q}
      results={results}
      onSearch={(query) => void navigate({ search: { q: query } })}
      onReset={() => void navigate({ search: {} })}
      onPageChange={(page) => void navigate({ search: { q, page: page > 1 ? page : undefined } })}
    />
  )
}
