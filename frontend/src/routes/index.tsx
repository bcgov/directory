import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { z } from '@directory/shared'
import FindContactPage from '@/components/FindContactPage'
import { getProgramTopics, searchDirectory } from '@/services/directory'

const searchParamsSchema = z.object({
  q: z.string().trim().max(200).optional().catch(undefined),
  topic: z.string().max(100).optional().catch(undefined),
})

export const Route = createFileRoute('/')({
  validateSearch: searchParamsSchema,
  loaderDeps: ({ search }) => ({ q: search.q }),
  loader: async ({ deps }) => ({
    topics: await getProgramTopics(),
    results: deps.q ? await searchDirectory(deps.q) : undefined,
  }),
  component: Index,
})

function Index() {
  const { topics, results } = Route.useLoaderData()
  const { q, topic } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })

  return (
    <FindContactPage
      key={q ?? ''}
      topics={topics}
      query={q}
      results={results}
      topicId={topic}
      onSearch={(query) => void navigate({ search: { q: query } })}
      onSelectTopic={(id) => void navigate({ search: { topic: id } })}
      onReset={() => void navigate({ search: {} })}
    />
  )
}
