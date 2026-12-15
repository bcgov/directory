import { RouterProvider, createMemoryHistory, createRouter } from '@tanstack/react-router'
import { AccessRefusedError } from '@/services/apiFetch'
import { fakeAuth, withAuth } from '@/test/authContext'
import { ministryList } from '@/test/ministries'
import { render, screen, within } from '@/test-utils'
import { routeTree } from '@/routeTree.gen'
import { listMinistries } from '@/services/ministries'

vi.mock('@/services/ministries', () => ({ listMinistries: vi.fn(), getMinistry: vi.fn() }))

const renderBrowse = async () => {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ['/browse-ministries'] }),
  })
  render(<RouterProvider router={router} />, { wrapper: withAuth(fakeAuth()) })
  await screen.findByRole('navigation', { name: 'Directory sections' })
  return router
}

beforeEach(() => {
  vi.mocked(listMinistries).mockReset()
  vi.mocked(listMinistries).mockResolvedValue(ministryList())
})

describe('the Browse ministries route', () => {
  it('lists every ministry under its group, the Office of the Premier first', async () => {
    await renderBrowse()
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Browse ministries' }),
    ).toBeVisible()
    expect(
      screen.getByText(
        "See how the B.C. government is organized and find each ministry's leadership and contacts.",
      ),
    ).toBeVisible()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Office of the Premier',
      'Ministries',
    ])
    const premier = screen.getByRole('region', { name: 'Office of the Premier' })
    expect(within(premier).getAllByRole('article')).toHaveLength(1)
    const ministries = screen.getByRole('region', { name: 'Ministries' })
    expect(
      within(ministries)
        .getAllByRole('article')
        .map((card) => card.querySelector('h3')?.textContent),
    ).toEqual(['Ministry of Agriculture', 'Ministry of Forests'])
  })

  it('links each card to its ministry page', async () => {
    await renderBrowse()
    expect(await screen.findByRole('link', { name: 'Ministry of Forests' })).toHaveAttribute(
      'href',
      '/browse-ministries/7e2c9a14-6d3b-4f85-b1a0-3c5e7d9f1a24',
    )
  })

  it('shows the leader and deputy on each card, and leaves out a missing leader', async () => {
    await renderBrowse()
    const agriculture = await screen.findByRole('article', { name: 'Ministry of Agriculture' })
    expect(within(agriculture).getByText('Minister: Yarrow Imaginary')).toBeVisible()
    expect(within(agriculture).getByText('Deputy: Tatum Sample')).toBeVisible()
    const premier = screen.getByRole('article', { name: 'Office of the Premier' })
    expect(within(premier).getByText('Premier: Pat Example')).toBeVisible()
    const forests = screen.getByRole('article', { name: 'Ministry of Forests' })
    expect(within(forests).queryByText(/^Minister:/)).not.toBeInTheDocument()
  })

  it('reads the list once', async () => {
    await renderBrowse()
    await screen.findByRole('heading', { level: 1, name: 'Browse ministries' })
    expect(listMinistries).toHaveBeenCalledTimes(1)
  })

  it('shows the title and lede alone when there are no ministries', async () => {
    vi.mocked(listMinistries).mockResolvedValue({ groups: [] })
    await renderBrowse()
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Browse ministries' }),
    ).toBeVisible()
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument()
  })

  it('keeps Browse ministries as the active section', async () => {
    await renderBrowse()
    const nav = screen.getByRole('navigation', { name: 'Directory sections' })
    expect(within(nav).getByRole('link', { name: 'Browse ministries' })).toHaveAttribute(
      'data-status',
      'active',
    )
    expect(within(nav).getByRole('link', { name: 'Find a contact' })).not.toHaveAttribute(
      'data-status',
      'active',
    )
  })

  it('shows the refusal notice inside the layout when a limit is reached', async () => {
    vi.mocked(listMinistries).mockRejectedValue(
      new AccessRefusedError(429, 'CLIENT_LIMIT_REACHED', '0b6f3c2e-8f1a-4d2b-9c3e-5a6b7c8d9e0f'),
    )
    await renderBrowse()
    expect(
      await screen.findByRole('heading', {
        name: 'Too many searches from your internet connection',
      }),
    ).toBeVisible()
    expect(screen.getByRole('navigation', { name: 'Directory sections' })).toBeVisible()
  })

  it('shows the error notice inside the layout when the request fails', async () => {
    vi.mocked(listMinistries).mockRejectedValue(new TypeError('Failed to fetch'))
    await renderBrowse()
    expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeVisible()
    expect(screen.getByRole('navigation', { name: 'Directory sections' })).toBeVisible()
  })
})
