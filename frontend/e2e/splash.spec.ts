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
    await expect(page.getByRole('button', { name: /Housing and tenancy/ })).toBeVisible()
  })

  test('searches program contacts', async ({ page }) => {
    await page.getByRole('searchbox', { name: 'Search the directory' }).fill('tenancy')
    await page.getByRole('button', { name: 'Search', exact: true }).click()
    await expect(page).toHaveURL(/\?q=tenancy/)
    await expect(page.getByRole('article', { name: 'Residential Tenancy Branch' })).toBeVisible()
  })

  test('opens a topic and returns', async ({ page }) => {
    await page.getByRole('button', { name: /^Health/ }).click()
    await expect(page.getByRole('heading', { name: 'Health: program contacts' })).toBeVisible()
    await page.getByRole('button', { name: 'All program contacts' }).click()
    await expect(page.getByText('Not sure who to contact?')).toBeVisible()
  })

  test('offers BC Services Card and IDIR sign-in', async ({ page }) => {
    await page.getByRole('button', { name: 'Log in' }).click()
    await expect(
      page.getByRole('button', { name: 'Log in with BC Services Card app' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Government employee (IDIR)' })).toBeVisible()
  })
})
