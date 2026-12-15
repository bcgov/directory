import { render, screen, userEvent } from '@/test-utils'
import { fakeAuth, withAuth } from '@/test/authContext'
import { AccessRefusedError } from '@/services/apiFetch'
import RouteError from './RouteError'
import AccessRefusalNotice from './AccessRefusalNotice'

const requestId = '0b6f3c2e-8f1a-4d2b-9c3e-5a6b7c8d9e0f'

describe('AccessRefusalNotice', () => {
  it('at the session limit, explains it and offers sign-out', async () => {
    const auth = fakeAuth({ isLoggedIn: true })
    render(<AccessRefusalNotice code="LIMIT_REACHED" requestId={requestId} />, {
      wrapper: withAuth(auth),
    })
    expect(screen.getByRole('alert')).toHaveTextContent('Sign in again to keep looking people up')
    expect(screen.getByText(`Reference: ${requestId}`)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(auth.logout).toHaveBeenCalledOnce()
  })

  it('never states a number', () => {
    render(<AccessRefusalNotice code="LIMIT_REACHED" requestId={requestId} />, {
      wrapper: withAuth(fakeAuth({ isLoggedIn: true })),
    })
    const text = screen.getByRole('alert').textContent?.replace(requestId, '') ?? ''
    expect(text).not.toMatch(/\d/)
  })

  it.each(['REVOKED', 'DIRECTORY_SUSPENDED', 'CLIENT_LIMIT_REACHED'] as const)(
    'offers no sign-out or sign-in for %s',
    (code) => {
      render(<AccessRefusalNotice code={code} requestId={requestId} />, {
        wrapper: withAuth(fakeAuth({ isLoggedIn: true })),
      })
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    },
  )
})

describe('AccessRefusalNotice, signed out (ADR 0022)', () => {
  it.each([
    ['LIMIT_REACHED', 'Sign in to keep searching'],
    ['CLIENT_LIMIT_REACHED', 'Too many searches from your internet connection'],
  ] as const)('for %s, explains it and offers both sign-ins', async (code, heading) => {
    const auth = fakeAuth({ isLoggedIn: false })
    render(<AccessRefusalNotice code={code} requestId={requestId} />, { wrapper: withAuth(auth) })
    expect(screen.getByRole('alert')).toHaveTextContent(heading)
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Log in with BC Services Card app' }))
    await userEvent.click(screen.getByRole('button', { name: 'Government employee (IDIR)' }))
    expect(auth.login).toHaveBeenNthCalledWith(1, 'bcsc')
    expect(auth.login).toHaveBeenNthCalledWith(2, 'idir')
  })

  it('never states a number', () => {
    render(<AccessRefusalNotice code="LIMIT_REACHED" requestId={requestId} />, {
      wrapper: withAuth(fakeAuth()),
    })
    const text = screen.getByRole('alert').textContent?.replace(requestId, '') ?? ''
    expect(text).not.toMatch(/\d/)
  })

  it('offers no sign-in for a suspended directory', () => {
    render(<AccessRefusalNotice code="DIRECTORY_SUSPENDED" requestId={requestId} />, {
      wrapper: withAuth(fakeAuth()),
    })
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('RouteError', () => {
  it('shows the refusal notice for an AccessRefusedError', () => {
    render(<RouteError error={new AccessRefusedError(429, 'LIMIT_REACHED', requestId)} />, {
      wrapper: withAuth(fakeAuth({ isLoggedIn: true })),
    })
    expect(screen.getByRole('alert')).toHaveTextContent('Sign in again to keep looking people up')
  })

  it('shows the generic message for anything else', () => {
    render(<RouteError error={new Error('boom')} />, { wrapper: withAuth(fakeAuth()) })
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
    expect(screen.getByRole('alert')).not.toHaveTextContent('boom')
  })
})
