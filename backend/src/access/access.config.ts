import { z } from '@directory/shared'

/**
 * Lookup limits and monitoring thresholds (docs/audit-and-security.md: AD-1 to
 * AD-4, and the public limits of ADR 0022). Each has a default here; an environment variable replaces it. An
 * unset or empty variable means the default, so a template can pass '' for
 * "not overridden". Invalid values stop the backend at start-up (ADR 0010).
 */
export interface AccessConfig {
  /** Lookups per SSO session before the user must sign out and in again. */
  sessionLookupLimit: number
  /** Alert when a user's lookups in a rolling hour reach this. */
  alertLookupsPerHour: number
  /** Alert when a user's lookups in a rolling 24 hours reach this. */
  alertLookupsPerDay: number
  /** Revoke (recorded only, until revocation is built) at this many lookups in 24 hours. */
  revokeLookupsPerDay: number
  /** Revoke (recorded only, until revocation is built) at this many lookups in 7 days. */
  revokeLookupsPerWeek: number
  /** Searches and profile views per public (not signed-in) session (ADR 0022). */
  publicSessionLookupLimit: number
  /** New public sessions one client address may start in an hour. */
  publicClientSessionsPerHour: number
  /** Audited public requests one client address may make in an hour. */
  publicClientRequestsPerHour: number
}

export const ACCESS_CONFIG = Symbol('ACCESS_CONFIG')

export const ACCESS_DEFAULTS: Readonly<AccessConfig> = Object.freeze({
  sessionLookupLimit: 20,
  alertLookupsPerHour: 20,
  alertLookupsPerDay: 50,
  revokeLookupsPerDay: 150,
  revokeLookupsPerWeek: 500,
  // The same as a signed-in (IDIR or BC Services Card) session.
  publicSessionLookupLimit: 20,
  publicClientSessionsPerHour: 30,
  // High, because many people can share one address (an office, a mobile carrier).
  publicClientRequestsPerHour: 1000,
})

export const ACCESS_VARIABLES: Readonly<Record<keyof AccessConfig, string>> = Object.freeze({
  sessionLookupLimit: 'ACCESS_SESSION_LOOKUP_LIMIT',
  alertLookupsPerHour: 'ACCESS_ALERT_LOOKUPS_PER_HOUR',
  alertLookupsPerDay: 'ACCESS_ALERT_LOOKUPS_PER_DAY',
  revokeLookupsPerDay: 'ACCESS_REVOKE_LOOKUPS_PER_DAY',
  revokeLookupsPerWeek: 'ACCESS_REVOKE_LOOKUPS_PER_WEEK',
  publicSessionLookupLimit: 'ACCESS_PUBLIC_SESSION_LOOKUP_LIMIT',
  publicClientSessionsPerHour: 'ACCESS_PUBLIC_CLIENT_SESSIONS_PER_HOUR',
  publicClientRequestsPerHour: 'ACCESS_PUBLIC_CLIENT_REQUESTS_PER_HOUR',
})

const positiveWholeNumber = z
  .string()
  .regex(/^[1-9]\d{0,8}$/)
  .transform(Number)

export function loadAccessConfig(env: NodeJS.ProcessEnv = process.env): AccessConfig {
  const config: AccessConfig = { ...ACCESS_DEFAULTS }
  for (const key of Object.keys(ACCESS_VARIABLES) as (keyof AccessConfig)[]) {
    const name = ACCESS_VARIABLES[key]
    const raw = env[name]?.trim()
    if (!raw) continue
    const parsed = positiveWholeNumber.safeParse(raw)
    if (!parsed.success) throw new Error(`${name} must be a positive whole number.`)
    config[key] = parsed.data
  }

  const v = ACCESS_VARIABLES
  const problems = [
    config.alertLookupsPerHour > config.alertLookupsPerDay &&
      `${v.alertLookupsPerHour} must not be more than ${v.alertLookupsPerDay}.`,
    config.alertLookupsPerDay >= config.revokeLookupsPerDay &&
      `${v.alertLookupsPerDay} must be less than ${v.revokeLookupsPerDay}.`,
    config.revokeLookupsPerDay > config.revokeLookupsPerWeek &&
      `${v.revokeLookupsPerDay} must not be more than ${v.revokeLookupsPerWeek}.`,
  ].filter(Boolean)
  if (problems.length) throw new Error(problems.join(' '))
  return config
}
