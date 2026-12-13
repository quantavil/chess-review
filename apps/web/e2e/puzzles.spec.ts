import { expect, type Page, test } from '@playwright/test'
import { clickSquare, openReview, setUp, sidewaysOverflow } from './support'

interface SeedProgress {
  box: number
  due: number
  attempts: number
  solved: number
  lastAt: number | null
}

/** Writes a puzzle straight into storage, so the test does not depend on the engine finding one. */
async function seedPuzzle(
  page: Page,
  seeded: SeedProgress = { box: 0, due: 0, attempts: 0, solved: 0, lastAt: null },
) {
  await page.evaluate(
    (progress) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('chess-review')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const tx = open.result.transaction('puzzles', 'readwrite')
          tx.objectStore('puzzles').put({
            id: 'legal|seeded',
            player: 'legal',
            gameId: 'seeded',
            opponent: 'Saint Brie',
            date: null,
            checkedWith: { depth: 18, nodes: 3_000_000 },
            puzzle: {
              moveIndex: 0,
              fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
              color: 'w',
              solution: 'e2e4',
              solutionSan: 'e4',
              playedUci: 'a2a3',
              playedSan: 'a3',
              label: 'Mistake',
              line: ['e2e4', 'e7e5'],
              loss: 30,
              winBefore: 80,
              phase: 'opening',
              bestWin: 80,
              gap: 40,
            },
            progress,
          })
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
        }
      }),
    seeded,
  )
}

test('a mistake from your own game is asked as a puzzle', async ({ page }) => {
  const problems = await setUp(page)
  await openReview(page, 'White')
  await seedPuzzle(page)
  await page.goto('/#/puzzles')
  const heading = page.getByRole('heading', { level: 1 })
  await expect(heading).toHaveText('Find the best move for White')
  await expect(page.locator('.puzzle .playerbar')).toHaveCount(2)
  expect(await sidewaysOverflow(page)).toBe(0)

  await clickSquare(page, 'd2')
  await clickSquare(page, 'd4')
  await expect(page.getByText('That is not the best move.')).toBeVisible()

  await page.getByRole('textbox', { name: 'Or type your move' }).fill('e4')
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(heading).toHaveText('Correct')
  await expect(page.getByText(/session 0\/1 solved/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open the game' })).toBeVisible()
  expect(problems).toEqual([])
})

test('a puzzle that is not due yet sits in the grid and can be trained early', async ({ page }) => {
  const problems = await setUp(page)
  await openReview(page, 'White')
  await seedPuzzle(page, {
    box: 1,
    due: Date.now() + 24 * 60 * 60 * 1000,
    attempts: 1,
    solved: 1,
    lastAt: Date.now(),
  })
  await page.goto('/#/puzzles')

  await expect(page.getByRole('heading', { name: 'Puzzles' })).toBeVisible()

  // The player choice is a segmented control (no dropdown) and it is remembered.
  const pick = page.getByRole('group', { name: 'Player' })
  await expect(page.getByRole('combobox')).toHaveCount(0)
  await expect(pick.getByRole('button', { name: 'Legal' })).toHaveAttribute('aria-pressed', 'true')
  await pick.getByRole('button', { name: 'Saint Brie' }).click()
  await page.reload()
  await expect(pick.getByRole('button', { name: 'Saint Brie' })).toHaveAttribute('aria-pressed', 'true')
  await pick.getByRole('button', { name: 'Legal' }).click()

  await expect(page.getByText('Nothing is due right now.')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Puzzle progress' }).getByText('coming back')).toBeVisible()
  const tile = page.getByRole('button', { name: /Train puzzle from your game against Saint Brie/ })
  await expect(tile).toBeVisible()
  await tile.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Find the best move for White')
  expect(problems).toEqual([])
})
