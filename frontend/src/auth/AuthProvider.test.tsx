import type { User } from 'oidc-client-ts'
import type { MockInstance } from 'vitest'
import type * as keycloak from './keycloak'
import { act, render, screen, waitFor } from '@/test-utils'
import type { AuthContextValue } from './AuthContext'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './useAuth'

const manager = {
  removeUser: vi.fn(),
  signinRedirect: vi.fn(),
  signinRedirectCallback: vi.fn(),
}
const getUserManager = vi.fn(() => manager)
const ensureFreshUser = vi.fn()
const forceRenew = vi.fn()
const signOut = vi.fn()

vi.mock('./keycloak', async (importOriginal) => ({
  ...(await importOriginal<typeof keycloak>()),
  getUserManager: () => getUserManager(),
  ensureFreshUser: (...args: unknown[]) => ensureFreshUser(...args) as unknown,
  forceRenew: (...args: unknown[]) => forceRenew(...args) as unknown,
  signOut: () => signOut() as unknown,
}))

const idirUser = {
  access_token: 'access-token',
  profile: {
    sub: 'guid',
    preferred_username: 'guid@bcgovidir',
    identity_provider: 'bcgovidir',
    display_name: 'Lee, Sam',
  },
} as unknown as User

let auth: AuthContextValue

const Probe = () => {
  auth = useAuth()
  return <p>{auth.isLoading ? 'loading' : (auth.user?.displayName ?? 'signed out')}</p>
}

const mount = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  )

const SECRET = 'secret-detail-9f3'

const logsTheError = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.flat().some((arg) => arg instanceof Error || String(arg).includes(SECRET))

describe('AuthProvider', () => {
  const assign = vi.fn()
  let warn: MockInstance<typeof console.warn>
  let error: MockInstance<typeof console.error>

  beforeEach(() => {
    vi.clearAllMocks()
    getUserManager.mockReturnValue(manager)
    manager.removeUser.mockResolvedValue(undefined)
    manager.signinRedirect.mockResolvedValue(undefined)
    ensureFreshUser.mockResolvedValue(null)
    signOut.mockResolvedValue(undefined)
    vi.stubGlobal('location', { ...window.location, assign })
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  describe('restore', () => {
    it('restores a stored session as signed in', async () => {
      ensureFreshUser.mockResolvedValue(idirUser)
      mount()
      expect(await screen.findByText('Lee, Sam')).toBeInTheDocument()
      expect(manager.removeUser).not.toHaveBeenCalled()
    })

    it('logs a fixed line, never the error, when the restore fails', async () => {
      ensureFreshUser.mockRejectedValue(new Error(SECRET))
      mount()
      expect(await screen.findByText('signed out')).toBeInTheDocument()
      expect(warn).toHaveBeenCalledExactlyOnceWith('[AuthProvider] could not restore the session.')
      expect(logsTheError(warn)).toBe(false)
    })

    it('ends signed out when the restore fails, even if clearing the tokens throws', async () => {
      ensureFreshUser.mockRejectedValue(new Error('refresh refused'))
      manager.removeUser.mockRejectedValue(new Error('storage blocked'))
      const unhandled = vi.fn()
      process.on('unhandledRejection', unhandled)
      try {
        mount()
        expect(await screen.findByText('signed out')).toBeInTheDocument()
        expect(manager.removeUser).toHaveBeenCalledOnce()
        expect(warn).toHaveBeenCalledOnce()
        // An unhandled rejection is reported after the microtask queue drains.
        await new Promise((resolve) => setTimeout(resolve, 0))
        expect(unhandled).not.toHaveBeenCalled()
      } finally {
        process.off('unhandledRejection', unhandled)
      }
    })
  })

  describe('login', () => {
    it('sends the browser to the provider chosen', async () => {
      mount()
      await screen.findByText('signed out')
      auth.login('idir')
      await waitFor(() => expect(manager.signinRedirect).toHaveBeenCalledOnce())
      expect(manager.signinRedirect).toHaveBeenCalledWith({
        extraQueryParams: { kc_idp_hint: 'bcgovidir' },
      })
    })

    it('logs a fixed line, never the error, when the redirect fails', async () => {
      manager.signinRedirect.mockRejectedValue(new Error(SECRET))
      mount()
      await screen.findByText('signed out')
      auth.login('bcsc')
      await waitFor(() => expect(error).toHaveBeenCalled())
      expect(error).toHaveBeenCalledExactlyOnceWith('[AuthProvider] sign-in redirect failed.')
      expect(logsTheError(error)).toBe(false)
    })
  })

  describe('logout', () => {
    const signedIn = async () => {
      ensureFreshUser.mockResolvedValue(idirUser)
      mount()
      await screen.findByText('Lee, Sam')
    }

    it('leaves state alone when the end-session redirect succeeds', async () => {
      await signedIn()
      await act(() => auth.logout())
      expect(signOut).toHaveBeenCalledOnce()
      expect(screen.getByText('Lee, Sam')).toBeInTheDocument()
      expect(assign).not.toHaveBeenCalled()
    })

    it('logs a fixed line, never the error, when the redirect fails', async () => {
      await signedIn()
      signOut.mockRejectedValue(new Error(SECRET))
      await act(() => auth.logout())
      expect(error).toHaveBeenCalledExactlyOnceWith(
        '[AuthProvider] sign-out redirect failed; clearing locally.',
      )
      expect(logsTheError(error)).toBe(false)
    })

    it('clears a signed-in user and goes home when the redirect fails', async () => {
      await signedIn()
      signOut.mockRejectedValue(new Error('no end-session endpoint'))
      await act(() => auth.logout())
      expect(manager.removeUser).toHaveBeenCalledOnce()
      expect(assign).toHaveBeenCalledWith('/')
      expect(screen.getByText('signed out')).toBeInTheDocument()
    })

    it('still clears and goes home when removing the tokens rejects', async () => {
      await signedIn()
      signOut.mockRejectedValue(new Error('no end-session endpoint'))
      manager.removeUser.mockRejectedValue(new Error('storage blocked'))
      await act(() => auth.logout())
      expect(assign).toHaveBeenCalledWith('/')
      expect(screen.getByText('signed out')).toBeInTheDocument()
    })

    it('still clears and goes home when the user manager cannot be built', async () => {
      await signedIn()
      signOut.mockRejectedValue(new Error('no end-session endpoint'))
      getUserManager.mockImplementation(() => {
        throw new Error('bad settings')
      })
      await act(() => auth.logout())
      expect(assign).toHaveBeenCalledWith('/')
      expect(screen.getByText('signed out')).toBeInTheDocument()
    })

    it('resolves even when the navigation throws', async () => {
      await signedIn()
      signOut.mockRejectedValue(new Error('no end-session endpoint'))
      assign.mockImplementation(() => {
        throw new Error('navigation blocked')
      })
      await expect(act(() => auth.logout())).resolves.toBeUndefined()
      expect(screen.getByText('signed out')).toBeInTheDocument()
    })
  })

  describe('ensureFreshToken', () => {
    it('returns the renewed access token', async () => {
      ensureFreshUser.mockResolvedValue(idirUser)
      mount()
      await screen.findByText('Lee, Sam')
      await expect(auth.ensureFreshToken()).resolves.toBe('access-token')
    })

    it('logs a fixed line, never the error, when the renewal fails', async () => {
      ensureFreshUser.mockResolvedValueOnce(idirUser)
      mount()
      await screen.findByText('Lee, Sam')
      ensureFreshUser.mockRejectedValue(new Error(SECRET))
      signOut.mockResolvedValue(undefined)
      await expect(auth.ensureFreshToken()).resolves.toBeUndefined()
      expect(warn).toHaveBeenCalledExactlyOnceWith('[AuthProvider] session expired; signing out.')
      expect(logsTheError(warn)).toBe(false)
    })

    it('resolves undefined and signs out when the renewal fails', async () => {
      ensureFreshUser.mockResolvedValueOnce(idirUser)
      mount()
      await screen.findByText('Lee, Sam')
      ensureFreshUser.mockRejectedValue(new Error('refresh refused'))
      signOut.mockRejectedValue(new Error('no end-session endpoint'))
      await expect(auth.ensureFreshToken()).resolves.toBeUndefined()
      await waitFor(() => expect(assign).toHaveBeenCalledWith('/'))
      expect(await screen.findByText('signed out')).toBeInTheDocument()
    })
  })
})
