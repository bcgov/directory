import type { MinistryList, MinistryPage, MinistrySummary } from '@directory/shared'

export const ministrySummary = (overrides: Partial<MinistrySummary> = {}): MinistrySummary => ({
  publicId: '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21',
  name: 'Ministry of Wellness and Recreation',
  leader: { role: 'minister', name: 'Yarrow Imaginary', acting: false },
  deputy: { name: 'Tatum Sample', acting: false },
  ...overrides,
})

export const ministryPage = (overrides: Partial<MinistryPage> = {}): MinistryPage => ({
  publicId: '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21',
  name: 'Ministry of Wellness and Recreation',
  group: { key: 'ministry', name: 'Ministry' },
  ...overrides,
})

const premierId = '5b8f3d2a-1c4e-4a7b-9e60-2d1f8a3c5b79'
const forestsId = '7e2c9a14-6d3b-4f85-b1a0-3c5e7d9f1a24'

/** The Office of the Premier first, then ministries in name order. */
export const ministryList = (): MinistryList => ({
  groups: [
    {
      group: { key: 'premier-office', name: 'Office of the Premier and Cabinet Office' },
      ministries: [
        ministrySummary({
          publicId: premierId,
          name: 'Office of the Premier',
          leader: { role: 'premier', name: 'Pat Example', acting: false },
          deputy: null,
        }),
      ],
    },
    {
      group: { key: 'ministry', name: 'Ministry' },
      ministries: [
        ministrySummary({
          publicId: '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21',
          name: 'Ministry of Agriculture',
        }),
        ministrySummary({ publicId: forestsId, name: 'Ministry of Forests', leader: null }),
      ],
    },
  ],
})
