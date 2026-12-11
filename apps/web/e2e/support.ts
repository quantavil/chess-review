import { deflateRawSync } from 'node:zlib'
import { expect, type Page, type Route } from '@playwright/test'

/** Légal's mate: 5…Bxd1?? takes the queen and walks into mate in two. */
export const LEGAL = `[White "Legal"]
[Black "Saint Brie"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5# 1-0`

/** The link the userscript opens: the PGN, raw-deflated and base64url-encoded, in the fragment. */
const importLink = (pgn: string, side?: 'White' | 'Black') =>
  `/#/import?z=${deflateRawSync(Buffer.from(pgn)).toString('base64url')}${side ? `&u=${side}` : ''}`

/** Starts a test with quick analysis, and collects console errors and Content-Security-Policy violations. */
export async function setUp(page: Page): Promise<string[]> {
  const problems: string[] = []
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`))
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
  await page.addInitScript(() => {
    if (!localStorage.getItem('chess-review.prefs')) {
      localStorage.setItem('chess-review.prefs', JSON.stringify({ preset: 'quick' }))
    }
    document.addEventListener('securitypolicyviolation', (e) =>
      console.error(`CSP ${e.violatedDirective} blocked ${e.blockedURI}`),
    )
  })
  return problems
}

export async function openReview(page: Page, side: 'White' | 'Black' = 'White') {
  await page.goto(importLink(LEGAL, side))
  await expect(page.getByRole('group', { name: 'Turning points' })).toBeVisible()
}

/** Clicks a square of the board on screen, for a board seen from `side`. */
export async function clickSquare(page: Page, square: string, side: 'White' | 'Black' = 'White') {
  const box = (await page.locator('cg-board').first().boundingBox())!
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1]) - 1
  const col = side === 'White' ? file : 7 - file
  const row = side === 'White' ? 7 - rank : rank
  await page.mouse.click(box.x + ((col + 0.5) * box.width) / 8, box.y + ((row + 0.5) * box.height) / 8)
}

export const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify(body),
  })

/** How far the page can be scrolled sideways, which it never should. */
export const sidewaysOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
