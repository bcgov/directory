import type {
  MinistryList,
  MinistryPage,
  MinistryPosition,
  MinistryProgram,
  MinistrySummary,
  OfficeContact,
} from '@directory/shared'

const ministrySummary = (overrides: Partial<MinistrySummary> = {}): MinistrySummary => ({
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
  positions: [],
  generalEnquiries: null,
  mediaEnquiries: null,
  programs: [],
  ...overrides,
})

export const officeContact = (overrides: Partial<OfficeContact> = {}): OfficeContact => ({
  mail: {
    address1: '1 Example Street',
    address2: null,
    city: 'Victoria',
    province: 'BC',
    postalCode: 'V8W 0A1',
  },
  contactMethods: [
    { label: 'Phone', value: '250-555-0110' },
    { label: 'Fax', value: '250-555-0111' },
    { label: 'Email', value: 'office@example.invalid' },
  ],
  ...overrides,
})

export const position = (overrides: Partial<MinistryPosition> = {}): MinistryPosition => ({
  role: 'minister',
  title: 'Minister of Wellness and Recreation',
  holder: { name: 'Yarrow Imaginary', acting: false },
  office: officeContact(),
  ...overrides,
})

export const ministryProgram = (overrides: Partial<MinistryProgram> = {}): MinistryProgram => ({
  publicId: '3f2b8c1e-6a4d-4c1a-9d0e-5b7a1c2d3e4f',
  name: 'Fire information line',
  urgent: false,
  available24h: false,
  description: null,
  contactMethods: [{ label: 'Phone', value: '1-800-555-0100' }],
  ...overrides,
})

const premierId = '5b8f3d2a-1c4e-4a7b-9e60-2d1f8a3c5b79'
const forestsId = '7e2c9a14-6d3b-4f85-b1a0-3c5e7d9f1a24'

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
