import { expect, test } from '@playwright/test'
import { clickSquare, setUp, sidewaysOverflow } from './support'

test('you can play a move and the computer answers on this device', async ({ page }) => {
  const problems = await setUp(page)
  await page.goto('/#/play')
  const heading = page.getByRole('heading', { level: 1 })
  await expect(heading).toHaveText('Your move')
  expect(await sidewaysOverflow(page)).toBe(0)

  await clickSquare(page, 'e2')
  await clickSquare(page, 'e4')
  const played = page.locator('.moves')
  await expect(played).toContainText('e4')
  await expect(heading).toHaveText('Computer is thinking…')

  // The engine replies by itself, then it is your move again.
  await expect(heading).toHaveText('Your move', { timeout: 90_000 })
  await expect(played).toContainText(/e4\s*[A-Za-z]/)
  expect(problems).toEqual([])
})

test('the strength choice applies, and a finished game can be reviewed', async ({ page }) => {
  const problems = await setUp(page)
  await page.goto('/#/play')

  // The bot levels are a labelled choice; Casual is the strength the game always had.
  const strength = page.getByRole('group', { name: 'Computer strength' })
  await expect(strength.getByRole('button', { name: 'Casual' })).toHaveAttribute('aria-pressed', 'true')
  await strength.getByRole('button', { name: 'Gentle' }).click()
  await expect(strength.getByRole('button', { name: 'Gentle' })).toHaveAttribute('aria-pressed', 'true')

  await clickSquare(page, 'e2')
  await clickSquare(page, 'e4')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your move', { timeout: 90_000 })

  await page.getByRole('button', { name: /Resign/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You resigned. Computer wins.')
  await page.getByRole('button', { name: 'Review this game' }).click()
  await expect(page.getByRole('group', { name: 'Turning points' })).toBeVisible()
  expect(problems).toEqual([])
})
