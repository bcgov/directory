import { expect, test } from '@playwright/test'
import { baseURL } from './utils'

// Needs the seed (ADR 0020). Each test starts a public session, and the default allowance is 30
// new sessions per address per hour, so keep to three tests.
test.describe('Ministries with the seed', { tag: '@seeded' }, () => {
  // Everything that depends on the seed's rows lives here. Names are in the order Browse shows them.
  const SEED = {
    groups: [
      { heading: 'Office of the Premier', names: ['ZZ Test Office'] },
      {
        heading: 'Ministries',
        names: [
          'Ministry of Agriculture',
          'Ministry of Attorney General',
          'Ministry of Children and Family Development',
          "Ministry of Citizens' Services and Technology",
          'Ministry of Economic Development and Tourism',
          'Ministry of Education and Child Care',
          'Ministry of Energy, Mines and Petroleum Resources',
          'Ministry of Environment',
          'Ministry of Finance',
          'Ministry of Forests',
          'Ministry of Health',
          'Ministry of Indigenous Relations and Reconciliation',
          'Ministry of Local Government, Housing, Sport and Culture',
          'Ministry of Post-Secondary Education and Labour',
          'Ministry of Public Safety and Solicitor General',
          'Ministry of Social Development',
          'Ministry of Transportation and Infrastructure',
          'Ministry of Water, Land and Natural Resource Operations',
        ],
      },
    ],
    // Agriculture matches "farming" through a keyword, and has a minister and a deputy.
    ministry: { name: 'Ministry of Agriculture', search: 'farming' },
    // Never shown: not public, ended, future-dated, and a public organization of another type.
    hidden: [
      { name: 'ZZ Test Ministry (not public)', publicId: '37af1f57-a913-54f1-890b-ff8f33bff1d2' },
      { name: 'ZZ Test Ministry (ended)', publicId: '2e2fb7f0-af75-5411-8175-520f7c7a86f6' },
      { name: 'ZZ Test Ministry (future)', publicId: 'd5f5f626-207a-55e7-ac55-a44a8e2b2825' },
      { name: 'ZZ Test Crown Corporation', publicId: '0d19b208-c985-5347-b6c2-9fdd41608fd9' },
    ],
  }

  test('browses to a ministry, and the page keeps its own URL', async ({ page }) => {
    await page.goto(baseURL)
    const sections = page.getByRole('navigation', { name: 'Directory sections' })
    await sections.getByRole('link', { name: 'Browse ministries' }).click()
    await expect(page).toHaveURL(/\/browse-ministries$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Browse ministries' })).toBeVisible()

    await expect(page.getByRole('heading', { level: 2 })).toHaveText(
      SEED.groups.map(({ heading }) => heading),
    )
    for (const { heading, names } of SEED.groups) {
      const group = page.getByRole('region', { name: heading })
      await expect(group.getByRole('article').getByRole('heading')).toHaveText(names)
    }
    for (const { name } of SEED.hidden) {
      await expect(page.getByRole('heading', { name, exact: true })).toHaveCount(0)
    }

    const card = page.getByRole('article', { name: SEED.ministry.name })
    await expect(card).toContainText(/Minister: \S/)
    await expect(card).toContainText(/Deputy: \S/)

    await card.getByRole('link', { name: SEED.ministry.name }).click()
    await expect(page).toHaveURL(/\/browse-ministries\/[0-9a-f-]{36}$/)
    await expect(page.getByRole('heading', { level: 1, name: SEED.ministry.name })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveText(
      'Browse ministries › Ministries',
    )
    await expect(sections.getByRole('link', { name: 'Browse ministries' })).toHaveAttribute(
      'data-status',
      'active',
    )

    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: SEED.ministry.name })).toBeVisible()
  })

  test('opens the same page from a search card', async ({ page }) => {
    await page.goto(`${baseURL}?q=${SEED.ministry.search}`)
    await page
      .getByRole('article', { name: SEED.ministry.name })
      .getByRole('link', { name: SEED.ministry.name })
      .click()
    await expect(page).toHaveURL(/\/browse-ministries\/[0-9a-f-]{36}$/)
    await expect(page.getByRole('heading', { level: 1, name: SEED.ministry.name })).toBeVisible()
  })

  test('never shows a ministry that is not public, has ended or is not yet in effect', async ({
    page,
  }) => {
    for (const { publicId } of SEED.hidden) {
      await page.goto(`${baseURL}browse-ministries/${publicId}`)
      await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
    }
  })
})
