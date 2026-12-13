import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { openReview, setUp } from './support'

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
}

for (const scheme of ['dark', 'light'] as const) {
  test(`screens pass the automated accessibility checks, ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    await setUp(page)
    await page.goto('/')
    await expect(page.getByRole('textbox', { name: 'Username' })).toBeVisible()
    await expectAccessible(page)

    await openReview(page)
    await page.getByRole('group', { name: 'Turning points' }).getByRole('button').first().click()
    await expectAccessible(page)

    await page.goto('/#/')
    await expect(page.getByRole('button', { name: /Legal – Saint Brie/ })).toBeVisible()
    await expectAccessible(page)

    await page.goto('/#/puzzles')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expectAccessible(page)

    await page.goto('/#/play')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your move')
    await expectAccessible(page)
  })
}
