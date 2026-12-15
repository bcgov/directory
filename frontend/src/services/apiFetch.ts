import {
  accessRefusalSchema,
  apiErrorSchema,
  parseWithSchema,
  type AccessRefusalCode,
  type z,
} from '@directory/shared'
import { getFreshAccessToken, getStoredAccessToken } from '@/auth/keycloak'
import { apiBaseUrl } from '@/env'

/** A non-2xx response from the API, with the backend's message when it sent one. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/**
 * The API refused a signed-in request on purpose (docs/audit-and-security.md):
 * for example, the session's lookup limit is used up. Routes show it with
 * AccessRefusalNotice; `requestId` is the reference the user can quote.
 */
export class AccessRefusedError extends ApiError {
  constructor(
    status: number,
    readonly code: AccessRefusalCode,
    readonly requestId: string,
  ) {
    super(status, `Access refused (${code})`)
    this.name = 'AccessRefusedError'
  }
}

type ApiOptions = {
  /**
   * Send no token, and never start a token renewal. For public endpoints that
   * are called often, so a renewal here cannot race the one AuthProvider runs.
   */
  anonymous?: boolean
  /**
   * Send the stored token if it is still valid, but never renew it. For public
   * endpoints that also serve signed-in users (search, ADR 0022).
   */
  renew?: boolean
}

/** The token to send: none when anonymous; the stored one when renew is false; else a fresh one. */
const accessTokenFor = ({
  anonymous,
  renew,
}: Required<ApiOptions>): Promise<string | undefined> => {
  if (anonymous) return Promise.resolve(undefined)
  return renew ? getFreshAccessToken() : getStoredAccessToken()
}

/**
 * fetch() against the API: prefixes the base path, and attaches the access
 * token (renewed first if near expiry) when someone is signed in. Public
 * endpoints work the same signed in or out.
 */
export async function apiFetch(
  path: string,
  init: RequestInit = {},
  { anonymous = false, renew = true }: ApiOptions = {},
): Promise<Response> {
  const headers = new Headers(init.headers)
  const token = await accessTokenFor({ anonymous, renew })
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (!headers.has('Accept')) headers.set('Accept', 'application/json')
  const relative = path.startsWith('/') ? path : '/' + path
  return fetch(apiBaseUrl() + relative, { ...init, headers })
}

/** The error to throw for a non-2xx response: a refusal when the body is one, else ApiError. */
const errorFor = async (response: Response): Promise<ApiError> => {
  const body: unknown = await response.json().catch(() => undefined)
  const refusal = accessRefusalSchema.safeParse(body)
  if (refusal.success) {
    return new AccessRefusedError(response.status, refusal.data.code, refusal.data.requestId)
  }
  const parsed = apiErrorSchema.safeParse(body)
  if (!parsed.success) return new ApiError(response.status, `Request failed (${response.status})`)
  const { message } = parsed.data
  return new ApiError(response.status, Array.isArray(message) ? message.join(' ') : message)
}

/**
 * GET a JSON resource and validate it with the shared schema. A response that
 * does not match throws ApiContractError: the API and UI have drifted, and
 * that should fail loudly rather than render half a page.
 */
export async function apiGet<S extends z.ZodType>(
  path: string,
  schema: S,
  options?: ApiOptions,
): Promise<z.output<S>> {
  const response = await apiFetch(path, {}, options)
  if (!response.ok) throw await errorFor(response)
  // Without the query string: the error is logged to the console, and `q` is search text.
  return parseWithSchema(schema, await response.json(), `GET ${path.split('?')[0]}`)
}
