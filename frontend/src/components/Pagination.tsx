import { nextPage, pageOf, paginationLabel, previousPage } from '@/content/programSearch'

type Props = Readonly<{
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}>

/**
 * Previous and Next with "Page X of Y". Renders nothing when there is only one
 * page, unless a shared link landed past the end, where Previous leads back.
 */
export default function Pagination({ page, totalPages, onPageChange }: Props) {
  if (totalPages <= 1 && page <= 1) return null
  return (
    <nav aria-label={paginationLabel} className="my-5 flex items-center gap-4">
      <button
        type="button"
        className="btn btn-secondary"
        disabled={page <= 1}
        onClick={() => onPageChange(Math.max(1, Math.min(page - 1, totalPages)))}
      >
        {previousPage}
      </button>
      <span>{pageOf(page, totalPages)}</span>
      <button
        type="button"
        className="btn btn-secondary"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        {nextPage}
      </button>
    </nav>
  )
}
