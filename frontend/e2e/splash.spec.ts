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

  test('says so when nothing matches, with no cards and no pager', async ({ page }) => {
    await page.goto(`${baseURL}?q=zqxjvkwy`)
    await expect(page.getByText('0 results')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'No matches' })).toBeVisible()
    await expect(page.getByRole('article')).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: 'Pagination' })).toHaveCount(0)
  })

  test('offers BC Services Card and IDIR sign-in', async ({ page }) => {
    await page.getByRole('button', { name: 'Log in' }).click()
    await expect(
      page.getByRole('button', { name: 'Log in with BC Services Card app' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Government employee (IDIR)' })).toBeVisible()
  })
})

// Needs the seed (ADR 0020).
test.describe('Splash page with the seed', { tag: '@seeded' }, () => {
  // Everything that depends on the seed's rows lives here; nothing below hard-codes them.
  // "Burn registration line" matches "fire" only through a topic search term, and the ministry
  // through its keyword "wildfire". Ministries come first.
  const FIRE = {
    query: 'fire',
    total: 4,
    names: [
      'Ministry of Forests',
      'Burn registration line',
      'Report a wildfire',
      'Wildfire information line',
    ],
    urgent: ['Report a wildfire'],
  }
  // Generated seed people. "ZZ Test Office" has no positions, so its card has neither line.
  const LEADERS = {
    query: 'fire',
    ministry: 'Ministry of Forests',
    minister: 'Minister: Yarrow Imaginary',
    deputy: 'Deputy: Tatum Sample',
    officeQuery: 'ZZ Test Office',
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
  // 22 ministries and offices, then 23 programs, so page 3 holds both types.
  // Names are in order, ministries then programs; page 3 has the last two offices and the first program.
  const PAGING = {
    query: 'e',
    ministries: 22,
    total: 45,
    firstCard: {
      1: 'Ministry of Agriculture',
      2: 'Ministry of Health',
      3: 'ZZ Test Ministry (vacant)',
    } as Record<number, string>,
    boundary: ['ZZ Test Office', 'Burn registration line'],
  }
  const boundaryPage = Math.floor(PAGING.ministries / PAGE_SIZE) + 1
  const boundaryIndex = PAGING.ministries % PAGE_SIZE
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

  test('shows the minister and first deputy on a ministry card, none on an office without them', async ({
    page,
  }) => {
    await page.goto(`${baseURL}?q=${LEADERS.query}`)
    const forests = page.getByRole('article', { name: LEADERS.ministry })
    await expect(forests).toBeVisible()
    await expect(forests).toContainText(LEADERS.minister)
    await expect(forests).toContainText(LEADERS.deputy)

    await page.goto(`${baseURL}?q=${encodeURIComponent(LEADERS.officeQuery)}`)
    const office = page.getByRole('article', { name: LEADERS.officeQuery })
    await expect(office).toBeVisible()
    await expect(office).not.toContainText(/premier:|minister:|deputy:/i)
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

  test('goes forward and back with the buttons, repeating and skipping no record', async ({
    page,
  }) => {
    const MINISTRIES = 'Ministries and offices'
    const PROGRAMS = 'Program contacts'
    const cardsOn = (n: number) => Math.min(PAGE_SIZE, PAGING.total - (n - 1) * PAGE_SIZE)
    const ministriesOn = (n: number) =>
      Math.max(0, Math.min(cardsOn(n), PAGING.ministries - (n - 1) * PAGE_SIZE))
    const sectionsOn = (n: number) => [
      ...(ministriesOn(n) > 0 ? [MINISTRIES] : []),
      ...(ministriesOn(n) < cardsOn(n) ? [PROGRAMS] : []),
    ]
    const pageUrl = (n: number) => new RegExp(`\\?q=${PAGING.query}${n === 1 ? '' : `&page=${n}`}$`)
    const cardNames = () => page.getByRole('article').getByRole('heading').allTextContents()

    // Waits on the pager text, which comes from the results themselves, then reads the page.
    const readPage = async (n: number) => {
      await expect(page.getByText(`Page ${n} of ${totalPages}`)).toBeVisible()
      await expect(page).toHaveURL(pageUrl(n))
      await expect(page.getByRole('article')).toHaveCount(cardsOn(n))
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(sectionsOn(n))
      const names = await cardNames()
      expect(names[0]).toBe(PAGING.firstCard[n])
      if (n === boundaryPage) {
        expect(names.slice(boundaryIndex - 1, boundaryIndex + 1)).toEqual(PAGING.boundary)
      }
      return names
    }

    await page.goto(`${baseURL}?q=${PAGING.query}`)
    const seen = new Map([[1, await readPage(1)]])
    await expect(page.getByRole('button', { name: 'Previous' })).toBeDisabled()

    for (const n of [2, 3]) {
      await page.getByRole('button', { name: 'Next' }).click()
      seen.set(n, await readPage(n))
    }

    const all = [...seen.values()].flat()
    expect(new Set(all).size).toBe(all.length)

    for (const n of [2, 1]) {
      await page.getByRole('button', { name: 'Previous' }).click()
      expect(await readPage(n)).toEqual(seen.get(n))
    }
    await expect(page.getByRole('button', { name: 'Previous' })).toBeDisabled()
  })

  test('never shows a record that is not public, has ended or is not yet in effect', async ({
    page,
  }) => {
    // Every record here has the search term "zz test", so only its visibility keeps it out.
    const SHOWN = {
      query: 'zz test',
      names: [
        'ZZ Test Ministry (acting)',
        'ZZ Test Ministry (vacant)',
        'ZZ Test Office',
        'ZZ Test program (public, non-public unit)',
        'ZZ Test program (three-level unit tree)',
      ],
      // Generated seed people, by full name. The acting ministry shows its acting minister and deputy;
      // the vacant one shows its current minister and no deputy, not the associate deputy after the vacancy.
      acting: {
        name: 'ZZ Test Ministry (acting)',
        shown: ['Linden Example', 'Linden Testperson'],
        notShown: ['Jules Placeholder'],
      },
      vacant: {
        name: 'ZZ Test Ministry (vacant)',
        minister: 'Minister: Delaney Specimen',
        notShown: ['Linden Demo', 'Avery Notreal', 'Kai Fictional', 'Corin Placeholder'],
      },
    }
    const HIDDEN = [
      'ZZ Test program (not public)',
      'ZZ Test program (ended)',
      'ZZ Test program (future)',
      'ZZ Test program (ended with its ministry)',
      'ZZ Test Ministry (not public)',
      'ZZ Test Ministry (ended)',
      'ZZ Test Ministry (future)',
      'ZZ Test Organization (not public)',
      // Only a card heading is checked: this name is legitimately the owner line on two program cards.
      'ZZ Test Crown Corporation',
    ]
    await page.goto(`${baseURL}?q=${encodeURIComponent(SHOWN.query)}`)
    await expect(page.getByText(`${SHOWN.names.length} results`)).toBeVisible()
    const cards = page.getByRole('article')
    await expect(cards.getByRole('heading')).toHaveText(SHOWN.names)
    const acting = page.getByRole('article', { name: SHOWN.acting.name })
    for (const name of SHOWN.acting.shown) await expect(acting).toContainText(name)
    for (const name of SHOWN.acting.notShown) await expect(acting).not.toContainText(name)
    const vacant = page.getByRole('article', { name: SHOWN.vacant.name })
    await expect(vacant).toContainText(SHOWN.vacant.minister)
    await expect(vacant).not.toContainText(/deputy:/i)
    for (const name of SHOWN.vacant.notShown) await expect(vacant).not.toContainText(name)
    for (const name of HIDDEN) {
      await expect(cards.getByRole('heading', { name, exact: true })).toHaveCount(0)
    }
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
