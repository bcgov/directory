import { ApiContractError, parseWithSchema } from '../parse.js'
import {
  PROGRAM_SEARCH_MAX_PAGE,
  PROGRAM_SEARCH_MAX_QUERY_LENGTH,
  PROGRAM_SEARCH_PAGE_SIZE,
  programContactSchema,
  programSearchQuerySchema,
  programSearchResultsSchema,
} from './program-contact.js'

const program = {
  publicId: '3f2b8c1e-6a4d-4c1a-9d0e-5b7a1c2d3e4f',
  name: 'Wellness crisis line',
  description: 'Support for mental health crises.',
  organizationName: 'Ministry of Wellness and Recreation',
  urgent: true,
  available24h: false,
  contactMethods: [{ label: 'Phone', value: '1-800-000-0000' }],
}

describe('programSearchQuerySchema', () => {
  it('defaults to an empty query on page 1', () => {
    expect(programSearchQuerySchema.parse({})).toEqual({ q: '', page: 1 })
  })

  it('trims q and coerces page from a string', () => {
    expect(programSearchQuerySchema.parse({ q: '  fire ', page: '2' })).toEqual({
      q: 'fire',
      page: 2,
    })
  })

  it('accepts the longest query and the last page', () => {
    const q = 'a'.repeat(PROGRAM_SEARCH_MAX_QUERY_LENGTH)
    expect(programSearchQuerySchema.parse({ q, page: String(PROGRAM_SEARCH_MAX_PAGE) })).toEqual({
      q,
      page: PROGRAM_SEARCH_MAX_PAGE,
    })
  })

  it.each([
    ['a query over the limit', { q: 'a'.repeat(PROGRAM_SEARCH_MAX_QUERY_LENGTH + 1) }],
    ['page 0', { page: '0' }],
    ['a negative page', { page: '-1' }],
    ['a fractional page', { page: '1.5' }],
    ['a non-numeric page', { page: 'abc' }],
    ['a page past the limit', { page: String(PROGRAM_SEARCH_MAX_PAGE + 1) }],
  ])('rejects %s', (_name, input) => {
    expect(programSearchQuerySchema.safeParse(input).success).toBe(false)
  })
})

describe('programContactSchema', () => {
  it('accepts a program with no contact methods and no organization', () => {
    expect(
      programContactSchema.parse({ ...program, organizationName: null, contactMethods: [] }),
    ).toMatchObject({ organizationName: null, contactMethods: [] })
  })

  it('strips fields it does not declare', () => {
    expect(programContactSchema.parse({ ...program, id: 7 })).not.toHaveProperty('id')
  })

  it('requires a UUID public id', () => {
    expect(programContactSchema.safeParse({ ...program, publicId: '7' }).success).toBe(false)
  })
})

describe('programSearchResultsSchema', () => {
  const page = (count: number) => ({
    items: Array.from({ length: count }, () => program),
    page: 1,
    pageSize: PROGRAM_SEARCH_PAGE_SIZE,
    total: count,
  })

  it('accepts a full page', () => {
    expect(programSearchResultsSchema.parse(page(PROGRAM_SEARCH_PAGE_SIZE)).items).toHaveLength(
      PROGRAM_SEARCH_PAGE_SIZE,
    )
  })

  it('rejects more items than a page holds', () => {
    expect(() =>
      parseWithSchema(programSearchResultsSchema, page(PROGRAM_SEARCH_PAGE_SIZE + 1)),
    ).toThrow(ApiContractError)
  })
})
