import type { AccessRefusalCode } from '@directory/shared'

// DRAFT wording for UX review (docs/audit-and-security.md, Frontend messaging).
// Don't change approved wording without UX. Never state the limits: the
// numbers would help an automated harvester stay just under them.

export interface RefusalCopy {
  heading: string
  body: string
}

const tooManyFromConnection = 'Too many searches from your internet connection'

/** Wording for someone signed in (ADR 0021). */
const signedIn: Record<AccessRefusalCode, RefusalCopy> = {
  LIMIT_REACHED: {
    heading: 'Sign in again to keep looking people up',
    body: "You've viewed the most profiles allowed in one session. Sign out, then sign in again to continue.",
  },
  CLIENT_LIMIT_REACHED: {
    heading: tooManyFromConnection,
    body: "We've had a lot of searches from your internet connection. Please try again later.",
  },
  REVOKED: {
    heading: 'Your access to the employee directory is paused',
    // The contact for reviews is to be decided (docs/audit-and-security.md, Open questions).
    body: 'We paused your access because of unusual activity. To ask for a review, contact the directory team.',
  },
  DIRECTORY_SUSPENDED: {
    heading: 'The employee directory is unavailable',
    body: 'The employee directory is temporarily unavailable. Please try again later.',
  },
}

/** Wording for someone not signed in (ADR 0022); signing in lifts the public limits. */
const signedOut: Record<AccessRefusalCode, RefusalCopy> = {
  ...signedIn,
  LIMIT_REACHED: {
    heading: 'Sign in to keep searching',
    body: "You've done the most searches allowed without signing in. Sign in to continue.",
  },
  CLIENT_LIMIT_REACHED: {
    heading: tooManyFromConnection,
    body: "We've had a lot of searches from your internet connection. Try again later, or sign in to continue.",
  },
}

export const refusalCopy = (code: AccessRefusalCode, isLoggedIn: boolean): RefusalCopy =>
  (isLoggedIn ? signedIn : signedOut)[code]

/** Refusals that signing in gets past, for someone signed out. */
export const signInLiftsRefusal = (code: AccessRefusalCode): boolean =>
  code === 'LIMIT_REACHED' || code === 'CLIENT_LIMIT_REACHED'

export const signOutToContinue = 'Sign out'
// Same labels as the header's login menu.
export const signInWithBcsc = 'Log in with BC Services Card app'
export const signInWithIdir = 'Government employee (IDIR)'
export const referenceLabel = (requestId: string) => `Reference: ${requestId}`
