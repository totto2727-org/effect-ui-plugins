import { expect, test as base } from '@playwright/test'

import { startHost } from './host.ts'

const ROUTE = '/counter/7'
const NOT_FOUND = 404

const test = base.extend<{ origin: string }, { host: Awaited<ReturnType<typeof startHost>> }>({
  host: [
    // oxlint-disable-next-line eslint/no-empty-pattern -- Playwright requires destructured dependencies, and this worker fixture has none.
    async ({}, provideHost) => {
      const host = await startHost()
      try {
        await provideHost(host)
      } finally {
        await host.close()
      }
    },
    { scope: 'worker' },
  ],
  origin: async ({ host }, provideOrigin) => {
    await provideOrigin(host.origin)
  },
})

test.describe('server-rendered pages without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('renders a dynamic route and hydration state in the initial document', async ({ page, origin }) => {
    const response = await page.goto(`${origin}${ROUTE}`)

    expect(response?.ok()).toBe(true)
    await expect(page.getByRole('heading', { name: 'Effect UI counter' })).toBeVisible()
    await expect(page.getByRole('status')).toHaveText('Count: 7')
    await expect(page.getByRole('button', { name: 'Increment' })).toHaveAttribute('type', 'button')
    await expect(page.locator('#state')).toHaveAttribute('type', 'application/json')
    await expect(page.locator('#app')).not.toHaveAttribute('data-hydrated')
  })

  test('returns a rendered 404 on an unknown path', async ({ page, origin }) => {
    const response = await page.goto(`${origin}/unknown`)

    expect(response?.status()).toBe(NOT_FOUND)
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  })
})

test('hydrates the server-rendered UI Kit button and handles keyboard activation', async ({ page, origin }) => {
  const script = Promise.withResolvers<boolean>()
  await page.route('**/assets/*.js', async (route) => {
    await script.promise
    await route.continue()
  })
  const button = page.getByRole('button', { name: 'Increment' })

  try {
    await page.goto(`${origin}${ROUTE}`, { waitUntil: 'commit' })
    await expect(page.getByRole('status')).toHaveText('Count: 7')
    const serverButton = await button.elementHandle()
    script.resolve(true)

    await expect(page.locator('#app')).toHaveAttribute('data-hydrated', '')
    expect(await serverButton.evaluate((element) => element === document.querySelector('#app button'))).toBe(true)
    await button.press('Enter')
    await expect(page.getByRole('status')).toHaveText('Count: 8')
  } finally {
    script.resolve(true)
  }
})
