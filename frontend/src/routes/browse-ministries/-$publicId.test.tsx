import { RouterProvider, createMemoryHistory, createRouter } from '@tanstack/react-router'
import { ApiContractError } from '@directory/shared'
import { AccessRefusedError, ApiError } from '@/services/apiFetch'
import { fakeAuth, withAuth } from '@/test/authContext'
import { ministryPage, ministryProgram, officeContact, position } from '@/test/ministries'
import { render, screen, userEvent, waitFor, within } from '@/test-utils'
import { routeTree } from '@/routeTree.gen'
import { getMinistry, listMinistries } from '@/services/ministries'

vi.mock('@/services/ministries', () => ({ listMinistries: vi.fn(), getMinistry: vi.fn() }))

const id = '9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21'

const renderAt = async (url: string) => {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [url] }),
  })
  render(<RouterProvider router={router} />, { wrapper: withAuth(fakeAuth()) })
  await screen.findByRole('navigation', { name: 'Directory sections' })
  return router
}

beforeEach(() => {
  vi.mocked(getMinistry).mockReset()
  vi.mocked(listMinistries).mockReset()
  vi.mocked(getMinistry).mockResolvedValue(ministryPage())
  vi.mocked(listMinistries).mockResolvedValue({ groups: [] })
})

describe('the ministry route', () => {
  it('renders the page from a direct URL, with the breadcrumb and the name', async () => {
    await renderAt(`/browse-ministries/${id}`)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ministry of Wellness and Recreation' }),
    ).toBeVisible()
    expect(getMinistry).toHaveBeenCalledWith(id)
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(crumbs).toHaveTextContent('Browse ministries › Ministries')
    expect(within(crumbs).getAllByRole('link')).toHaveLength(1)
  })

  it('shows the Office of the Premier group heading in the breadcrumb', async () => {
    vi.mocked(getMinistry).mockResolvedValue(
      ministryPage({
        group: { key: 'premier-office', name: 'Office of the Premier and Cabinet Office' },
      }),
    )
    await renderAt(`/browse-ministries/${id}`)
    const crumbs = await screen.findByRole('navigation', { name: 'Breadcrumb' })
    expect(crumbs.textContent).toBe('Browse ministries › Office of the Premier')
  })

  it('shows the leadership and the side panel in place of a Coming soon callout', async () => {
    vi.mocked(getMinistry).mockResolvedValue(
      ministryPage({
        positions: [position()],
        generalEnquiries: officeContact(),
        programs: [ministryProgram({ name: 'Fire information line' })],
      }),
    )
    await renderAt(`/browse-ministries/${id}`)
    expect(await screen.findByRole('heading', { name: 'Leadership and offices' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Yarrow Imaginary' })).toBeVisible()
    expect(screen.getByRole('region', { name: 'General enquiries' })).toBeVisible()
    expect(screen.getByRole('region', { name: 'Program contacts' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Coming soon' })).not.toBeInTheDocument()
    expect(screen.queryByText(/as of/i)).not.toBeInTheDocument()
  })

  it('shows only the side panel when no position has a holder', async () => {
    await renderAt(`/browse-ministries/${id}`)
    expect(await screen.findByRole('heading', { name: 'Media enquiries' })).toBeVisible()
    expect(
      screen.queryByRole('heading', { name: 'Leadership and offices' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText('Service BC answers these lines and can connect you to the right program.'),
    ).toBeVisible()
  })

  it('has a breadcrumb that goes back to Browse ministries', async () => {
    const router = await renderAt(`/browse-ministries/${id}`)
    const crumbs = await screen.findByRole('navigation', { name: 'Breadcrumb' })
    await userEvent.click(within(crumbs).getByRole('link', { name: 'Browse ministries' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/browse-ministries'))
  })

  it('keeps Browse ministries as the active section', async () => {
    await renderAt(`/browse-ministries/${id}`)
    await screen.findByRole('heading', { level: 1, name: 'Ministry of Wellness and Recreation' })
    const nav = screen.getByRole('navigation', { name: 'Directory sections' })
    expect(within(nav).getByRole('link', { name: 'Browse ministries' })).toHaveAttribute(
      'data-status',
      'active',
    )
  })

  it('shows Page not found when the API says there is no such ministry', async () => {
    vi.mocked(getMinistry).mockRejectedValue(new ApiError(404, 'Not Found'))
    await renderAt(`/browse-ministries/${id}`)
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeVisible()
    expect(screen.getByRole('navigation', { name: 'Directory sections' })).toBeVisible()
  })

  it.each(['12', 'not-a-uuid'])('shows Page not found for %s without a request', async (bad) => {
    await renderAt(`/browse-ministries/${bad}`)
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeVisible()
    expect(getMinistry).not.toHaveBeenCalled()
  })

  it('shows the refusal notice inside the layout when a limit is reached', async () => {
    vi.mocked(getMinistry).mockRejectedValue(
      new AccessRefusedError(429, 'CLIENT_LIMIT_REACHED', '0b6f3c2e-8f1a-4d2b-9c3e-5a6b7c8d9e0f'),
    )
    await renderAt(`/browse-ministries/${id}`)
    expect(
      await screen.findByRole('heading', {
        name: 'Too many searches from your internet connection',
      }),
    ).toBeVisible()
  })

  it.each([
    ['a network failure', new TypeError('Failed to fetch')],
    ['an error status', new ApiError(500, 'Request failed (500)')],
    ['a response off the contract', new ApiContractError('GET /v1/ministries/:id', [])],
  ])('shows the error notice inside the layout for %s', async (_name, error) => {
    vi.mocked(getMinistry).mockRejectedValue(error)
    await renderAt(`/browse-ministries/${id}`)
    expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeVisible()
    expect(screen.getByRole('navigation', { name: 'Directory sections' })).toBeVisible()
  })
})
