import { expect, test } from '@playwright/test'
import { baseURL } from './utils'

// Needs the seed (ADR 0020). Each test starts a public session, and the default allowance is 30
// new sessions per address per hour, so keep to three tests.
test.describe('Ministries with the seed', { tag: '@seeded' }, () => {
  // Names are in the order Browse shows them.
  const SEED = {
    groups: [
      { heading: 'Office of the Premier', names: ['Office of the Premier', 'ZZ Test Office'] },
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
          'ZZ Test Ministry (acting)',
          'ZZ Test Ministry (vacant)',
        ],
      },
    ],
    // Agriculture matches "farming" through a keyword, and has a minister and a deputy.
    ministry: { name: 'Ministry of Agriculture', search: 'farming' },
    // Full names, because generated given names and surnames repeat.
    cards: {
      premier: {
        name: 'Office of the Premier',
        minister: 'Premier: Nova Placeholder',
        deputy: 'Deputy: Wren Sample',
      },
      acting: {
        name: 'ZZ Test Ministry (acting)',
        shown: ['Acting minister: Linden Example', 'Acting deputy: Linden Testperson'],
        notShown: ['Jules Placeholder'],
      },
      vacant: {
        name: 'ZZ Test Ministry (vacant)',
        minister: 'Minister: Delaney Specimen',
        notShown: ['Linden Demo', 'Avery Notreal', 'Kai Fictional', 'Corin Placeholder'],
      },
    },
    // Agriculture publishes its own general enquiries and has a minister's office with an address.
    agriculture: {
      minister: 'Tatum Testperson',
      mail: 'PO Box 9043 Stn Prov Govt',
      phone: '250-387-1023',
      generalPhone: '1-888-221-7141',
    },
    // Forests owns an urgent program and two ordinary ones.
    forests: {
      name: 'Ministry of Forests',
      urgent: 'Report a wildfire',
      cell: '*5555',
      ordinary: ['Burn registration line', 'Wildfire information line'],
    },
    children: {
      name: 'Ministry of Children and Family Development',
      urgent: 'Report child abuse or neglect (24 hours)',
      advice: 'Call 9-1-1 if a child is in immediate danger.',
    },
    serviceBcHint: 'Service BC answers these lines and can connect you to the right program.',
    // Opened by public id. Full names, because surnames and given names repeat.
    pages: {
      premier: { publicId: '7abf2a2e-6b85-5951-9b12-f4e81622fe21' },
      acting: { publicId: '604b96c4-f696-54f1-b9d4-1a20316a431d' },
      vacant: { publicId: '44db9528-cf1b-52b1-9183-91894a910268' },
    },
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

    const { premier, acting, vacant } = SEED.cards
    const premierCard = page.getByRole('article', { name: premier.name })
    await expect(premierCard).toContainText(premier.minister)
    await expect(premierCard).toContainText(premier.deputy)
    const actingCard = page.getByRole('article', { name: acting.name })
    for (const name of acting.shown) await expect(actingCard).toContainText(name)
    for (const name of acting.notShown) await expect(actingCard).not.toContainText(name)
    const vacantCard = page.getByRole('article', { name: vacant.name })
    await expect(vacantCard).toContainText(vacant.minister)
    await expect(vacantCard).not.toContainText(/deputy:/i)
    for (const name of vacant.notShown) await expect(vacantCard).not.toContainText(name)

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

    const { agriculture, forests, children, serviceBcHint } = SEED
    const minister = page.getByRole('region', { name: "Minister's office", exact: true })
    await expect(minister).toContainText(agriculture.minister)
    await expect(minister).toContainText(agriculture.mail)
    await expect(minister).toContainText(agriculture.phone)
    const general = page.getByRole('region', { name: 'General enquiries' })
    await expect(general).toContainText(agriculture.generalPhone)
    await expect(page.getByText(serviceBcHint)).toHaveCount(0)

    await sections.getByRole('link', { name: 'Browse ministries' }).click()
    await page.getByRole('article', { name: forests.name }).getByRole('link').click()
    await expect(page.getByText(forests.urgent, { exact: true })).toBeVisible()
    await expect(page.getByText(forests.cell, { exact: true })).toBeVisible()
    const programs = page.getByRole('region', { name: 'Program contacts' })
    for (const name of forests.ordinary) await expect(programs).toContainText(name)
    await expect(programs).not.toContainText(forests.urgent)

    await sections.getByRole('link', { name: 'Browse ministries' }).click()
    await page.getByRole('article', { name: children.name }).getByRole('link').click()
    await expect(page.getByText(children.urgent, { exact: true })).toBeVisible()
    await expect(page.getByText(children.advice)).toBeVisible()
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

  test('never shows a ministry, person or office that is hidden, and shows the rest', async ({
    page,
  }) => {
    for (const { publicId } of SEED.hidden) {
      await page.goto(`${baseURL}browse-ministries/${publicId}`)
      await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
    }

    // The API body is checked as well as the page, so a hidden name never reaches the browser.
    const open = async (publicId: string) => {
      const [response] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith(`/api/v1/ministries/${publicId}`)),
        page.goto(`${baseURL}browse-ministries/${publicId}`),
      ])
      expect(response.status()).toBe(200)
      await expect(page.getByRole('heading', { level: 2, name: 'General enquiries' })).toBeVisible()
      return response.text()
    }
    const row = (name: string) =>
      page.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) })
    const noOffice = 'No direct office contact published. Use general enquiries.'

    await open(SEED.pages.premier.publicId)
    await expect(page.getByRole('heading', { level: 3, name: "Premier's office" })).toBeVisible()
    await expect(row('Nova Placeholder')).toContainText('Premier@gov.bc.ca')
    await expect(
      page.getByRole('heading', { level: 3, name: "Deputy ministers' offices" }),
    ).toBeVisible()
    await expect(row('Wren Sample')).toContainText(noOffice)
    await expect(row('Indigo Placeholder')).toContainText(noOffice)
    await expect(page.getByRole('heading', { name: 'Coming soon' })).toHaveCount(0)

    const acting = await open(SEED.pages.acting.publicId)
    const minister = row('Linden Example')
    await expect(minister).toContainText('Acting ZZ Test Minister')
    for (const text of [
      '1 ZZ Test Street',
      '250-555-0110',
      'Fax',
      '250-555-0111',
      'minister@zz-test.example',
    ])
      await expect(minister).toContainText(text)
    await expect(row('Corin Madeup')).toContainText(noOffice)
    await expect(
      page.getByRole('heading', { level: 3, name: "Deputy ministers' offices" }),
    ).toBeVisible()
    await expect(row('Linden Testperson')).toContainText('250-555-0113')
    await expect(row('Linden Testperson')).toContainText('deputy@zz-test.example')
    await expect(row('Reese Fictional')).toContainText(noOffice)
    const general = page.getByRole('region', { name: 'General enquiries' })
    for (const text of ['250-555-0118', '1-800-555-0119', '250-555-0120', '2 ZZ Test Street'])
      await expect(general).toContainText(text)
    await expect(page.getByText(SEED.serviceBcHint)).toHaveCount(0)
    const media = page.getByRole('region', { name: 'Media enquiries' })
    await expect(media).toContainText('250-555-0121')
    await expect(media).toContainText('250-555-0122')
    // The substantive minister, a parliamentary secretary, and ended or future office rows.
    for (const hidden of [
      'Jules Placeholder',
      'Hollis Imaginary',
      '250-555-0112',
      '250-555-0114',
      '250-555-0117',
    ]) {
      await expect(page.getByText(hidden)).toHaveCount(0)
      expect(acting).not.toContain(hidden)
    }

    const vacant = await open(SEED.pages.vacant.publicId)
    await expect(row('Delaney Specimen')).toBeVisible()
    await expect(row('Corin Placeholder')).toContainText(noOffice)
    await expect(
      page.getByRole('heading', { level: 3, name: "Deputy minister's office" }),
    ).toBeVisible()
    await expect(page.getByRole('region', { name: 'General enquiries' })).toContainText(
      '1-800-663-7867',
    )
    await expect(page.getByText(SEED.serviceBcHint)).toBeVisible()
    const vacantMedia = page.getByRole('region', { name: 'Media enquiries' })
    await expect(vacantMedia).toContainText('Government Communications and Public Engagement')
    for (const hidden of [
      'Linden Demo',
      'Avery Notreal',
      'Kai Fictional',
      'Sage Placeholder',
      'Dakota Placeholder',
      'Nova Sample',
      'Blair Sample',
      'Blair Specimen',
      '(future position)',
      '(ended position)',
      '250-555-0115',
      '250-555-0116',
      '250-555-0123',
      '250-555-0124',
    ]) {
      await expect(page.getByText(hidden)).toHaveCount(0)
      expect(vacant).not.toContain(hidden)
    }
  })
})
