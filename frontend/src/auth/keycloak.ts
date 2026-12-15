/**
 * BC Gov SSO (Keycloak, standard realm) OIDC client: Authorization Code + PKCE,
 * public client, no secret. Ported from nr-fsp (nr-fspts).
 *
 * Settings come from `env`, so the same image serves every environment.
 */
import {
  UserManager,
  WebStorageStateStore,
  type User,
  type UserManagerSettings,
} from 'oidc-client-ts'
import { bcscIdpAlias, idirIdpAlias, keycloakClientId, keycloakUrl } from '@/env'

/** Ways to sign in. Each maps to a `kc_idp_hint`, skipping Keycloak's chooser. */
export type LoginProvider = 'bcsc' | 'idir'

/**
 * The `kc_idp_hint` for each provider. An alias the realm does not know is
 * silently ignored (Keycloak shows its chooser instead), so these are worth
 * getting right: IDIR is `bcgovidir` on this integration; BC Services Card is the client id.
 */
export const idpHint = (provider: LoginProvider): string =>
  provider === 'bcsc' ? bcscIdpAlias() : idirIdpAlias()

/** Path the realm redirects back to after sign-in. */
const AUTH_CALLBACK_PATH = '/auth/callback'

/**
 * Renew the access token when it has this little life left. The realm's
 * access token lives five minutes; a minute of headroom covers a slow renewal
 * and clock skew without rotating the refresh token for no reason.
 */
export const RENEW_WHEN_SECONDS_LEFT = 60

let userManager: UserManager | null = null

const buildSettings = (): UserManagerSettings => ({
  authority: keycloakUrl(),
  client_id: keycloakClientId(),
  redirect_uri: `${window.location.origin}${AUTH_CALLBACK_PATH}`,
  post_logout_redirect_uri: `${window.location.origin}/`,
  response_type: 'code',
  scope: 'openid profile email',
  // Tokens survive a reload but not a closed tab.
  userStore: new WebStorageStateStore({ store: window.sessionStorage }),
  stateStore: new WebStorageStateStore({ store: window.sessionStorage }),
  // Renewal is driven by user activity and the idle timeout
  // (SessionTimeout.tsx), never by a background timer: an idle user must time
  // out rather than be kept alive.
  automaticSilentRenew: false,
  // Everything the UI shows is on the ID token.
  loadUserInfo: false,
})

/**
 * The shared UserManager, built on first use: `window.config` comes from a
 * separate script and must not be read at module load.
 */
export const getUserManager = (): UserManager => {
  userManager ??= new UserManager(buildSettings())
  return userManager
}

/** Whether the token is expired or close enough that it soon will be. */
export const needsRenewal = (user: Pick<User, 'expired' | 'expires_in'>): boolean => {
  if (user.expires_in === undefined) return user.expired !== false
  return user.expires_in <= RENEW_WHEN_SECONDS_LEFT
}

type Renewable = Pick<UserManager, 'getUser' | 'signinSilent'>

/**
 * The stored user, renewed only if the access token is at or near expiry.
 * Null when nobody is signed in (no renewal is attempted: with nothing stored,
 * `signinSilent` falls back to an iframe flow that cannot succeed here).
 * Cheap to call often, which is what lets the idle guard call it on activity.
 */
export const ensureFreshUser = async (manager: Renewable): Promise<User | null> => {
  const user = await manager.getUser()
  if (!user) return null
  return needsRenewal(user) ? await manager.signinSilent() : user
}

/**
 * Renews regardless of how long the access token has left. Backs "Stay logged
 * in": using the refresh token rotates it, which moves the realm's 30-minute
 * ceiling and buys the time the button promises.
 */
export const forceRenew = async (manager: Pick<UserManager, 'signinSilent'>) =>
  await manager.signinSilent()

/**
 * Siteminder's logoff endpoint: production for the production realm, test for
 * the dev and test realms.
 */
export const siteminderLogoffUrl = (realmUrl: string): string => {
  let host = ''
  try {
    host = new URL(realmUrl).host
  } catch {
    /* not a URL: treat as non-production */
  }
  return host === 'loginproxy.gov.bc.ca'
    ? 'https://logon7.gov.bc.ca/clp-cgi/logoff.cgi'
    : 'https://logontest7.gov.bc.ca/clp-cgi/logoff.cgi'
}

/**
 * Builds the chained logout URL: Siteminder first, which then returns to
 * Keycloak's end-session endpoint, which returns home.
 *
 * IDIR keeps its own Siteminder session after Keycloak's ends, so without the
 * chain the next "Log in" walks straight back in without a password prompt
 * (sso-docs, best-practices/dos-donts.md, "SiteMinder (IDIR / IDIR - MFA) -
 * Chained Logout"). It runs for every user; `retnow=1` makes it a no-op for
 * BC Services Card. Same approach as nr-fsp.
 *
 * The Keycloak URL is encoded once, so its own `?` and `&` reach Keycloak
 * rather than being read as Siteminder parameters.
 */
export const chainedLogoutUrl = (
  endSessionEndpoint: string,
  settings: { authority: string; client_id: string; post_logout_redirect_uri?: string },
  idToken?: string,
): string => {
  const keycloakLogout = new URL(endSessionEndpoint)
  keycloakLogout.searchParams.set('client_id', settings.client_id)
  if (settings.post_logout_redirect_uri) {
    keycloakLogout.searchParams.set('post_logout_redirect_uri', settings.post_logout_redirect_uri)
  }
  if (idToken) keycloakLogout.searchParams.set('id_token_hint', idToken)
  return `${siteminderLogoffUrl(settings.authority)}?retnow=1&returl=${encodeURIComponent(
    keycloakLogout.toString(),
  )}`
}

/**
 * Signs out of Siteminder, then Keycloak, then lands on the home page.
 *
 * The ID token is read before the stored user is removed, so Keycloak gets an
 * `id_token_hint` it can tie to the session. Throws if the realm's metadata
 * cannot be loaded; the caller then clears this tab's tokens and goes home.
 */
export const signOut = async (): Promise<void> => {
  const manager = getUserManager()
  const endSession = await manager.metadataService.getEndSessionEndpoint()
  if (!endSession) throw new Error('The realm publishes no end-session endpoint.')
  const user = await manager.getUser()
  const url = chainedLogoutUrl(endSession, manager.settings, user?.id_token)
  await manager.removeUser()
  window.location.assign(url)
}

/**
 * Seconds a stored token must still have for getStoredAccessToken to use it:
 * enough to reach the API, which refuses an expired token rather than
 * treating the request as public.
 */
export const STORED_TOKEN_MIN_SECONDS = 10

/** The user's access token if it has time left; never renews. */
export const storedAccessToken = (
  user: Pick<User, 'access_token' | 'expired' | 'expires_in'> | null,
): string | undefined => {
  if (!user || user.expired !== false || user.expires_in === undefined) return undefined
  return user.expires_in > STORED_TOKEN_MIN_SECONDS ? user.access_token : undefined
}

/**
 * The stored access token, without renewing it: for frequent calls to
 * endpoints that serve everyone (search), which must not start a renewal of
 * their own. AuthProvider keeps the stored token fresh while someone is active.
 */
export const getStoredAccessToken = async (): Promise<string | undefined> => {
  try {
    return storedAccessToken(await getUserManager().getUser())
  } catch {
    return undefined
  }
}

/** A usable access token for an API call, renewed first if near expiry. */
export const getFreshAccessToken = async (): Promise<string | undefined> => {
  try {
    return (await ensureFreshUser(getUserManager()))?.access_token
  } catch {
    return undefined
  }
}
