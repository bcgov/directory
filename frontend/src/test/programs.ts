import type { MinistryResult, ProgramResult, SearchResults } from '@directory/shared'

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

export const ministry = (overrides: Partial<MinistryResult> = {}): MinistryResult => ({
  type: 'ministry',
  publicId: '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21',
  name: 'Ministry of Wellness and Recreation',
  leader: { role: 'minister', name: 'Yarrow Imaginary', acting: false },
  deputy: { name: 'Tatum Sample', acting: false },
  ...overrides,
})

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

/** A page of results as the API returns it, ministries first. */
export const resultsPage = ({
  count = 1,
  ministries = 0,
  total = count + ministries,
  page = 1,
}: { count?: number; ministries?: number; total?: number; page?: number } = {}): SearchResults => ({
  items: [
    ...Array.from({ length: ministries }, (_, i) =>
      ministry({ publicId: uuid(i + 1), name: `Ministry ${i + 1}` }),
    ),
    ...Array.from({ length: count }, (_, i) =>
      program({ publicId: uuid(ministries + i + 1), name: `Program ${i + 1}` }),
    ),
  ],
  page,
  pageSize: 10,
  total,
})
