import {
  parseWithSchema,
  sessionUserSchema,
  toSessionUser,
  type SessionUser,
} from '@directory/shared'
import type { User } from 'oidc-client-ts'
import { bcscIdpAlias, idirIdpAlias } from '@/env'

/**
 * The signed-in user for display, mapped from the ID token profile with the
 * same shared mapping the API uses for access tokens, so the two cannot
 * disagree about who someone is. Undefined for a provider the directory does
 * not support.
 */
export const sessionUserFrom = (oidcUser: Pick<User, 'profile'>): SessionUser | undefined => {
  const mapped = toSessionUser(oidcUser.profile, { idir: idirIdpAlias(), bcsc: bcscIdpAlias() })
  return mapped ? parseWithSchema(sessionUserSchema, mapped, 'ID token profile') : undefined
}
