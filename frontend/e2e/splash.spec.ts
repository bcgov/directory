import { expect, test } from '@playwright/test'
import { baseURL } from './utils'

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
    await expect(page.getByText('Topic cards coming in GPD-27')).toBeVisible()
  })

  test('makes no program request on the default view', async ({ page }) => {
    const requests: string[] = []
    page.on('request', (request) => {
      if (request.url().includes('/api/v1/programs')) requests.push(request.url())
    })
    await page.reload()
    await expect(page.getByText('Topic cards coming in GPD-27')).toBeVisible()
    expect(requests).toEqual([])
  })

  test('searches program contacts and keeps the search in the URL', async ({ page }) => {
    await page.getByRole('searchbox', { name: 'Search the directory' }).fill('fire')
    await page.getByRole('button', { name: 'Search', exact: true }).click()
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

// The fake seed (migrations/seed/fake_data.sql) is loaded in local Docker only;
// PR previews and TEST have the tables but no rows.
test.describe('Splash page with the fake seed', () => {
  test.skip(process.env.E2E_SEEDED !== 'true', 'needs the fake seed (local Docker)')

  test('finds the fire programs, marking the urgent and 24-hour ones', async ({ page }) => {
    await page.goto(`${baseURL}?q=fire`)
    await expect(page.getByText('5 results')).toBeVisible()
    await expect(page.getByRole('article').getByRole('heading')).toContainText([
      'Fire ban and restrictions line',
      'Fire information line',
      'Flood hazard reporting line',
      'Power outage and downed line reporting',
      'Report a forest fire',
    ])
    await expect(page.locator('article.border-l-danger').getByRole('heading')).toContainText([
      'Flood hazard reporting line',
      'Report a forest fire',
    ])
    await expect(
      page.getByRole('article').filter({ hasText: '24 hours' }).getByRole('heading'),
    ).toContainText(['Power outage and downed line reporting', 'Report a forest fire'])
  })

  test('pages through the results, with the page in the URL', async ({ page }) => {
    await page.goto(`${baseURL}?q=e`)
    await expect(page.getByRole('article')).toHaveCount(10)
    await expect(page.getByText('Page 1 of 2')).toBeVisible()

    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page).toHaveURL(/\?q=e&page=2/)
    await expect(page.getByRole('article')).toHaveCount(3)

    await page.goBack()
    await expect(page.getByRole('article')).toHaveCount(10)
    await expect(page.getByText('Page 1 of 2')).toBeVisible()

    await page.goto(`${baseURL}?q=e&page=2`)
    await page.reload()
    await expect(page.getByText('Page 2 of 2')).toBeVisible()
    await expect(page.getByRole('article')).toHaveCount(3)
  })

  test('returns to the default view when the search box is cleared', async ({ page }) => {
    await page.goto(`${baseURL}?q=fire`)
    await expect(page.getByText('5 results')).toBeVisible()
    await page.getByRole('searchbox', { name: 'Search the directory' }).clear()
    await expect(page.getByText('Topic cards coming in GPD-27')).toBeVisible()
    await expect(page).not.toHaveURL(/q=/)
  })
})
