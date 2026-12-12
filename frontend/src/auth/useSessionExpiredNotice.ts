import { useEffect, useState } from 'react'
import { SESSION_EXPIRED_FLAG } from './SessionTimeout'

/**
 * Reads, and clears, the flag SessionTimeout leaves before an inactivity
 * logout, so the notice shows once after the Keycloak round trip.
 */
export const useSessionExpiredNotice = () => {
  const [expired] = useState(() => {
    try {
      return sessionStorage.getItem(SESSION_EXPIRED_FLAG) === '1'
    } catch {
      return false
    }
  })
  useEffect(() => {
    try {
      sessionStorage.removeItem(SESSION_EXPIRED_FLAG)
    } catch {
      /* storage disabled */
    }
  }, [])
  return expired
}
