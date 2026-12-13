import { expect, test } from '@playwright/test'
import { json, LEGAL, setUp } from './support'

test('lists games from chess.com and reviews one', async ({ page }) => {
  const problems = await setUp(page)
  await page.route('https://api.chess.com/**', (route) => {
    const url = route.request().url()
    if (url.includes('/nobody-here/')) return json(route, { message: 'not found' }, 404)
    if (url.endsWith('/archives')) {
      return json(route, { archives: ['https://api.chess.com/pub/player/legal/games/2026/11'] })
    }
    return json(route, {
      games: [
        {
          url: 'https://www.chess.com/game/live/1',
          pgn: LEGAL,
          rules: 'chess',
          time_class: 'blitz',
          time_control: '180',
          end_time: 1_796_000_000,
          white: { username: 'Legal', rating: 1800, result: 'win' },
          black: { username: 'Saint Brie', rating: 1500, result: 'checkmated' },
        },
      ],
    })
  })
  await page.goto('/')
  const user = page.getByRole('textbox', { name: 'Username' })

  await user.fill('nobody-here')
  await page.getByRole('button', { name: 'Load games' }).click()
  await expect(page.getByRole('alert')).toContainText('no player named')

  await user.fill('Legal')
  await page.getByRole('button', { name: 'Load games' }).click()
  const row = page.getByRole('button', { name: /Legal – Saint Brie/ })
  await expect(row).toContainText('Blitz 3+0')
  await expect(row).toContainText('Won')
  await row.click()
  await expect(page.getByRole('group', { name: 'Turning points' })).toBeVisible()

  await page.goto('/#/')
  await expect(row).toContainText('accuracy')

  // The filter chips narrow the list by result, from the reader's side.
  const filters = page.getByRole('group', { name: 'Filter games' })
  await filters.getByRole('button', { name: 'Lost' }).click()
  await expect(page.getByText('No games match this filter.')).toBeVisible()
  await filters.getByRole('button', { name: 'Won' }).click()
  await expect(row).toBeVisible()
  // The 404 above is the only thing the browser may complain about.
  expect(problems.filter((p) => !p.includes('404'))).toEqual([])
})

test('shows a long month a page at a time', async ({ page }) => {
  await setUp(page)
  const game = (n: number) => ({
    url: `https://www.chess.com/game/live/${n}`,
    pgn: LEGAL,
    rules: 'chess',
    time_class: 'blitz',
    time_control: '180',
    end_time: 1_796_000_000 - n,
    white: { username: 'Legal', result: 'win' },
    black: { username: `Rival ${n}`, result: 'checkmated' },
  })
  await page.route('https://api.chess.com/**', (route) =>
    route.request().url().endsWith('/archives')
      ? json(route, { archives: ['https://api.chess.com/pub/player/legal/games/2026/11'] })
      : json(route, { games: Array.from({ length: 40 }, (_, n) => game(n)) }),
  )
  await page.goto('/')
  await page.getByRole('textbox', { name: 'Username' }).fill('Legal')
  await page.getByRole('button', { name: 'Load games' }).click()
  const rows = page.getByRole('button', { name: /Legal – Rival/ })
  await expect(rows).toHaveCount(30)
  await page.getByRole('button', { name: 'Load more' }).click()
  await expect(rows).toHaveCount(40)
  await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0)
})

test('lists games from Lichess', async ({ page }) => {
  const problems = await setUp(page)
  await page.route('https://lichess.org/**', (route) =>
    route.fulfill({
      contentType: 'application/x-ndjson',
      headers: { 'access-control-allow-origin': '*' },
      body: `${JSON.stringify({
        id: 'abcd1234',
        variant: 'standard',
        speed: 'rapid',
        status: 'mate',
        createdAt: 1_796_000_000_000,
        lastMoveAt: 1_796_000_100_000,
        winner: 'white',
        clock: { initial: 600, increment: 0 },
        players: { white: { user: { name: 'Legal' } }, black: { user: { name: 'Saint Brie' } } },
        pgn: LEGAL,
      })}\n`,
    }),
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Lichess' }).click()
  await page.getByRole('textbox', { name: 'Username' }).fill('Legal')
  await page.getByRole('button', { name: 'Load games' }).click()
  await expect(page.getByRole('button', { name: /Legal – Saint Brie/ })).toContainText('Rapid 10+0')
  expect(problems).toEqual([])
})
