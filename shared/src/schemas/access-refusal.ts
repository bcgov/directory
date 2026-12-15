import { z } from 'zod'

/**
 * Why the API refused a request (docs/audit-and-security.md).
 * - `LIMIT_REACHED` (429): the session's limit is used up. Signed in: sign out
 *   and in again. Not signed in: sign in to continue (ADR 0022).
 * - `CLIENT_LIMIT_REACHED` (429): too many public sessions or requests from one
 *   client address; try later, or sign in.
 * - `REVOKED` (403) and `DIRECTORY_SUSPENDED` (503) are reserved for later phases.
 *
 * The body never says what the limits are.
 */
export const accessRefusalCodeSchema = z.enum([
  'LIMIT_REACHED',
  'CLIENT_LIMIT_REACHED',
  'REVOKED',
  'DIRECTORY_SUSPENDED',
])

export type AccessRefusalCode = z.infer<typeof accessRefusalCodeSchema>

export const accessRefusalSchema = z.object({
  code: accessRefusalCodeSchema,
  /** The id in the API's log line and audit row for this request. */
  requestId: z.uuid(),
})

export type AccessRefusal = z.infer<typeof accessRefusalSchema>
