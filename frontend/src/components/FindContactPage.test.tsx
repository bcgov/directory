import { render, screen, userEvent, within } from '@/test-utils'
import { SESSION_EXPIRED_FLAG } from '@/auth/SessionTimeout'
import { getProgramTopics, searchDirectory } from '@/services/directory'
import FindContactPage from './FindContactPage'

const handlers = () => ({ onSearch: vi.fn(), onSelectTopic: vi.fn(), onReset: vi.fn() })

describe('FindContactPage', () => {
  it('shows the Service BC callout and a card per topic', async () => {
    const topics = await getProgramTopics()
    render(<FindContactPage topics={topics} {...handlers()} />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Find the right government contact' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Not sure who to contact?')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(topics.length)
    expect(
      screen.getByRole('button', { name: /Housing and tenancy.*Residential Tenancy Branch/ }),
    ).toBeInTheDocument()
  })

  it('submits a trimmed search, and resets on an empty one', async () => {
    const h = handlers()
    render(<FindContactPage topics={[]} {...h} />)
    const box = screen.getByRole('searchbox', { name: 'Search the directory' })

    await userEvent.type(box, '  tenancy  {Enter}')
    expect(h.onSearch).toHaveBeenCalledWith('tenancy')

    await userEvent.clear(box)
    await userEvent.click(screen.getByRole('button', { name: 'Search' }))
    expect(h.onReset).toHaveBeenCalledOnce()
  })

  it('opens a topic', async () => {
    const topics = await getProgramTopics()
    const h = handlers()
    const { rerender } = render(<FindContactPage topics={topics} {...h} />)
    await userEvent.click(screen.getByRole('button', { name: /^Health/ }))
    expect(h.onSelectTopic).toHaveBeenCalledWith('health')

    rerender(<FindContactPage topics={topics} topicId="health" {...h} />)
    expect(screen.getByRole('heading', { name: 'Health: program contacts' })).toBeInTheDocument()
    const healthLink = screen.getByRole('article', { name: /HealthLink BC/ })
    expect(within(healthLink).getByText('24 hours')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'All program contacts' }))
    expect(h.onReset).toHaveBeenCalledOnce()
  })

  it('lists search results', async () => {
    const results = await searchDirectory('tenancy')
    render(<FindContactPage topics={[]} query="tenancy" results={results} {...handlers()} />)
    expect(screen.getByText('1 result')).toBeInTheDocument()
    expect(screen.getByRole('searchbox')).toHaveValue('tenancy')
    expect(screen.getByRole('link', { name: 'HSRTO@gov.bc.ca' })).toHaveAttribute(
      'href',
      'mailto:HSRTO@gov.bc.ca',
    )
  })

  it('says so when nothing matches', () => {
    render(
      <FindContactPage
        topics={[]}
        query="zzz"
        results={{ query: 'zzz', programs: [] }}
        {...handlers()}
      />,
    )
    expect(screen.getByText('0 results')).toBeInTheDocument()
    expect(screen.getByText('No matches')).toBeInTheDocument()
  })

  it('explains an inactivity logout once', () => {
    sessionStorage.setItem(SESSION_EXPIRED_FLAG, '1')
    render(<FindContactPage topics={[]} {...handlers()} />)
    expect(screen.getByText('You’ve been logged out')).toBeInTheDocument()
    expect(sessionStorage.getItem(SESSION_EXPIRED_FLAG)).toBeNull()
  })
})
