import { type Color, legalUci, PRESETS, replay, terminal } from '@chessreview/core'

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

/**
 * How hard the computer plays, by search limits alone. No rating is quoted: the
 * mapping from nodes to a number would be a guess, and the honest label is how
 * much of the position the engine gets to look at. The middle level is the
 * quick review preset, so the default game is exactly as strong as it was.
 */
export interface BotLevel {
  id: string
  label: string
  blurb: string
  limits: { depth: number; nodes: number }
}

export const BOT_LEVELS: BotLevel[] = [
  {
    id: 'gentle',
    label: 'Gentle',
    blurb: 'A shallow look: good for learning the moves.',
    limits: { depth: 8, nodes: 20_000 },
  },
  { id: 'casual', label: 'Casual', blurb: 'The quick review search.', limits: PRESETS.quick },
  { id: 'strong', label: 'Strong', blurb: 'The standard review search.', limits: PRESETS.standard },
]

/** The PGN result symbol for a finished (or resigned, or running) game. */
export function resultSymbol(fen: string, human: Color, resigned: boolean): string {
  if (resigned) return human === 'w' ? '0-1' : '1-0'
  const end = terminal(fen)
  if (!end) return '*'
  if (end.winner === null) return '1/2-1/2'
  return end.winner === 'w' ? '1-0' : '0-1'
}

/** The game so far as PGN: headers naming the sides, moves numbered, result at the end. */
export function playPgn(sans: readonly string[], fen: string, human: Color, resigned: boolean): string {
  const white = human === 'w' ? 'You' : 'Computer'
  const black = human === 'w' ? 'Computer' : 'You'
  const result = resultSymbol(fen, human, resigned)
  const body = sans.map((san, i) => (i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ${san}` : san)).join(' ')
  const headers = [
    `[Event "Play vs computer"]`,
    `[Site "chessreview"]`,
    `[White "${white}"]`,
    `[Black "${black}"]`,
    `[Result "${result}"]`,
  ]
  return `${headers.join('\n')}\n\n${body ? `${body} ` : ''}${result}\n`
}
