import { type Explanation, positionKey, replay } from '@chessreview/core'
import type { DrawShape } from '@lichess-org/chessground/draw'
import type { Key } from '@lichess-org/chessground/types'

export const arrow = (uci: string, brush: 'green' | 'red' | 'blue'): DrawShape => ({
  orig: uci.slice(0, 2) as Key,
  dest: uci.slice(2, 4) as Key,
  brush,
})

/**
 * Draws a tactic only on a position it belongs to: the one just before its key move (an arrow for
 * the move, circles on the squares involved) or just after it (the circles alone). On any other
 * position the squares would point at the wrong pieces, so nothing is drawn.
 */
export function tacticShapes(e: Explanation | null, shownFen: string): DrawShape[] {
  if (!e) return []
  const shown = positionKey(shownFen)
  const rings: DrawShape[] = e.squares.map((s) => ({ orig: s as Key, brush: 'blue' }))
  if (e.at < 0) return positionKey(e.fen) === shown ? rings : []
  const key = replay(e.fen, e.line.slice(0, e.at + 1))[e.at]
  if (!key) return []
  if (positionKey(key.before) === shown) {
    return [arrow(key.uci, e.perspective === 'allowed' ? 'red' : 'green'), ...rings]
  }
  return positionKey(key.after) === shown ? rings : []
}
