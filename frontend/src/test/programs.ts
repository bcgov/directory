import type { ProgramResult, SearchResults } from '@directory/shared'

export const program = (overrides: Partial<ProgramResult> = {}): ProgramResult => ({
  type: 'program',
  publicId: '3f2b8c1e-6a4d-4c1a-9d0e-5b7a1c2d3e4f',
  name: 'Fire information line',
  description: 'Wildfire updates and restrictions.',
  organizationName: 'Ministry of Wellness and Recreation',
  urgent: false,
  available24h: false,
  contactMethods: [{ label: 'Phone', value: '1-800-000-0000' }],
  ...overrides,
})

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

/** A page of `count` programs out of `total`, as the API returns it. */
export const resultsPage = ({
  count = 1,
  total = count,
  page = 1,
}: { count?: number; total?: number; page?: number } = {}): SearchResults => ({
  items: Array.from({ length: count }, (_, i) =>
    program({ publicId: uuid(i + 1), name: `Program ${i + 1}` }),
  ),
  page,
  pageSize: 10,
  total,
})
