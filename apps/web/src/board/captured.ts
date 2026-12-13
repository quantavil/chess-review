/**
 * Captured pieces and material for the player bars, from a FEN alone.
 *
 * A captured list is what is missing from the starting set, so a promoted piece never
 * appears as a capture; the material score is the plain sum of what is on the board
 * (pawn 1, knight/bishop 3, rook 5, queen 9), which stays honest after promotions.
 */

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }
const STARTING: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 }
const ORDER = ['q', 'r', 'b', 'n', 'p'] as const

function counts(fen: string): Record<'w' | 'b', Record<string, number>> {
  const out: Record<'w' | 'b', Record<string, number>> = { w: {}, b: {} }
  for (const ch of fen.split(' ')[0] ?? '') {
    const piece = ch.toLowerCase()
    if (!(piece in VALUES)) continue
    const side = ch === piece ? 'b' : 'w'
    out[side][piece] = (out[side][piece] ?? 0) + 1
  }
  return out
}

/** Pieces `side` has captured (the opponent's missing men), heaviest first, as FEN letters. */
export function capturedBy(fen: string, side: 'w' | 'b'): string[] {
  const mine = counts(fen)[side === 'w' ? 'b' : 'w']
  const out: string[] = []
  for (const piece of ORDER) {
    const missing = Math.max(0, (STARTING[piece] ?? 0) - (mine[piece] ?? 0))
    out.push(...Array.from({ length: missing }, () => piece))
  }
  return out
}

/** Material from White's side in pawns: positive is White ahead. */
export function materialDiff(fen: string): number {
  const c = counts(fen)
  let diff = 0
  for (const piece of ORDER) {
    diff += ((c.w[piece] ?? 0) - (c.b[piece] ?? 0)) * VALUES[piece]!
  }
  return diff
}
