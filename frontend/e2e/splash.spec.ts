import { expect, test } from '@playwright/test'
import { baseURL } from './utils'

const SEARCH_API = '/api/v1/search'
const PAGE_SIZE = 10

test.describe('Splash page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(baseURL)
  })

  test('shows the header, sections, search and program contacts', async ({ page }) => {
    await expect(page.getByRole('img', { name: 'Government of British Columbia' })).toBeVisible()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Find the right government contact' }),
    ).toBeVisible()
    const sections = page.getByRole('navigation', { name: 'Directory sections' })
    for (const name of [
      'Find a contact',
      'Browse ministries',
      'Check if a contact is real',
      'Employee lookup',
    ]) {
      await expect(sections.getByRole('link', { name })).toBeVisible()
    }
    await expect(page.getByText('Not sure who to contact?')).toBeVisible()
  })

  test('makes no search request on the default view', async ({ page }) => {
    const requests: string[] = []
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === SEARCH_API) requests.push(request.url())
    })
    await page.reload()
    await expect(page.getByText('Not sure who to contact?')).toBeVisible()
    expect(requests).toEqual([])
  })

  test('searches program contacts and keeps the search in the URL', async ({ page }) => {
    await page.getByRole('searchbox', { name: 'Search the directory' }).fill('fire')
    const searchRequest = page.waitForRequest((request) => {
      const url = new URL(request.url())
      return url.pathname === SEARCH_API && url.searchParams.get('q') === 'fire'
    })
    await page.getByRole('button', { name: 'Search', exact: true }).click()
    await searchRequest
    await expect(page).toHaveURL(/\?q=fire/)
    await expect(page.getByText(/^\d+ results? for/)).toBeVisible()
  })

  test('offers BC Services Card and IDIR sign-in', async ({ page }) => {
    await page.getByRole('button', { name: 'Log in' }).click()
    await expect(
      page.getByRole('button', { name: 'Log in with BC Services Card app' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Government employee (IDIR)' })).toBeVisible()
  })
})

// The seed (migrations/seed/seed_data.sql) is loaded in local Docker only;
// PR previews and TEST have the tables but no rows.
test.describe('Splash page with the seed', () => {
  test.skip(process.env.E2E_SEEDED !== 'true', 'needs the seed (local Docker)')

  // Everything that depends on the seed's rows lives here; nothing below hard-codes them.
  // "Burn registration line" matches "fire" only through a topic search term.
  const FIRE = {
    query: 'fire',
    total: 3,
    names: ['Burn registration line', 'Report a wildfire', 'Wildfire information line'],
    urgent: ['Report a wildfire'],
  }
  // Every combination of the two flags, in name order. "Transcripts and certificates"
  // matches "report" only through a search term.
  const FLAGS = {
    query: 'report',
    programs: [
      { name: 'Report All Poachers and Polluters (RAPP)', urgent: true, available24h: true },
      { name: 'Report a wildfire', urgent: true, available24h: false },
      { name: 'Report child abuse or neglect', urgent: true, available24h: true },
      { name: 'Report tax non-compliance', urgent: false, available24h: true },
      { name: 'Transcripts and certificates', urgent: false, available24h: false },
    ],
  }
  const PAGING = { query: 'e', total: 23 }
  const totalPages = Math.ceil(PAGING.total / PAGE_SIZE)
  const lastPageCards = PAGING.total - (totalPages - 1) * PAGE_SIZE
  const firstPageCards = Math.min(PAGING.total, PAGE_SIZE)

  test('finds the fire programs, marking the urgent one', async ({ page }) => {
    await page.goto(`${baseURL}?q=${FIRE.query}`)
    await expect(page.getByText(`${FIRE.total} results`)).toBeVisible()
    await expect(page.getByRole('article').getByRole('heading')).toContainText(FIRE.names)
    await expect(page.locator('article.border-l-danger').getByRole('heading')).toContainText(
      FIRE.urgent,
    )
  })

  test('shows the urgent edge and the 24-hour badge independently', async ({ page }) => {
    await page.goto(`${baseURL}?q=${FLAGS.query}`)
    await expect(page.getByText(`${FLAGS.programs.length} results`)).toBeVisible()
    await expect(page.getByRole('article').getByRole('heading')).toContainText(
      FLAGS.programs.map(({ name }) => name),
    )
    for (const { name, urgent, available24h } of FLAGS.programs) {
      const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name }) })
      if (urgent) await expect(card).toHaveClass(/border-l-danger/)
      else await expect(card).not.toHaveClass(/border-l-danger/)
      if (available24h) await expect(card).toContainText('24 hours')
      else await expect(card).not.toContainText('24 hours')
    }
  })

  test('pages through the results, with the page in the URL', async ({ page }) => {
    await page.goto(`${baseURL}?q=${PAGING.query}`)
    await expect(page.getByRole('article')).toHaveCount(firstPageCards)

    if (totalPages === 1) {
      await expect(page.getByText(/^Page \d+ of/)).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Next' })).toHaveCount(0)
      return
    }

    await expect(page.getByText(`Page 1 of ${totalPages}`)).toBeVisible()

    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page).toHaveURL(new RegExp(`\\?q=${PAGING.query}&page=2`))
    await expect(page.getByRole('article')).toHaveCount(
      totalPages === 2 ? lastPageCards : PAGE_SIZE,
    )

    await page.goBack()
    await expect(page.getByRole('article')).toHaveCount(firstPageCards)
    await expect(page.getByText(`Page 1 of ${totalPages}`)).toBeVisible()

    await page.goto(`${baseURL}?q=${PAGING.query}&page=${totalPages}`)
    await page.reload()
    await expect(page.getByText(`Page ${totalPages} of ${totalPages}`)).toBeVisible()
    await expect(page.getByRole('article')).toHaveCount(lastPageCards)
  })

  test('returns to the default view when the search box is cleared', async ({ page }) => {
    await page.goto(`${baseURL}?q=${FIRE.query}`)
    await expect(page.getByText(`${FIRE.total} results`)).toBeVisible()
    const box = page.getByRole('searchbox', { name: 'Search the directory' })
    await box.clear()
    await expect(page.getByText('Not sure who to contact?')).toBeVisible()
    await expect(page).not.toHaveURL(/q=/)
    await expect(box).toBeFocused()
  })
})
