import { expect, test } from '@playwright/test'
import { clickSquare, LEGAL, openReview, setUp } from './support'

test('an import link opens a review that starts from where the game turned', async ({ page }) => {
  const problems = await setUp(page)
  await openReview(page, 'Black')

  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveCount(1)
  await expect(page).toHaveURL(/#\/review\/[0-9a-f]{16}\?u=Black$/)
  const turns = page.getByRole('group', { name: 'Turning points' })
  await expect(page.getByRole('group', { name: 'Move classifications' })).toBeVisible()
  await turns.getByRole('button', { name: /Bxd1/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('5… Bxd1')
  await expect(page.getByText('· you')).toHaveCount(1)
  expect(problems).toEqual([])
})

test('the plain pgn= link works too', async ({ page }) => {
  const problems = await setUp(page)
  await page.goto(`/#/import?pgn=${encodeURIComponent(LEGAL)}`)
  await expect(page.getByRole('group', { name: 'Turning points' })).toBeVisible()
  expect(problems).toEqual([])
})

test('a broken link says so', async ({ page }) => {
  await setUp(page)
  await page.goto('/#/import?z=not-a-token')
  await expect(page.getByRole('alert')).toContainText('can’t be opened')
})

test('the keyboard steps through the game, and a better move can be tried on the board', async ({ page }) => {
  const problems = await setUp(page)
  await openReview(page)
  const heading = page.getByRole('heading', { level: 1 })

  await page.keyboard.press('End')
  await expect(heading).toContainText('7. Nd5#')
  await page.keyboard.press('ArrowLeft')
  await expect(heading).toContainText('6… Ke7')
  await page.keyboard.press('Home')

  await page.getByRole('group', { name: 'Turning points' }).getByRole('button', { name: /Bxd1/ }).click()
  await page.getByRole('button', { name: 'Try it yourself' }).click()
  await expect(heading).toHaveText('Your turn')
  await clickSquare(page, 'd6')
  await clickSquare(page, 'e5')
  await expect(heading).toHaveText(/That’s the engine’s move|Your line/)
  await expect(page.getByText(/Evaluation [+−M]/)).toBeVisible()
  await page.getByRole('button', { name: 'Back to the game' }).click()
  await expect(heading).toContainText('5… Bxd1')
  expect(problems).toEqual([])
})

test('every move carries a classification badge, and saving is local only', async ({ page }) => {
  await setUp(page)
  await openReview(page)

  // Légal's mate has 13 moves; each one gets exactly one badge in the move list.
  // CSS locator, not role: the move list is hidden on phones, and getByRole skips hidden nodes.
  const moves = page.locator('button.move')
  await expect(moves).toHaveCount(13)
  await expect(moves.locator('.badge')).toHaveCount(13)
  const blunder = moves.filter({ hasText: 'Bxd1' }).locator('.badge')
  await expect(blunder).toHaveCount(1)
  await expect(blunder).toHaveAttribute('title', 'Blunder')

  // The headline panel shows the current move's badge too.
  await page.keyboard.press('End')
  await expect(page.getByRole('heading', { level: 1 }).locator('.badge')).toHaveCount(1)

  // And the badge is pinned on the board, on the piece that just moved (Bxd1 lands on d1).
  await page.getByRole('group', { name: 'Turning points' }).getByRole('button', { name: /Bxd1/ }).click()
  const onBoard = page.locator('.board-badge .badge')
  await expect(onBoard).toBeVisible()
  await expect(onBoard).toHaveAttribute('title', 'Blunder')
  const board = await page.locator('.board').boundingBox()
  const badgeBox = await page.locator('.board-badge').boundingBox()
  if (!board || !badgeBox) throw new Error('board or badge has no box')
  // Inside the destination square (d1: 4th file of 8, bottom rank), near its top-right corner.
  expect(badgeBox.x).toBeGreaterThan(board.x + board.width * 0.375)
  expect(badgeBox.x + badgeBox.width).toBeLessThan(board.x + board.width * 0.5)
  expect(badgeBox.y).toBeGreaterThan(board.y + board.height * 0.875)
  expect(badgeBox.y + badgeBox.height).toBeLessThan(board.y + board.height)

  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByText(/saved only on this device/)).toBeVisible()

  // Board colours are a setting now, applied to the root element.
  await page.getByRole('button', { name: 'Green board' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-board', 'green')
  await page.getByRole('button', { name: 'Brown board' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-board', 'brown')
})

test('a review is still there after a reload', async ({ page }) => {
  await setUp(page)
  await openReview(page)
  await page.reload()
  await expect(page.getByRole('group', { name: 'Turning points' })).toBeVisible()
  await page.goto('/#/')
  await expect(page.getByRole('button', { name: /Legal – Saint Brie/ })).toBeVisible()
})
