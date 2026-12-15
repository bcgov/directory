import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { Logger } from '@nestjs/common'

/**
 * Keys and cookie format for public (not signed-in) sessions (ADR 0022).
 *
 * The cookie holds `<session key>.<signature>`: 16 random bytes and an
 * HMAC-SHA256 of them, both base64url. The signature stops a client from
 * inventing session keys; the database row is what makes a session real.
 *
 * The client address is never stored. `clientHash` is an HMAC of it under a
 * key derived from the secret and the UTC date, so hashes can't be linked
 * across days. It is pseudonymous, not anonymous: anyone with the secret can
 * recompute a given address's hash for a given day.
 */
export const PUBLIC_SESSION_COOKIE = '__Host-dir_ps'

export const PUBLIC_SESSION_SECRET_VARIABLE = 'PUBLIC_SESSION_SECRET'

export const PUBLIC_SESSION_KEYS = Symbol('PUBLIC_SESSION_KEYS')

const MIN_SECRET_LENGTH = 32

const hmac = (key: Buffer | string, data: string): Buffer =>
  createHmac('sha256', key).update(data).digest()

export class PublicSessionKeys {
  private readonly cookieKey: Buffer
  private dayKey?: { day: string; key: Buffer }

  constructor(private readonly secret: string) {
    if (secret.length < MIN_SECRET_LENGTH) {
      throw new Error(
        `${PUBLIC_SESSION_SECRET_VARIABLE} must be at least ${MIN_SECRET_LENGTH} characters.`,
      )
    }
    this.cookieKey = hmac(secret, 'public-session-cookie')
  }

  /** A new random session key and the cookie value that carries it. */
  newSession(): { sessionKey: string; cookieValue: string } {
    const sessionKey = randomBytes(16).toString('base64url')
    return { sessionKey, cookieValue: `${sessionKey}.${this.sign(sessionKey)}` }
  }

  /** The session key from a cookie value, or undefined if it is malformed or the signature is wrong. */
  sessionKeyOf(cookieValue: string | undefined): string | undefined {
    const match = cookieValue?.match(/^([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/)
    if (!match) return undefined
    const [, sessionKey, signature] = match as unknown as [string, string, string]
    const expected = Buffer.from(this.sign(sessionKey))
    const given = Buffer.from(signature)
    return expected.length === given.length && timingSafeEqual(expected, given)
      ? sessionKey
      : undefined
  }

  /** The keyed hash of a client address, under today's (UTC) key. */
  clientHash(address: string, now: Date = new Date()): string {
    const day = now.toISOString().slice(0, 10)
    if (this.dayKey?.day !== day) {
      this.dayKey = { day, key: hmac(this.secret, `public-client:${day}`) }
    }
    return hmac(this.dayKey.key, address).toString('base64url')
  }

  private sign(sessionKey: string): string {
    return hmac(this.cookieKey, sessionKey).toString('base64url')
  }
}

/**
 * Loads the signing secret (ADR 0010). Required in production, where
 * common/openshift.init.yml generates it once per environment. Elsewhere an
 * unset secret is replaced by a random one per process, so local runs and
 * tests need no setup; public sessions then end when the process restarts.
 */
export function loadPublicSessionKeys(env: NodeJS.ProcessEnv = process.env): PublicSessionKeys {
  const secret = env[PUBLIC_SESSION_SECRET_VARIABLE]?.trim()
  if (secret) return new PublicSessionKeys(secret)
  if (env.NODE_ENV === 'production') {
    throw new Error(`${PUBLIC_SESSION_SECRET_VARIABLE} is required in production.`)
  }
  const accessLogger = new Logger('ACCESS')
  accessLogger.warn(
    `${PUBLIC_SESSION_SECRET_VARIABLE} is not set; using a random secret for this process.`,
  )
  return new PublicSessionKeys(randomBytes(32).toString('base64url'))
}

/** Reads one cookie from a Cookie header, without a cookie-parsing dependency. */
export function cookieFrom(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined
  for (const part of header.split(';')) {
    const separator = part.indexOf('=')
    if (separator > 0 && part.slice(0, separator).trim() === name) {
      return part.slice(separator + 1).trim()
    }
  }
  return undefined
}
