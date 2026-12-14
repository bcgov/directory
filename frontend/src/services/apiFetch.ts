import { apiErrorSchema, parseWithSchema, type z } from '@directory/shared'
import { getFreshAccessToken } from '@/auth/keycloak'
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

type ApiOptions = {
  /**
   * Send no token, and never start a token renewal. For public endpoints that
   * are called often, so a renewal here cannot race the one AuthProvider runs.
   */
  anonymous?: boolean
}

/**
 * fetch() against the API: prefixes the base path, and attaches the access
 * token (renewed first if near expiry) when someone is signed in. Public
 * endpoints work the same signed in or out.
 */
export async function apiFetch(
  path: string,
  init: RequestInit = {},
  { anonymous = false }: ApiOptions = {},
): Promise<Response> {
  const headers = new Headers(init.headers)
  const token = anonymous ? undefined : await getFreshAccessToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (!headers.has('Accept')) headers.set('Accept', 'application/json')
  const relative = path.startsWith('/') ? path : '/' + path
  return fetch(apiBaseUrl() + relative, { ...init, headers })
}

const errorMessage = async (response: Response): Promise<string> => {
  const parsed = apiErrorSchema.safeParse(await response.json().catch(() => undefined))
  if (!parsed.success) return `Request failed (${response.status})`
  const { message } = parsed.data
  return Array.isArray(message) ? message.join(' ') : message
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
  if (!response.ok) throw new ApiError(response.status, await errorMessage(response))
  // Without the query string: the error is logged to the console, and `q` is search text.
  return parseWithSchema(schema, await response.json(), `GET ${path.split('?')[0]}`)
}
