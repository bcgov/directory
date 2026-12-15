import { createFileRoute, notFound } from '@tanstack/react-router'
import { ministryParamsSchema } from '@directory/shared'
import MinistryPage from '@/components/MinistryPage'
import RouteError from '@/components/RouteError'
import { ApiError } from '@/services/apiFetch'
import { getMinistry } from '@/services/ministries'

export const Route = createFileRoute('/browse-ministries/$publicId')({
  // Blocking, so Back never shows a cached page for a ministry withdrawn since (ADR 0019).
  loader: {
    handler: async ({ params }) => {
      // A malformed id is not worth a request, and reads the same as an unknown one.
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- notFound() is the router's own throwable, not an Error
      if (!ministryParamsSchema.safeParse(params).success) throw notFound()
      try {
        return await getMinistry(params.publicId)
      } catch (error) {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- same router throwable for a 404 from the API
        if (error instanceof ApiError && error.status === 404) throw notFound()
        throw error
      }
    },
    staleReloadMode: 'blocking',
  },
  component: Ministry,
  errorComponent: RouteError,
})

function Ministry() {
  return <MinistryPage ministry={Route.useLoaderData()} />
}
