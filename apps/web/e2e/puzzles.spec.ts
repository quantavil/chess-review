import { expect, type Page, test } from '@playwright/test'
import { clickSquare, openReview, setUp, sidewaysOverflow } from './support'

/** Writes a puzzle straight into storage, so the test does not depend on the engine finding one. */
async function seedPuzzle(page: Page) {
  await page.evaluate(
    () =>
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
              line: ['e2e4', 'e7e5'],
              loss: 30,
              winBefore: 80,
              phase: 'opening',
              bestWin: 80,
              gap: 40,
            },
            progress: { box: 0, due: 0, attempts: 0, solved: 0, lastAt: null },
          })
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
        }
      }),
  )
}

test('a mistake from your own game is asked as a puzzle', async ({ page }) => {
  const problems = await setUp(page)
  await openReview(page, 'White')
  await seedPuzzle(page)
  await page.goto('/#/puzzles')
  const heading = page.getByRole('heading', { level: 1 })
  await expect(heading).toHaveText('Find the best move for White')
  expect(await sidewaysOverflow(page)).toBe(0)

  await clickSquare(page, 'd2')
  await clickSquare(page, 'd4')
  await expect(page.getByText('That is not the best move.')).toBeVisible()

  await page.getByRole('textbox', { name: 'Or type your move' }).fill('e4')
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(heading).toHaveText('Correct')
  await expect(page.getByRole('link', { name: 'Open the game' })).toBeVisible()
  expect(problems).toEqual([])
})
