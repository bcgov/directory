import { useEffect, useId, useRef, useState } from 'react'
import { useAuth } from '@/auth/useAuth'

/**
 * Header sign-in control. Signed out: a "Log in" disclosure offering BC
 * Services Card (the public) and IDIR (government employees). Signed in: the
 * user's name and "Log out".
 */
export default function LoginMenu() {
  const { user, isLoading, login, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (isLoading) return null

  if (user) {
    return (
      <div className="flex items-center gap-3">
        <span className="hidden text-sm sm:inline" data-testid="signed-in-user">
          {user.displayName || 'Signed in'}
        </span>
        <button type="button" className="btn btn-secondary" onClick={() => void logout()}>
          Log out
        </button>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        className="btn btn-secondary"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        Log in
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute right-0 z-20 mt-2 flex w-72 flex-col gap-2 rounded border border-border bg-white p-4 shadow-lg"
        >
          <button type="button" className="btn btn-primary" onClick={() => login('bcsc')}>
            Log in with BC Services Card app
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => login('idir')}>
            Government employee (IDIR)
          </button>
          <p className="hint mt-1">
            Don&rsquo;t have a BC Services Card? Call Service BC and we&rsquo;ll connect you.
          </p>
        </div>
      )}
    </div>
  )
}
