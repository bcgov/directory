import { ApiContractError } from '@directory/shared'
import { searchDirectory } from './search'

const getFreshAccessToken = vi.hoisted(() => vi.fn(() => Promise.resolve('renewed-token')))
const getStoredAccessToken = vi.hoisted(() =>
  vi.fn((): Promise<string | undefined> => Promise.resolve('stored-token')),
)
vi.mock('@/auth/keycloak', () => ({ getFreshAccessToken, getStoredAccessToken }))

const fetchMock = vi.fn<typeof fetch>()
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const results = {
  items: [
    {
      type: 'program',
      publicId: '3f2b8c1e-6a4d-4c1a-9d0e-5b7a1c2d3e4f',
      name: 'Fire information line',
      description: 'Wildfire updates.',
      organizationName: null,
      urgent: false,
      available24h: false,
      contactMethods: [{ label: 'Phone', value: '1-800-000-0000' }],
    },
  ],
  page: 1,
  pageSize: 10,
  total: 1,
}

const ministryResults = {
  items: [
    {
      type: 'ministry',
      publicId: '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21',
      name: 'Forests',
      leader: { role: 'minister', name: 'Yarrow Imaginary', acting: false },
      deputy: null,
    },
    ...results.items,
  ],
  page: 1,
  pageSize: 10,
  total: 2,
}

beforeEach(() => {
  getFreshAccessToken.mockClear()
  fetchMock.mockReset()
  fetchMock.mockImplementation(async () => json(results))
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

describe('searchDirectory', () => {
  it('asks the API for the text and page, and returns the parsed results', async () => {
    await expect(searchDirectory({ q: 'fire ban', page: 2 })).resolves.toEqual(results)
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/search?q=fire+ban&page=2')
  })

  it('parses a page holding a ministry and a program', async () => {
    fetchMock.mockImplementation(async () => json(ministryResults))
    await expect(searchDirectory({ q: 'fire', page: 1 })).resolves.toEqual(ministryResults)
  })

  it('leaves q out when it is empty or missing', async () => {
    await searchDirectory({ q: '', page: 1 })
    await searchDirectory({ page: 1 })
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/v1/search?page=1',
      '/api/v1/search?page=1',
    ])
  })

  it('sends the stored token when signed in, and starts no renewal', async () => {
    await searchDirectory({ q: 'fire', page: 1 })
    expect(getFreshAccessToken).not.toHaveBeenCalled()
    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).get('Authorization')).toBe(
      'Bearer stored-token',
    )
  })

  it('sends no token when there is no usable stored token', async () => {
    getStoredAccessToken.mockResolvedValueOnce(undefined)
    await searchDirectory({ q: 'fire', page: 1 })
    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).has('Authorization')).toBe(false)
  })

  it('throws ApiContractError when the API drifts from the shared schema', async () => {
    fetchMock.mockResolvedValue(json({ ...results, total: 'many' }))
    await expect(searchDirectory({ page: 1 })).rejects.toBeInstanceOf(ApiContractError)
  })

  it('keeps the search text out of a contract error', async () => {
    fetchMock.mockResolvedValue(json({ ...results, total: 'many' }))
    const error = await searchDirectory({ q: 'zzcanaryzz', page: 1 }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiContractError)
    expect((error as Error).message).toContain('/v1/search')
    expect((error as Error).message).not.toContain('zzcanaryzz')
  })

  it('throws ApiContractError for an item with a type it does not know', async () => {
    fetchMock.mockResolvedValue(
      json({ ...results, items: [{ ...results.items[0], type: 'person' }] }),
    )
    await expect(searchDirectory({ page: 1 })).rejects.toBeInstanceOf(ApiContractError)
  })
})
