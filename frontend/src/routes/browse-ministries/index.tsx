import { createFileRoute } from '@tanstack/react-router'
import BrowseMinistriesPage from '@/components/BrowseMinistriesPage'
import RouteError from '@/components/RouteError'
import { listMinistries } from '@/services/ministries'

export const Route = createFileRoute('/browse-ministries/')({
  // Blocking, so Back never shows a cached card for a ministry withdrawn since (ADR 0019).
  loader: { handler: () => listMinistries(), staleReloadMode: 'blocking' },
  component: BrowseMinistries,
  errorComponent: RouteError,
})

function BrowseMinistries() {
  return <BrowseMinistriesPage list={Route.useLoaderData()} />
}
