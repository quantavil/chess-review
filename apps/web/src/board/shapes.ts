import { type Explanation, positionKey, replay } from '@chessreview/core'
import type { DrawShape } from '@lichess-org/chessground/draw'
import type { Key } from '@lichess-org/chessground/types'

/** Top-left corner of a square, in percent of the board size, for the given orientation. */
export function squareOrigin(square: string, flipped: boolean): { x: number; y: number } {
  const file = square.charCodeAt(0) - 97
  const rank = 8 - Number(square[1])
  return {
    x: (flipped ? 7 - file : file) * 12.5,
    y: (flipped ? 7 - rank : rank) * 12.5,
  }
}

/** Width of the classification badge pinned to a square, in percent of the board size. */
export const BOARD_BADGE_SIZE = 5.2

/**
 * Top-left corner of the badge for the move that landed on `square`, in percent: inside the
 * square's top-right corner (Chess.com pins its classification badge there, on the piece).
 */
export function boardBadgeOrigin(square: string, flipped: boolean): { left: number; top: number } {
  const { x, y } = squareOrigin(square, flipped)
  return { left: x + 12.5 - BOARD_BADGE_SIZE - 0.5, top: y + 0.5 }
}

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
