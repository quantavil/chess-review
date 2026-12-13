import { describe, expect, it } from 'vitest'
import { capturedBy, materialDiff } from '../src/board/captured'
import { START_FEN } from '../src/play/model'

describe('capturedBy', () => {
  it('finds nothing captured in the starting position', () => {
    expect(capturedBy(START_FEN, 'w')).toEqual([])
    expect(capturedBy(START_FEN, 'b')).toEqual([])
    expect(materialDiff(START_FEN)).toBe(0)
  })

  it('lists the opponent pieces that are gone, heaviest first', () => {
    // Black is missing its queen and its e-pawn; White is whole (the e-pawn and g1 knight moved).
    const fen = 'rnb1kbnr/pppp1ppp/8/8/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 0 2'
    expect(capturedBy(fen, 'w')).toEqual(['q', 'p'])
    expect(capturedBy(fen, 'b')).toEqual([])
  })

  it('scores material from the pieces on the board', () => {
    const fen = 'rnb1kbnr/pppp1ppp/8/8/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 0 2'
    expect(materialDiff(fen)).toBe(10)
  })

  it('does not call a promoted piece a capture, but counts its material', () => {
    // White's a-pawn is a queen on a8 and the original queen is gone; Black is whole.
    const fen = 'Qnbqkbnr/pppppppp/r7/8/8/8/1PPPPPPP/RNB1KBNR b KQ - 0 2'
    expect(capturedBy(fen, 'w')).toEqual([])
    expect(capturedBy(fen, 'b')).toEqual(['p'])
    expect(materialDiff(fen)).toBe(-1)
  })
})
