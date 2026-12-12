import { ApiContractError, sessionUserSchema } from '@directory/shared'
import { ApiError, apiFetch, apiGet } from './apiFetch'

const token = vi.hoisted(() => ({ value: undefined as string | undefined }))
const getFreshAccessToken = vi.hoisted(() => vi.fn(async () => token.value))
vi.mock('@/auth/keycloak', () => ({ getFreshAccessToken }))

const fetchMock = vi.fn<typeof fetch>()
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

beforeEach(() => {
  token.value = undefined
  getFreshAccessToken.mockClear()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

const me = { userId: 'u@bcgovidir', displayName: 'Jane', identityProvider: 'IDIR', roles: [] }

describe('apiFetch', () => {
  it('prefixes /api and sends no token when signed out', async () => {
    fetchMock.mockResolvedValue(json({}))
    await apiFetch('v1/things')
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('/api/v1/things')
    expect(new Headers(init?.headers).has('Authorization')).toBe(false)
  })

  it('attaches the access token when signed in', async () => {
    token.value = 'abc'
    fetchMock.mockResolvedValue(json({}))
    await apiFetch('/v1/me')
    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).get('Authorization')).toBe(
      'Bearer abc',
    )
  })

  it('sends no token, and starts no renewal, when anonymous', async () => {
    token.value = 'abc'
    fetchMock.mockResolvedValue(json({}))
    await apiFetch('/v1/things', {}, { anonymous: true })
    expect(getFreshAccessToken).not.toHaveBeenCalled()
    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).has('Authorization')).toBe(false)
  })
})

describe('apiGet', () => {
  it('returns the parsed body', async () => {
    fetchMock.mockResolvedValue(json({ ...me, extra: true }))
    await expect(apiGet('/v1/me', sessionUserSchema)).resolves.toEqual(me)
  })

  it('passes the anonymous option through', async () => {
    token.value = 'abc'
    fetchMock.mockResolvedValue(json(me))
    await apiGet('/v1/me', sessionUserSchema, { anonymous: true })
    expect(getFreshAccessToken).not.toHaveBeenCalled()
  })

  it('throws ApiContractError when the API drifts from the shared schema', async () => {
    fetchMock.mockResolvedValue(json({ ...me, identityProvider: 'GITHUB' }))
    await expect(apiGet('/v1/me', sessionUserSchema)).rejects.toBeInstanceOf(ApiContractError)
  })

  it('throws ApiError with the backend message on failure', async () => {
    fetchMock.mockResolvedValue(
      json(
        { statusCode: 401, message: 'Sign in to use this endpoint.', error: 'Unauthorized' },
        401,
      ),
    )
    await expect(apiGet('/v1/me', sessionUserSchema)).rejects.toEqual(
      new ApiError(401, 'Sign in to use this endpoint.'),
    )
  })

  it('falls back to a generic message for a non-JSON error', async () => {
    fetchMock.mockResolvedValue(new Response('Bad gateway', { status: 502 }))
    await expect(apiGet('/v1/me', sessionUserSchema)).rejects.toThrow('Request failed (502)')
  })
})
