import { ApiContractError, sessionUserSchema } from '@directory/shared'
import { AccessRefusedError, ApiError, apiFetch, apiGet } from './apiFetch'

const token = vi.hoisted(() => ({ value: undefined as string | undefined }))
const getFreshAccessToken = vi.hoisted(() => vi.fn(() => Promise.resolve(token.value)))
const getStoredAccessToken = vi.hoisted(() => vi.fn(() => Promise.resolve('stored')))
vi.mock('@/auth/keycloak', () => ({ getFreshAccessToken, getStoredAccessToken }))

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

describe('apiFetch with renew: false', () => {
  it('sends the stored token without renewing', async () => {
    fetchMock.mockResolvedValue(json({}))
    await apiFetch('/v1/search', {}, { renew: false })
    expect(getFreshAccessToken).not.toHaveBeenCalled()
    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).get('Authorization')).toBe(
      'Bearer stored',
    )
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

  it('throws AccessRefusedError for a refusal body, with its code and request id', async () => {
    const requestId = '0b6f3c2e-8f1a-4d2b-9c3e-5a6b7c8d9e0f'
    fetchMock.mockResolvedValue(json({ code: 'LIMIT_REACHED', requestId }, 429))
    const error = await apiGet('/v1/me', sessionUserSchema).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(AccessRefusedError)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 429, code: 'LIMIT_REACHED', requestId })
  })

  it('treats a 429 without a refusal body as an ordinary ApiError', async () => {
    fetchMock.mockResolvedValue(
      json({ statusCode: 429, message: 'Too Many Requests', error: 'Too Many Requests' }, 429),
    )
    const error = await apiGet('/v1/me', sessionUserSchema).catch((e: unknown) => e)
    expect(error).not.toBeInstanceOf(AccessRefusedError)
    expect(error).toEqual(new ApiError(429, 'Too Many Requests'))
  })

  it('falls back to a generic message for a non-JSON error', async () => {
    fetchMock.mockResolvedValue(new Response('Bad gateway', { status: 502 }))
    await expect(apiGet('/v1/me', sessionUserSchema)).rejects.toThrow('Request failed (502)')
  })
})
