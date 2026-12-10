import { z } from 'zod'

/**
 * The identity providers a person can sign in with. The realm's own aliases
 * (`bcgovidir`, the BC Services Card client id) are normalised to these
 * names on both sides, so neither the UI nor the API branches on a raw alias.
 */
export const identityProviderSchema = z.enum(['IDIR', 'BCSC'])

export type IdentityProvider = z.infer<typeof identityProviderSchema>

/**
 * The signed-in caller, as `GET /api/v1/me` returns it. Built by the backend
 * from a verified access token; the frontend never trusts its own decoding of
 * the token for anything the API decides.
 */
export const sessionUserSchema = z.object({
  /** Stable per user per provider (the token's `sub`, e.g. `<guid>@bcgovidir`). */
  userId: z.string().min(1),
  displayName: z.string(),
  email: z.string().optional(),
  identityProvider: identityProviderSchema,
  /** Client roles from the token (`client_roles`). Empty for most users. */
  roles: z.array(z.string()),
})

export type SessionUser = z.infer<typeof sessionUserSchema>
