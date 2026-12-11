import type { Review, Side } from '../types'

/** YYYY-MM-DD from a PGN date ("2024.03.07"), or null when it is missing or partial. */
export function isoDate(h: Record<string, string>): string | null {
  const raw = h.UTCDate ?? h.Date ?? h.EndDate ?? ''
  const m = /^(\d{4})[.-](\d{2})[.-](\d{2})$/.exec(raw)
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The player's side in a game, if they played it. */
export function sideOf(review: Review, player: string): Side | null {
  if (same(review.white, player)) return 'white'
  if (same(review.black, player)) return 'black'
  return null
}

/** The players in a set of reviews (or lightweight metadata rows), most games first, for choosing whose puzzles to show. */
export function playersIn(
  reviews: readonly Pick<Review, 'white' | 'black'>[],
): Array<{ name: string; games: number }> {
  const count = new Map<string, { name: string; games: number }>()
  for (const r of reviews) {
    for (const name of [r.white, r.black]) {
      if (!name || name === '?') continue
      const key = name.toLowerCase()
      const hit = count.get(key) ?? { name, games: 0 }
      hit.games++
      count.set(key, hit)
    }
  }
  return [...count.values()].sort((a, b) => b.games - a.games || a.name.localeCompare(b.name))
}
