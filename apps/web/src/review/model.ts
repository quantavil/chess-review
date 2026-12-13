import {
  type Color,
  type Explanation,
  isKeyMoment,
  type MoveReview,
  moveName,
  type Review,
  type Side,
  sideOf,
} from '@chessreview/core'

const sideOfColor = (c: Color): Side => (c === 'w' ? 'white' : 'black')
const SIDE_NAME: Record<Color, string> = { w: 'White', b: 'Black' }
const pct = (v: number) => `${Math.round(v)}%`

/** The reader's side: `me` is a player's name, or (in links from the userscript) "White" or "Black". */
export function sideFor(review: Review, me: string | null): Side | null {
  if (!me) return null
  const named = sideOf(review, me)
  if (named) return named
  const side = me.toLowerCase()
  return side === 'white' || side === 'black' ? side : null
}

export interface TurningPoint {
  ply: number
  move: MoveReview
  /** What it meant, from the reader's side when it is known. */
  note: string
}

/** The costliest errors of the game, at most `count`, in the order they happened. */
export function turningPoints(review: Review, me: Side | null, count = 3): TurningPoint[] {
  return review.moves
    .filter((m) => isKeyMoment(m.label))
    .sort((a, b) => b.loss - a.loss)
    .slice(0, count)
    .sort((a, b) => a.ply - b.ply)
    .map((move) => {
      const mover = sideOfColor(move.color)
      const odds = `${pct(move.winBefore)} → ${pct(move.winAfter)}`
      const note =
        me === null ? `${SIDE_NAME[move.color]}: ${odds}` : mover === me ? `you: ${odds}` : 'your chance'
      return { ply: move.ply, move, note }
    })
}

/** The explanation's heading: the move, and what it did to the game. */
export function headline(m: MoveReview, me: Side | null): string {
  const mine = sideOfColor(m.color) === me
  const owner = mine ? 'your' : `${SIDE_NAME[m.color]}’s`
  const opponent = SIDE_NAME[m.color === 'w' ? 'b' : 'w']
  const them = me === null || mine ? opponent : 'you'
  const what = () => {
    if (isKeyMoment(m.label)) {
      if (m.winBefore >= 65) return m.winAfter < 65 ? `loses ${owner} advantage` : 'gives up part of the lead'
      if (m.winBefore <= 35) return 'makes a bad position worse'
      if (m.winAfter <= 35) return `gives ${them} the advantage`
      return m.label === 'Miss' ? 'misses a chance' : `is a ${m.label.toLowerCase()}`
    }
    const plain = {
      Brilliant: 'is brilliant',
      Great: 'is the only good move',
      Book: 'is a book move',
      Best: 'is the best move',
      Excellent: 'is excellent',
      Good: 'is a good move',
      Inaccuracy: 'is an inaccuracy',
    }
    return plain[m.label as keyof typeof plain]
  }
  return `${moveName(m)} ${what()}`
}

/** A move's commentary: the tactic behind it when one was found, then what it cost or saved. */
export function commentary(
  m: MoveReview,
  me: Side | null,
  opening: string,
  tactic: Explanation | null,
): string {
  const who = sideOfColor(m.color) === me ? 'you' : SIDE_NAME[m.color]
  const cost = m.loss < 1 ? 'less than 1%' : pct(m.loss)
  const best = m.bestSan && m.bestUci !== m.uci ? `${m.bestSan} was best.` : ''
  const why = tactic ? `${tactic.text} ` : ''
  switch (m.label) {
    case 'Brilliant':
      return tactic?.text ?? 'A sacrifice that works out. The engine rates it among the best moves here.'
    case 'Great': {
      const gap = m.gap ? ` The next best would have cost ${who} ${pct(m.gap)} of win chance.` : ''
      return tactic ? `${tactic.text}${gap}` : `The only move that held the position.${gap}`
    }
    case 'Book':
      return `A known opening move${opening ? `: ${opening}` : ''}.`
    case 'Best':
      return 'The engine’s top choice.'
    case 'Miss':
      return tactic
        ? `${why}It cost ${who} ${cost} of win chance.`
        : `The last move gave ${who} a chance and this one let it go, costing ${cost} of win chance. ${best}`.trim()
    default:
      return tactic
        ? `${why}It cost ${who} ${cost} of win chance.`
        : `It cost ${who} ${cost} of win chance. ${best}`.trim()
  }
}

/** The graph in words: where White's win chance started and ended, and the moves that moved it most. */
export function graphSummary(review: Review): string {
  const ws = review.winSeries
  const swings = review.moves
    .map((m) => ({ m, d: (ws[m.ply] ?? 50) - (ws[m.ply - 1] ?? 50) }))
    .filter((s) => Math.abs(s.d) >= 10)
    .sort((a, b) => Math.abs(b.d) - Math.abs(a.d))
    .slice(0, 3)
    .sort((a, b) => a.m.ply - b.m.ply)
  const list = swings.map((s) => `${moveName(s.m)} (${s.d > 0 ? 'up' : 'down'} ${pct(Math.abs(s.d))})`)
  const moves = list.length ? `Biggest swings: ${list.join(', ')}.` : 'No move swung it by 10% or more.'
  return `White's win chance over the game, from ${pct(ws[0] ?? 50)} to ${pct(ws.at(-1) ?? 50)}. ${moves}`
}

const LABEL_ORDER = [
  'Brilliant',
  'Great',
  'Best',
  'Excellent',
  'Good',
  'Book',
  'Inaccuracy',
  'Mistake',
  'Miss',
  'Blunder',
] as const

/** How the reader's moves were classified, best first; only labels that occurred. */
export function labelCounts(
  review: Review,
  me: Side | null,
): { label: (typeof LABEL_ORDER)[number]; count: number }[] {
  const side: Side = me ?? 'white'
  const wanted: Color = side === 'white' ? 'w' : 'b'
  return LABEL_ORDER.map((label) => ({
    label,
    count: review.moves.filter((m) => m.color === wanted && m.label === label).length,
  })).filter((c) => c.count > 0)
}

/** The reviewed game as PGN, from its recorded moves and result header. */
export function reviewPgn(review: Review): string {
  const result = review.headers.Result ?? '*'
  const headers = Object.entries(review.headers).map(([k, v]) => `[${k} "${v}"]`)
  if (!review.headers.Result) headers.push(`[Result "${result}"]`)
  const body = review.moves.map((m) => (m.color === 'w' ? `${m.number}. ${m.san}` : m.san)).join(' ')
  return `${headers.join('\n')}\n\n${body ? `${body} ` : ''}${result}\n`
}

/** The time left on each side's clock after `ply` moves; null where the PGN has no clock for it. */
export function clocksAt(review: Review, ply: number): Record<Side, number | null> {
  const left: Record<Side, number | null> = { white: null, black: null }
  for (const m of review.moves.slice(0, ply)) {
    if (m.clockMs !== null) left[sideOfColor(m.color)] = m.clockMs
  }
  return left
}
