import { act, fireEvent, render, screen } from '@/test-utils'
import { fakeAuth, withAuth } from '@/test/authContext'
import SessionTimeout, {
  formatRemaining,
  IDLE_TIMEOUT_MS,
  SESSION_EXPIRED_FLAG,
  WARNING_BEFORE_MS,
} from './SessionTimeout'

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })

describe('formatRemaining', () => {
  it.each([
    [289_000, '4:49'],
    [5 * 60 * 1000, '5:00'],
    [500, '0:01'],
    [-10, '0:00'],
  ])('%d -> %s', (ms, text) => expect(formatRemaining(ms)).toBe(text))
})

describe('SessionTimeout', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const renderGuard = () => {
    const auth = fakeAuth({ isLoggedIn: true })
    render(<SessionTimeout />, { wrapper: withAuth(auth) })
    return auth
  }

  it('warns five minutes before the idle timeout, with a countdown', () => {
    renderGuard()
    advance(IDLE_TIMEOUT_MS - WARNING_BEFORE_MS - 2000)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    advance(3000)
    expect(screen.getByRole('alertdialog')).toHaveAccessibleName('You’re about to be logged out')
    expect(screen.getByTestId('session-countdown')).toHaveTextContent(/^4:5\d$/)
  })

  it('activity before the warning resets the clock', () => {
    renderGuard()
    advance(IDLE_TIMEOUT_MS - WARNING_BEFORE_MS - 5000)
    fireEvent.keyDown(window, { key: 'a' })
    advance(10_000)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('Escape does not dismiss the warning', () => {
    renderGuard()
    advance(IDLE_TIMEOUT_MS - WARNING_BEFORE_MS + 1000)
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })

  it('"Stay logged in" renews the session and closes the warning', async () => {
    const auth = renderGuard()
    advance(IDLE_TIMEOUT_MS - WARNING_BEFORE_MS + 1000)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Stay logged in' }))
    })
    expect(auth.forceRefreshSession).toHaveBeenCalledOnce()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Your session has been extended.')
  })

  it('"Log out" signs out without the expired notice', () => {
    const auth = renderGuard()
    advance(IDLE_TIMEOUT_MS - WARNING_BEFORE_MS + 1000)
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
    expect(auth.logout).toHaveBeenCalledOnce()
    expect(sessionStorage.getItem(SESSION_EXPIRED_FLAG)).toBeNull()
  })

  it('logs out at the deadline and leaves the expired notice flag', () => {
    const auth = renderGuard()
    advance(IDLE_TIMEOUT_MS + 1000)
    expect(auth.logout).toHaveBeenCalledOnce()
    expect(sessionStorage.getItem(SESSION_EXPIRED_FLAG)).toBe('1')
  })
})
