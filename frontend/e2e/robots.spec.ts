import { expect, test } from '@playwright/test'

// This suite never runs against PROD, whose robots.txt allows the site; every target here is not indexed.
test.describe('Search engines', () => {
  test('robots.txt disallows everything', async ({ request }) => {
    const response = await request.get('/robots.txt')
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('text/plain')
    expect((await response.text()).trim()).toBe('User-agent: *\nDisallow: /')
  })

  // The Vite dev server does not go through Caddy, so it sends no header.
  test('pages carry X-Robots-Tag noindex', async ({ request }) => {
    test.skip(process.env.E2E_NOINDEX !== 'true', 'needs Caddy outside PROD (E2E_NOINDEX=true)')
    const response = await request.get('/')
    expect(response.status()).toBe(200)
    expect(response.headers()['x-robots-tag']).toContain('noindex')
  })
})
