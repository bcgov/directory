import type { ReactNode } from 'react'
import { vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/auth/AuthContext'

export const fakeAuth = (overrides: Partial<AuthContextValue> = {}): AuthContextValue => ({
  user: undefined,
  isLoggedIn: false,
  isLoading: false,
  login: vi.fn(),
  logout: vi.fn(() => Promise.resolve()),
  ensureFreshToken: vi.fn(() => Promise.resolve<string | undefined>('token')),
  forceRefreshSession: vi.fn(() => Promise.resolve()),
  completeLogin: vi.fn(() => Promise.resolve()),
  ...overrides,
})

export const withAuth =
  (value: AuthContextValue) =>
  ({ children }: { children: ReactNode }) => <AuthContext value={value}>{children}</AuthContext>
