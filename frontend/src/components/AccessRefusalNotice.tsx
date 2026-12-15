import type { AccessRefusalCode } from '@directory/shared'
import { useAuth } from '@/auth/useAuth'
import {
  referenceLabel,
  refusalCopy,
  signInLiftsRefusal,
  signInWithBcsc,
  signInWithIdir,
  signOutToContinue,
} from '@/content/accessLimits'

type Props = { code: AccessRefusalCode; requestId: string }

/**
 * Explains why the API refused a request, and offers the way on.
 * - Signed in, at the session limit: sign out. Only a new SSO session resets
 *   the count; signing in while the old one lives brings back the same `sid`.
 * - Signed out, at a public limit: sign in (ADR 0022).
 */
export default function AccessRefusalNotice({ code, requestId }: Readonly<Props>) {
  const { isLoggedIn, login, logout } = useAuth()
  const { heading, body } = refusalCopy(code, isLoggedIn)
  return (
    <div className="callout callout-warn" role="alert">
      <h1 className="m-0 text-lg font-bold">{heading}</h1>
      <p className="my-1">{body}</p>
      {isLoggedIn && code === 'LIMIT_REACHED' && (
        <button type="button" className="btn btn-primary my-2" onClick={() => void logout()}>
          {signOutToContinue}
        </button>
      )}
      {!isLoggedIn && signInLiftsRefusal(code) && (
        <div className="my-2 flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={() => login('bcsc')}>
            {signInWithBcsc}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => login('idir')}>
            {signInWithIdir}
          </button>
        </div>
      )}
      <p className="my-1 text-sm">{referenceLabel(requestId)}</p>
    </div>
  )
}
