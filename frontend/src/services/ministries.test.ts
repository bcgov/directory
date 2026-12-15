import { ApiContractError } from '@directory/shared'
import { ministryList, ministryPage } from '@/test/ministries'
import { getMinistry, listMinistries } from './ministries'

const getFreshAccessToken = vi.hoisted(() => vi.fn(() => Promise.resolve('renewed-token')))
const getStoredAccessToken = vi.hoisted(() =>
  vi.fn((): Promise<string | undefined> => Promise.resolve('stored-token')),
)
vi.mock('@/auth/keycloak', () => ({ getFreshAccessToken, getStoredAccessToken }))

const fetchMock = vi.fn<typeof fetch>()
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const id = '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21'

beforeEach(() => {
  getFreshAccessToken.mockClear()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

describe('listMinistries', () => {
  it('asks the API for the list and returns it parsed', async () => {
    fetchMock.mockImplementation(async () => json(ministryList()))
    await expect(listMinistries()).resolves.toEqual(ministryList())
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/ministries')
  })

  it('defaults a missing leader and deputy to null', async () => {
    fetchMock.mockImplementation(async () =>
      json({
        groups: [
          {
            group: { key: 'ministry', name: 'Ministry' },
            ministries: [{ publicId: id, name: 'A' }],
          },
        ],
      }),
    )
    const { groups } = await listMinistries()
    expect(groups[0]!.ministries[0]).toEqual({
      publicId: id,
      name: 'A',
      leader: null,
      deputy: null,
    })
  })

  it('sends the stored token and starts no renewal', async () => {
    fetchMock.mockImplementation(async () => json(ministryList()))
    await listMinistries()
    expect(getFreshAccessToken).not.toHaveBeenCalled()
    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).get('Authorization')).toBe(
      'Bearer stored-token',
    )
  })

  it('throws ApiContractError when the response is off the contract', async () => {
    fetchMock.mockImplementation(async () =>
      json({ groups: [{ group: { key: 'M', name: 'x' }, ministries: [] }] }),
    )
    await expect(listMinistries()).rejects.toBeInstanceOf(ApiContractError)
  })
})

describe('getMinistry', () => {
  it('asks the API for the ministry by public id and returns it parsed', async () => {
    fetchMock.mockImplementation(async () => json(ministryPage()))
    await expect(getMinistry(id)).resolves.toEqual(ministryPage())
    expect(fetchMock.mock.calls[0]![0]).toBe(`/api/v1/ministries/${id}`)
  })

  it('sends the stored token and starts no renewal', async () => {
    fetchMock.mockImplementation(async () => json(ministryPage()))
    await getMinistry(id)
    expect(getFreshAccessToken).not.toHaveBeenCalled()
    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).get('Authorization')).toBe(
      'Bearer stored-token',
    )
  })

  it('throws ApiContractError when the response is off the contract', async () => {
    fetchMock.mockImplementation(async () => json({ publicId: id }))
    await expect(getMinistry(id)).rejects.toBeInstanceOf(ApiContractError)
  })

  it('throws an ApiError carrying the status for a 404', async () => {
    fetchMock.mockImplementation(async () => json({ statusCode: 404, message: 'Not Found' }, 404))
    await expect(getMinistry(id)).rejects.toMatchObject({ name: 'ApiError', status: 404 })
  })
})
