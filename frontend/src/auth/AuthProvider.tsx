import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { User } from 'oidc-client-ts'
import type { SessionUser } from '@directory/shared'
import { AuthContext, type AuthContextValue } from './AuthContext'
import {
  ensureFreshUser,
  forceRenew,
  getUserManager,
  idpHint,
  signOut,
  type LoginProvider,
} from './keycloak'
import { sessionUserFrom } from './sessionUser'

/** BC Gov SSO session for the SPA. Ported from nr-fsp; the directory signs in with BC Services Card or IDIR. */
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<SessionUser | undefined>(undefined)
  const [isLoading, setIsLoading] = useState(true)

  // Concurrent callers share one renewal: each signinSilent rotates the
  // refresh token, and racing rotations is how a live session dies.
  const renewInFlightRef = useRef<Promise<string | undefined> | null>(null)

  const applyUser = useCallback((oidcUser: User | null): string | undefined => {
    const sessionUser = oidcUser?.access_token ? sessionUserFrom(oidcUser) : undefined
    setUser(sessionUser)
    return sessionUser ? oidcUser?.access_token : undefined
  }, [])

  // Restore a session left in this tab, renewing it if it has nearly expired.
  useEffect(() => {
    let cancelled = false
    const restore = async () => {
      try {
        const restored = await ensureFreshUser(getUserManager())
        if (!cancelled) applyUser(restored)
      } catch (error) {
        console.warn('[AuthProvider] could not restore the session:', error)
        await Promise.resolve()
          .then(() => getUserManager().removeUser())
          .catch(() => undefined)
        if (!cancelled) applyUser(null)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    void restore()
    return () => {
      cancelled = true
    }
  }, [applyUser])

  const login = useCallback((provider: LoginProvider) => {
    void getUserManager().signinRedirect({ extraQueryParams: { kc_idp_hint: idpHint(provider) } })
  }, [])

  /**
   * Always finishes: if the end-session redirect cannot be built, this tab's
   * tokens are dropped and the browser goes home anyway. React state is left
   * alone before the redirect so the home page does not flash in between.
   */
  const logout = useCallback(async () => {
    try {
      await signOut()
    } catch (error) {
      console.error('[AuthProvider] sign-out redirect failed; clearing locally.', error)
      await getUserManager()
        .removeUser()
        .catch(() => undefined)
      applyUser(null)
      window.location.assign('/')
    }
  }, [applyUser])

  const ensureFreshToken = useCallback(async (): Promise<string | undefined> => {
    if (renewInFlightRef.current) return renewInFlightRef.current
    const attempt = (async () => {
      try {
        return applyUser(await ensureFreshUser(getUserManager()))
      } catch (error) {
        // The refresh token is gone or was refused: the session is over.
        console.warn('[AuthProvider] session expired; signing out.', error)
        void logout()
        return undefined
      } finally {
        renewInFlightRef.current = null
      }
    })()
    renewInFlightRef.current = attempt
    return attempt
  }, [applyUser, logout])

  const forceRefreshSession = useCallback(async () => {
    applyUser(await forceRenew(getUserManager()))
  }, [applyUser])

  const completeLogin = useCallback(async () => {
    applyUser(await getUserManager().signinRedirectCallback())
  }, [applyUser])

  const value: AuthContextValue = useMemo(
    () => ({
      user,
      isLoggedIn: !!user,
      isLoading,
      login,
      logout,
      ensureFreshToken,
      forceRefreshSession,
      completeLogin,
    }),
    [user, isLoading, login, logout, ensureFreshToken, forceRefreshSession, completeLogin],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
