import { createContext } from 'react'
import type { SessionUser } from '@directory/shared'
import type { LoginProvider } from './keycloak'

export type AuthContextValue = {
  user: SessionUser | undefined
  isLoggedIn: boolean
  isLoading: boolean
  /** Redirects to BC Gov SSO, straight to the chosen identity provider. */
  login: (provider: LoginProvider) => void
  logout: () => Promise<void>
  /**
   * Returns a usable access token, renewing it first if near expiry. Signs the
   * user out and returns undefined when the session can no longer be renewed.
   */
  ensureFreshToken: () => Promise<string | undefined>
  /** Unconditional renewal for "Stay logged in". Rejects if the session is gone. */
  forceRefreshSession: () => Promise<void>
  /** Completes the code exchange. Called only by the /auth/callback route. */
  completeLogin: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)
