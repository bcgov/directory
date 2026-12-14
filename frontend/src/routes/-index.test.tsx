import { RouterProvider, createMemoryHistory, createRouter } from '@tanstack/react-router'
import { program, resultsPage } from '@/test/programs'
import { fakeAuth, withAuth } from '@/test/authContext'
import { render, screen, userEvent, waitFor } from '@/test-utils'
import { routeTree } from '@/routeTree.gen'
import { searchDirectory } from '@/services/search'

vi.mock('@/services/search', () => ({ searchDirectory: vi.fn() }))

const renderAt = async (url: string) => {
  const history = createMemoryHistory({ initialEntries: [url] })
  const router = createRouter({ routeTree, history })
  render(<RouterProvider router={router} />, { wrapper: withAuth(fakeAuth()) })
  await screen.findByRole('heading', { level: 1 })
  return { router, history }
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  vi.mocked(searchDirectory).mockReset()
  vi.mocked(searchDirectory).mockResolvedValue(resultsPage({ count: 10, total: 23 }))
})

describe('the Find a Contact route', () => {
  it('shows the default view and makes no request when the URL has no search', async () => {
    await renderAt('/')
    expect(searchDirectory).not.toHaveBeenCalled()
    expect(screen.getByText('Not sure who to contact?')).toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })

  it('reads q and page from the URL', async () => {
    vi.mocked(searchDirectory).mockResolvedValue(resultsPage({ count: 3, total: 23, page: 3 }))
    await renderAt('/?q=fire&page=3')
    expect(searchDirectory).toHaveBeenCalledWith({ q: 'fire', page: 3 })
    expect(screen.getByRole('searchbox')).toHaveValue('fire')
  })

  it.each(['/?q=811', '/?q=%22811%22'])('searches for a numeric direct link %s', async (url) => {
    await renderAt(url)
    expect(searchDirectory).toHaveBeenCalledWith({ q: '811', page: 1 })
    expect(screen.getByRole('searchbox')).toHaveValue('811')
  })

  it.each(['/?page=abc', '/?page=0', '/?page=1001', '/?q=%20'])(
    'falls back to the default view for %s',
    async (url) => {
      await renderAt(url)
      expect(searchDirectory).not.toHaveBeenCalled()
      expect(screen.getByText('Not sure who to contact?')).toBeInTheDocument()
    },
  )

  it('puts the page in the URL, keeps q while paging, and Back returns to the page before', async () => {
    const { router, history } = await renderAt('/?q=fire')

    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(searchDirectory).toHaveBeenLastCalledWith({ q: 'fire', page: 2 }))
    expect(router.state.location.search).toEqual({ q: 'fire', page: 2 })

    history.back()
    await waitFor(() => expect(searchDirectory).toHaveBeenLastCalledWith({ q: 'fire', page: 1 }))
    expect(router.state.location.search).toEqual({ q: 'fire' })
  })

  it('waits for fresh results on Back instead of showing the cached page', async () => {
    const pageTwo = {
      ...resultsPage({ count: 0, total: 23, page: 2 }),
      items: [program({ name: 'Page two' })],
    }
    vi.mocked(searchDirectory).mockResolvedValueOnce(resultsPage({ count: 10, total: 23 }))
    vi.mocked(searchDirectory).mockResolvedValueOnce(pageTwo)
    const { history } = await renderAt('/?q=fire')
    expect(screen.getByRole('article', { name: 'Program 1' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('article', { name: 'Page two' })).toBeInTheDocument()

    let finish!: () => void
    vi.mocked(searchDirectory).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ ...pageTwo, page: 1, items: [program({ name: 'Fresh' })] })
        }),
    )
    history.back()
    await waitFor(() => expect(searchDirectory).toHaveBeenCalledTimes(3))
    expect(screen.queryByRole('article', { name: 'Program 1' })).not.toBeInTheDocument()

    finish()
    expect(await screen.findByRole('article', { name: 'Fresh' })).toBeInTheDocument()
  })

  it('goes back to page 1 when the search changes', async () => {
    vi.mocked(searchDirectory).mockResolvedValue(resultsPage({ count: 3, total: 23, page: 3 }))
    const { router } = await renderAt('/?q=fire&page=3')

    const box = screen.getByRole('searchbox')
    await userEvent.click(box)
    await userEvent.keyboard('{Control>}a{/Control}flood{Enter}')
    await waitFor(() => expect(searchDirectory).toHaveBeenLastCalledWith({ q: 'flood', page: 1 }))
    expect(router.state.location.search).toEqual({ q: 'flood' })
  })

  it('drops q from the URL when the search box is cleared', async () => {
    const { router } = await renderAt('/?q=fire&page=2')
    await userEvent.clear(screen.getByRole('searchbox'))
    expect(await screen.findByText('Not sure who to contact?')).toBeInTheDocument()
    expect(router.state.location.search).toEqual({})
    expect(searchDirectory).toHaveBeenCalledTimes(1)
  })

  it('keeps focus in the search box when it is cleared', async () => {
    await renderAt('/?q=fire')
    const box = screen.getByRole('searchbox')
    await userEvent.clear(box)
    expect(await screen.findByText('Not sure who to contact?')).toBeInTheDocument()
    expect(screen.getByRole('searchbox')).toBe(box)
    expect(box).toHaveFocus()
    await userEvent.keyboard('flood')
    expect(box).toHaveValue('flood')
  })

  it('follows the URL when Back changes the search', async () => {
    const { history } = await renderAt('/?q=fire')
    const box = screen.getByRole('searchbox')
    await userEvent.click(box)
    await userEvent.keyboard('{Control>}a{/Control}flood{Enter}')
    await waitFor(() => expect(searchDirectory).toHaveBeenLastCalledWith({ q: 'flood', page: 1 }))
    expect(box).toHaveValue('flood')

    history.back()
    await waitFor(() => expect(box).toHaveValue('fire'))
  })

  it('does not bring back a search that was cleared while its results were loading', async () => {
    const { router } = await renderAt('/')
    let finish!: () => void
    vi.mocked(searchDirectory).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve(resultsPage({ count: 3, total: 3 }))
        }),
    )
    const box = screen.getByRole('searchbox')
    await userEvent.type(box, 'fire{Enter}')
    await waitFor(() => expect(searchDirectory).toHaveBeenCalledTimes(1))

    await userEvent.clear(box)
    finish()

    await waitFor(() => expect(router.state.location.search).toEqual({}))
    await waitFor(() => expect(router.state.status).toBe('idle'))
    expect(box).toHaveValue('')
    expect(screen.getByText('Not sure who to contact?')).toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })

  it('shows the error inside the layout when the search fails', async () => {
    vi.mocked(searchDirectory).mockRejectedValue(new Error('boom'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const history = createMemoryHistory({ initialEntries: ['/?q=fire'] })
    const auth = fakeAuth({
      isLoggedIn: true,
      user: { userId: 'u', displayName: 'Jane Doe', identityProvider: 'IDIR', roles: [] },
    })
    render(<RouterProvider router={createRouter({ routeTree, history })} />, {
      wrapper: withAuth(auth),
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
    expect(screen.getByRole('img', { name: 'Government of British Columbia' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Directory sections' })).toBeInTheDocument()
    expect(screen.getByTestId('signed-in-user')).toHaveTextContent('Jane Doe')
  })
})
