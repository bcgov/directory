import { SESSION_EXPIRED_FLAG } from '@/auth/SessionTimeout'
import { resultsPage } from '@/test/programs'
import { renderWithRouter } from '@/test/router'
import { render, screen, userEvent } from '@/test-utils'
import FindContactPage from './FindContactPage'

const handlers = () => ({ onSearch: vi.fn(), onReset: vi.fn(), onPageChange: vi.fn() })

describe('FindContactPage', () => {
  it('shows the Service BC callout and the topic-card placeholder by default', () => {
    render(<FindContactPage {...handlers()} />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Find the right government contact' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Not sure who to contact?')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Program contacts' })).not.toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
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

  it('shows ministries and offices before program contacts, each under its heading', async () => {
    await renderWithRouter(
      <FindContactPage
        query="fire"
        results={resultsPage({ ministries: 2, count: 3 })}
        {...handlers()}
      />,
    )
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings).toEqual(['Ministries and offices', 'Program contacts'])
    const cards = screen
      .getAllByRole('article')
      .map((card) => card.querySelector('h3')?.textContent)
    expect(cards).toEqual(['Ministry 1', 'Ministry 2', 'Program 1', 'Program 2', 'Program 3'])
    expect(screen.getByText('5 results')).toBeInTheDocument()
  })

  it('shows only the ministries heading when only ministries are on the page', async () => {
    await renderWithRouter(
      <FindContactPage
        query="fire"
        results={resultsPage({ ministries: 2, count: 0 })}
        {...handlers()}
      />,
    )
    expect(screen.getByRole('heading', { name: 'Ministries and offices' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Program contacts' })).not.toBeInTheDocument()
  })

  it('shows only the programs heading when only programs are on the page', () => {
    render(
      <FindContactPage
        query="fire"
        results={resultsPage({ ministries: 0, count: 2 })}
        {...handlers()}
      />,
    )
    expect(
      screen.queryByRole('heading', { name: 'Ministries and offices' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Program contacts' })).toBeInTheDocument()
  })

  it('shows the total and page count the API gives for a mixed page', async () => {
    await renderWithRouter(
      <FindContactPage
        query="e"
        results={resultsPage({ ministries: 9, count: 1, total: 42, page: 2 })}
        {...handlers()}
      />,
    )
    expect(screen.getByText('42 results')).toBeInTheDocument()
    expect(screen.getByText('Page 2 of 5')).toBeInTheDocument()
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
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(h.onPageChange).toHaveBeenCalledWith(2)
  })

  it('stops paging at the 1000-page cap', () => {
    render(
      <FindContactPage
        query="fire"
        results={resultsPage({ count: 10, total: 20000, page: 1000 })}
        {...handlers()}
      />,
    )
    expect(screen.getByText('Page 1000 of 1000')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('passes the page the pager asks for', async () => {
    const h = handlers()
    render(<FindContactPage query="fire" results={resultsPage({ count: 10, total: 23 })} {...h} />)
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(h.onPageChange).toHaveBeenCalledWith(2)
  })

  it('submits a trimmed search', async () => {
    const h = handlers()
    render(<FindContactPage {...h} />)

    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Search the directory' }),
      '  tenancy  {Enter}',
    )
    expect(h.onSearch).toHaveBeenCalledWith('tenancy')
  })

  it('resets when an empty search is submitted', async () => {
    const h = handlers()
    render(<FindContactPage {...h} />)
    await userEvent.click(screen.getByRole('button', { name: 'Search' }))
    expect(h.onReset).toHaveBeenCalledOnce()
  })

  it('resets when a search is cleared before its results arrive', async () => {
    const h = handlers()
    render(<FindContactPage {...h} />)
    const box = screen.getByRole('searchbox', { name: 'Search the directory' })

    await userEvent.type(box, 'tenancy{Enter}')
    expect(h.onReset).not.toHaveBeenCalled()
    await userEvent.clear(box)
    expect(h.onReset).toHaveBeenCalledOnce()
  })

  it('keeps what the user typed after submitting when the results arrive', async () => {
    const h = handlers()
    const { rerender } = render(<FindContactPage {...h} />)
    const box = screen.getByRole('searchbox', { name: 'Search the directory' })

    await userEvent.type(box, 'fire{Enter}')
    await userEvent.type(box, ' ban')
    rerender(<FindContactPage query="fire" results={resultsPage()} {...h} />)
    expect(box).toHaveValue('fire ban')

    rerender(<FindContactPage query="flood" results={resultsPage()} {...h} />)
    expect(box).toHaveValue('flood')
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
    render(<FindContactPage {...h} />)
    const box = screen.getByRole('searchbox')
    await userEvent.type(box, 'fi')
    await userEvent.clear(box)
    expect(h.onReset).not.toHaveBeenCalled()
  })

  it('limits the search box to the longest query the API accepts', () => {
    render(<FindContactPage {...handlers()} />)
    expect(screen.getByRole('searchbox')).toHaveAttribute('maxlength', '100')
  })

  it('explains an inactivity logout once', () => {
    sessionStorage.setItem(SESSION_EXPIRED_FLAG, '1')
    render(<FindContactPage {...handlers()} />)
    expect(screen.getByText('You’ve been logged out')).toBeInTheDocument()
    expect(sessionStorage.getItem(SESSION_EXPIRED_FLAG)).toBeNull()
  })
})
