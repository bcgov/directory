import { render, screen, userEvent } from '@/test-utils'
import { fakeAuth, withAuth } from '@/test/authContext'
import LoginMenu from './LoginMenu'

describe('LoginMenu', () => {
  it('offers BC Services Card and IDIR when signed out', async () => {
    const auth = fakeAuth()
    render(<LoginMenu />, { wrapper: withAuth(auth) })

    const toggle = screen.getByRole('button', { name: 'Log in' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Log in with BC Services Card app' }))
    expect(auth.login).toHaveBeenCalledWith('bcsc')
    await userEvent.click(screen.getByRole('button', { name: 'Government employee (IDIR)' }))
    expect(auth.login).toHaveBeenCalledWith('idir')
  })

  it('closes on Escape', async () => {
    render(<LoginMenu />, { wrapper: withAuth(fakeAuth()) })
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('button', { name: /BC Services Card/ })).not.toBeInTheDocument()
  })

  it('shows the user and a logout button when signed in', async () => {
    const auth = fakeAuth({
      isLoggedIn: true,
      user: { userId: 'u', displayName: 'Jane Doe', identityProvider: 'IDIR', roles: [] },
    })
    render(<LoginMenu />, { wrapper: withAuth(auth) })
    expect(screen.getByTestId('signed-in-user')).toHaveTextContent('Jane Doe')
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))
    expect(auth.logout).toHaveBeenCalledOnce()
  })

  it('renders nothing while the session is being restored', () => {
    const { container } = render(<LoginMenu />, {
      wrapper: withAuth(fakeAuth({ isLoading: true })),
    })
    expect(container).toBeEmptyDOMElement()
  })
})
