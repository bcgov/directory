import type { ReactNode } from 'react'
import { vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/auth/AuthContext'

export const fakeAuth = (overrides: Partial<AuthContextValue> = {}): AuthContextValue => ({
  user: undefined,
  isLoggedIn: false,
  isLoading: false,
  login: vi.fn(),
  logout: vi.fn(async () => undefined),
  ensureFreshToken: vi.fn(async () => 'token'),
  forceRefreshSession: vi.fn(async () => undefined),
  completeLogin: vi.fn(async () => undefined),
  ...overrides,
})

export const withAuth =
  (value: AuthContextValue) =>
  ({ children }: { children: ReactNode }) => <AuthContext value={value}>{children}</AuthContext>
