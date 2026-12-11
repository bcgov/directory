import { SESSION_EXPIRED_FLAG } from '@/auth/SessionTimeout'
import { resultsPage } from '@/test/programs'
import { render, screen, userEvent } from '@/test-utils'
import FindContactPage from './FindContactPage'

const handlers = () => ({ onSearch: vi.fn(), onReset: vi.fn(), onPageChange: vi.fn() })

describe('FindContactPage', () => {
  it('shows the Service BC callout and the full list by default', () => {
    render(<FindContactPage results={resultsPage({ count: 10, total: 13 })} {...handlers()} />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Find the right government contact' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Not sure who to contact?')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Program contacts' })).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(10)
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
  })

  it('reports the total across pages, not the cards on this one', () => {
    render(
      <FindContactPage
        query="fire"
        results={resultsPage({ count: 3, total: 13, page: 2 })}
        {...handlers()}
      />,
    )
    expect(screen.getByText('13 results')).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(3)
    expect(screen.getByRole('searchbox')).toHaveValue('fire')
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument()
  })

  it('says "1 result" for a single match, with no pager', () => {
    render(<FindContactPage query="fire" results={resultsPage()} {...handlers()} />)
    expect(screen.getByText('1 result')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
  })

  it('says so when nothing matches', () => {
    render(<FindContactPage query="zzz" results={resultsPage({ count: 0 })} {...handlers()} />)
    expect(screen.getByText('0 results')).toBeInTheDocument()
    expect(screen.getByText('No matches')).toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })

  it('keeps the callout and says "No matches" for an empty directory', () => {
    render(<FindContactPage results={resultsPage({ count: 0 })} {...handlers()} />)
    expect(screen.getByText('Not sure who to contact?')).toBeInTheDocument()
    expect(screen.getByText('No matches')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Program contacts' })).not.toBeInTheDocument()
  })

  it('offers a way back from a page past the end', async () => {
    const h = handlers()
    render(
      <FindContactPage
        query="fire"
        results={resultsPage({ count: 0, total: 13, page: 5 })}
        {...h}
      />,
    )
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(screen.queryByText('No matches')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(h.onPageChange).toHaveBeenCalledWith(2)
  })

  it('stops paging at the 1000-page cap', () => {
    render(
      <FindContactPage
        results={resultsPage({ count: 10, total: 20000, page: 1000 })}
        {...handlers()}
      />,
    )
    expect(screen.getByText('Page 1000 of 1000')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('passes the page the pager asks for', async () => {
    const h = handlers()
    render(<FindContactPage results={resultsPage({ count: 10, total: 23 })} {...h} />)
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(h.onPageChange).toHaveBeenCalledWith(2)
  })

  it('submits a trimmed search, and resets on an empty one', async () => {
    const h = handlers()
    render(<FindContactPage results={resultsPage()} {...h} />)
    const box = screen.getByRole('searchbox', { name: 'Search the directory' })

    await userEvent.type(box, '  tenancy  {Enter}')
    expect(h.onSearch).toHaveBeenCalledWith('tenancy')

    await userEvent.clear(box)
    await userEvent.click(screen.getByRole('button', { name: 'Search' }))
    expect(h.onReset).toHaveBeenCalledOnce()
  })

  it('returns to the default view when the search box is cleared', async () => {
    const h = handlers()
    render(<FindContactPage query="fire" results={resultsPage()} {...h} />)
    const box = screen.getByRole('searchbox')

    await userEvent.type(box, ' ban')
    expect(h.onReset).not.toHaveBeenCalled()
    expect(h.onSearch).not.toHaveBeenCalled()

    await userEvent.clear(box)
    expect(h.onReset).toHaveBeenCalledOnce()
  })

  it('does not reset when there is no active search to leave', async () => {
    const h = handlers()
    render(<FindContactPage results={resultsPage()} {...h} />)
    const box = screen.getByRole('searchbox')
    await userEvent.type(box, 'fi')
    await userEvent.clear(box)
    expect(h.onReset).not.toHaveBeenCalled()
  })

  it('limits the search box to the longest query the API accepts', () => {
    render(<FindContactPage results={resultsPage()} {...handlers()} />)
    expect(screen.getByRole('searchbox')).toHaveAttribute('maxlength', '100')
  })

  it('explains an inactivity logout once', () => {
    sessionStorage.setItem(SESSION_EXPIRED_FLAG, '1')
    render(<FindContactPage results={resultsPage()} {...handlers()} />)
    expect(screen.getByText('You’ve been logged out')).toBeInTheDocument()
    expect(sessionStorage.getItem(SESSION_EXPIRED_FLAG)).toBeNull()
  })
})
