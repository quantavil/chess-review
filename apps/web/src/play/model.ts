import { type Color, legalUci, replay, terminal } from '@chessreview/core'

/** One move played from a position, as returned by the core replay. */
export type Step = ReturnType<typeof replay>[number]

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/**
 * The UCI move for a board drag from `from` to `to`, or null when it is not legal here.
 * Promotions resolve to a queen: the drag carries no piece choice, and chessground reports
 * only the two squares.
 */
export function resolveMove(fen: string, from: string, to: string): string | null {
  const legal = legalUci(fen)
  return legal.find((m) => m === from + to) ?? legal.find((m) => m === `${from}${to}q`) ?? null
}

/** Plays one UCI move, or returns undefined when the move is not legal in the position. */
export function applyMove(fen: string, uci: string): Step | undefined {
  return replay(fen, [uci]).at(-1)
}

/** The result of the game at `fen` from the human player's side, or null while it is running. */
export function resultText(fen: string, human: Color): string | null {
  const end = terminal(fen)
  if (!end) return null
  if (end.winner === null) return 'Draw'
  return end.winner === human ? 'You win' : 'Computer wins'
}
