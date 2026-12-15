import { createFileRoute } from '@tanstack/react-router'
import ComingSoon from '@/components/ComingSoon'

export const Route = createFileRoute('/browse-ministries')({
  component: () => (
    <ComingSoon
      title="Browse ministries"
      lede="See how the B.C. government is organized and find each ministry's leadership and contacts."
    />
  ),
})
