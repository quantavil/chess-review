import { describe, expect, it } from 'vitest'
import { applyMove, resolveMove, resultText, START_FEN } from '../src/play/model'

describe('play moves', () => {
  it('resolves a drag to a legal UCI move, and rejects illegal ones', () => {
    expect(resolveMove(START_FEN, 'e2', 'e4')).toBe('e2e4')
    expect(resolveMove(START_FEN, 'e2', 'e5')).toBeNull()
  })

  it('promotes to a queen when only the two squares are known', () => {
    const fen = '8/P7/8/8/8/8/k6K/8 w - - 0 1'
    expect(resolveMove(fen, 'a7', 'a8')).toBe('a7a8q')
  })

  it('applies a move and names the result from the human side', () => {
    const after = applyMove(START_FEN, 'e2e4')
    expect(after?.san).toBe('e4')
    expect(resultText(START_FEN, 'w')).toBeNull()
    // Fool's mate, played out: 1. f3 e5 2. g4 Qh4#
    let fen = START_FEN
    for (const uci of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) fen = applyMove(fen, uci)!.after
    expect(resultText(fen, 'w')).toBe('Computer wins')
    expect(resultText(fen, 'b')).toBe('You win')
  })
})
