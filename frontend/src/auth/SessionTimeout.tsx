import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from './useAuth'

// ── Timings (same policy as nr-fsp) ────────────────────────────────────
// BC Gov SSO gives the standard realm a five-minute access token and a
// thirty-minute refresh token. The refresh token is the real ceiling: once it
// has gone, "Stay logged in" cannot keep its promise. So the idle timeout sits
// five minutes under it, and the dialog is always backed by a refresh token
// that still works.
export const IDLE_TIMEOUT_MS = 25 * 60 * 1000
/** The warning opens with this much idle time left: at 20:00 idle, logout at 25:00. */
export const WARNING_BEFORE_MS = 5 * 60 * 1000
/** Below this the countdown turns red and gains a warning icon. */
const DANGER_AT_MS = 30 * 1000
// Resetting the idle clock is cheap (once a second is plenty). The token
// keepalive runs at most once a minute and is a no-op unless the access token
// is within a minute of expiry. It matters because directory searches are sent
// without the token, and five quiet minutes would otherwise leave a dead token.
const ACTIVITY_RESET_THROTTLE_MS = 1000
const KEEPALIVE_THROTTLE_MS = 60 * 1000
const ACTIVITY_EVENTS: (keyof WindowEventMap)[] = [
  'mousemove',
  'mousedown',
  'keydown',
  'scroll',
  'touchstart',
  'wheel',
]

/**
 * Set just before a timeout logout so the home page can say why the user was
 * signed out once the Keycloak round trip returns. sessionStorage lives for
 * the tab, so it survives the cross-origin redirect.
 */
export const SESSION_EXPIRED_FLAG = 'directory.sessionExpired'

/** ms → "M:SS" (289_000 → "4:49"). Never negative. */
export const formatRemaining = (ms: number): string => {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/**
 * Inactivity guard for signed-in users. Logs out after IDLE_TIMEOUT_MS with no
 * interaction, warning WARNING_BEFORE_MS beforehand with a live countdown.
 * Activity before the warning resets the clock; once the warning is open the
 * clock is frozen and the user must choose "Stay logged in" or "Log out".
 *
 * The dialog is a true alertdialog: no close button, Escape and backdrop
 * clicks do nothing, focus is trapped, and the per-second countdown writes
 * only its own text node through a ref, so the dialog never re-renders while
 * it ticks.
 *
 * Mounted once, only while signed in (see components/Layout.tsx).
 */
export default function SessionTimeout() {
  const { logout, forceRefreshSession, ensureFreshToken } = useAuth()

  const [open, setOpen] = useState(false)
  const [extended, setExtended] = useState(false)
  const openRef = useRef(false)
  const tickRef = useRef<number | null>(null)
  // The deadline is lastActivityRef + IDLE_TIMEOUT_MS.
  const lastActivityRef = useRef(0)
  const busyRef = useRef(false)

  const countdownRef = useRef<HTMLSpanElement | null>(null)
  const iconRef = useRef<HTMLSpanElement | null>(null)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const logoutBtnRef = useRef<HTMLButtonElement | null>(null)
  const stayBtnRef = useRef<HTMLButtonElement | null>(null)
  const prevFocusRef = useRef<HTMLElement | null>(null)

  const clearTick = () => {
    if (tickRef.current !== null) {
      window.clearInterval(tickRef.current)
      tickRef.current = null
    }
  }

  const paintCountdown = (remaining: number) => {
    if (!countdownRef.current) return
    countdownRef.current.textContent = formatRemaining(remaining)
    if (remaining <= DANGER_AT_MS) {
      countdownRef.current.dataset.danger = 'true'
      iconRef.current?.removeAttribute('hidden')
    }
  }

  const close = () => {
    openRef.current = false
    setOpen(false)
    prevFocusRef.current?.focus?.()
  }

  // Deadline reached: leave the flag for the home page, then sign out.
  const handleExpire = useCallback(() => {
    clearTick()
    openRef.current = false
    setOpen(false)
    try {
      sessionStorage.setItem(SESSION_EXPIRED_FLAG, '1')
    } catch {
      /* storage disabled; logout still proceeds */
    }
    void logout()
  }, [logout])

  const handleStay = useCallback(async () => {
    if (busyRef.current) return
    busyRef.current = true
    try {
      await forceRefreshSession()
      lastActivityRef.current = Date.now()
      close()
      setExtended(true)
    } catch {
      // The refresh token has already gone: a real expiry.
      handleExpire()
    } finally {
      busyRef.current = false
    }
  }, [forceRefreshSession, handleExpire])

  // A deliberate logout, so no session-expired notice.
  const handleLogout = useCallback(() => {
    clearTick()
    openRef.current = false
    void logout()
  }, [logout])

  useEffect(() => {
    if (!extended) return
    const timer = window.setTimeout(() => setExtended(false), 6000)
    return () => window.clearTimeout(timer)
  }, [extended])

  // Activity listeners plus a one-second tick. The tick recomputes from an
  // absolute origin, so laptop sleep and background-tab throttling cannot
  // stretch the timeout.
  useEffect(() => {
    // Inert under automated browsers (Playwright sets navigator.webdriver):
    // the keepalive rotates the refresh token, which would poison a token
    // shared between end-to-end specs. Real users never take this branch.
    if (typeof navigator !== 'undefined' && navigator.webdriver) return

    let lastReset = 0
    let lastKeepalive = 0

    const onActivity = () => {
      if (openRef.current) return
      const now = Date.now()
      if (now - lastReset >= ACTIVITY_RESET_THROTTLE_MS) {
        lastReset = now
        lastActivityRef.current = now
      }
      if (now - lastKeepalive >= KEEPALIVE_THROTTLE_MS) {
        lastKeepalive = now
        void ensureFreshToken()
      }
    }
    ACTIVITY_EVENTS.forEach((event) =>
      window.addEventListener(event, onActivity, { passive: true }),
    )

    const tick = () => {
      const remaining = lastActivityRef.current + IDLE_TIMEOUT_MS - Date.now()
      if (remaining <= 0) {
        handleExpire()
        return
      }
      if (remaining <= WARNING_BEFORE_MS && !openRef.current) {
        prevFocusRef.current = document.activeElement as HTMLElement | null
        openRef.current = true
        setOpen(true)
      }
      if (openRef.current) paintCountdown(remaining)
    }

    lastActivityRef.current = Date.now()
    const interval = window.setInterval(tick, 1000)
    tickRef.current = interval

    return () => {
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, onActivity))
      window.clearInterval(interval)
      tickRef.current = null
    }
  }, [handleExpire, ensureFreshToken])

  // Paint before the dialog shows (no empty flash) and move focus into it.
  useLayoutEffect(() => {
    if (!open) return
    paintCountdown(lastActivityRef.current + IDLE_TIMEOUT_MS - Date.now())
    dialogRef.current?.focus()
  }, [open])

  // Swallow Escape; Tab and Shift+Tab cycle between the two buttons.
  // While the dialog is open it is modal: Escape does nothing (only the two
  // buttons decide) and Tab cycles between them. Listening on the document,
  // in the capture phase, keeps the key handling off the non-interactive
  // dialog element and ahead of any other handler.
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        return
      }
      if (event.key !== 'Tab') return
      const first = logoutBtnRef.current
      const last = stayBtnRef.current
      if (!first || !last) return
      const active = document.activeElement
      if (event.shiftKey) {
        if (active === first || active === dialogRef.current) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [open])

  return (
    <>
      {extended && (
        <output className="fixed right-4 bottom-4 z-50 block max-w-sm rounded border-l-6 border-success bg-success-bg p-4 shadow-md">
          <span className="block font-bold">You&rsquo;re still logged in</span>
          <span className="block">Your session has been extended.</span>
        </output>
      )}
      {open &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div
              ref={dialogRef}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="session-timeout-title"
              aria-describedby="session-timeout-desc"
              tabIndex={-1}
              className="w-full max-w-lg rounded bg-white p-6 shadow-lg focus:outline-none"
            >
              <h2 id="session-timeout-title" className="mb-3 text-2xl font-bold">
                You&rsquo;re about to be logged out
              </h2>
              <div id="session-timeout-desc" className="space-y-2">
                <p>
                  For your security, you&rsquo;ll be logged out in{' '}
                  <span className="whitespace-nowrap" aria-live="polite">
                    {/* Written through a ref, so a parent re-render cannot reset it. */}
                    <span
                      ref={countdownRef}
                      data-testid="session-countdown"
                      className="font-bold tabular-nums data-[danger=true]:text-danger"
                    />
                    <span ref={iconRef} hidden aria-hidden="true" className="ml-1 text-danger">
                      &#9888;
                    </span>
                  </span>{' '}
                  unless you choose to stay logged in.
                </p>
                <p>Any unsaved changes may be lost.</p>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  ref={logoutBtnRef}
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleLogout}
                >
                  Log out
                </button>
                <button
                  ref={stayBtnRef}
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void handleStay()}
                >
                  Stay logged in
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
