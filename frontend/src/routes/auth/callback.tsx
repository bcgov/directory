import { useEffect, useRef } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useAuth } from '@/auth/useAuth'

/**
 * Where Keycloak returns the browser after sign-in. Completes the code
 * exchange, then replaces the URL (the spent code must not stay in history)
 * with a real navigation home.
 */
function AuthCallback() {
  const { completeLogin } = useAuth()
  // StrictMode runs effects twice in development; the code is single-use.
  const startedRef = useRef(false)

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    const run = async () => {
      try {
        await completeLogin()
      } catch (error) {
        console.error('[AuthCallback] sign-in could not be completed:', error)
      }
      window.location.replace('/')
    }
    void run()
  }, [completeLogin])

  return (
    <p role="status" className="py-12 text-center">
      Signing you in&hellip;
    </p>
  )
}

export const Route = createFileRoute('/auth/callback')({
  component: AuthCallback,
})
