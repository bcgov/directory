import { ApiContractError } from '@directory/shared'
import { searchPrograms } from './programs'

const getFreshAccessToken = vi.hoisted(() => vi.fn(async () => 'signed-in-token'))
vi.mock('@/auth/keycloak', () => ({ getFreshAccessToken }))

const fetchMock = vi.fn<typeof fetch>()
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const results = {
  items: [
    {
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

beforeEach(() => {
  getFreshAccessToken.mockClear()
  fetchMock.mockReset()
  fetchMock.mockImplementation(async () => json(results))
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

describe('searchPrograms', () => {
  it('asks the API for the text and page, and returns the parsed results', async () => {
    await expect(searchPrograms({ q: 'fire ban', page: 2 })).resolves.toEqual(results)
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/programs?q=fire+ban&page=2')
  })

  it('leaves q out when it is empty or missing', async () => {
    await searchPrograms({ q: '', page: 1 })
    await searchPrograms({ page: 1 })
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/v1/programs?page=1',
      '/api/v1/programs?page=1',
    ])
  })

  it('sends no token and starts no renewal, even when signed in', async () => {
    await searchPrograms({ q: 'fire', page: 1 })
    expect(getFreshAccessToken).not.toHaveBeenCalled()
    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).has('Authorization')).toBe(false)
  })

  it('throws ApiContractError when the API drifts from the shared schema', async () => {
    fetchMock.mockResolvedValue(json({ ...results, total: 'many' }))
    await expect(searchPrograms({ page: 1 })).rejects.toBeInstanceOf(ApiContractError)
  })
})
