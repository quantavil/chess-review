import { LABELS } from '@chessreview/core'
import { describe, expect, it } from 'vitest'
import { MARKS } from '../src/shell/format'

describe('move marks', () => {
  it('gives every label a badge colour, chess.com style', () => {
    for (const label of LABELS) {
      expect(MARKS[label].color).toMatch(/^var\(--/)
    }
  })

  it('keeps the Lichess text glyphs where Lichess has them', () => {
    expect(MARKS.Brilliant.glyph).toBe('!!')
    expect(MARKS.Great.glyph).toBe('!')
    expect(MARKS.Inaccuracy.glyph).toBe('?!')
    expect(MARKS.Mistake.glyph).toBe('?')
    expect(MARKS.Blunder.glyph).toBe('??')
    expect(MARKS.Best.glyph).toBe('')
    expect(MARKS.Book.glyph).toBe('')
  })

  it('colours a miss apart from a plain mistake', () => {
    expect(MARKS.Miss.color).not.toBe(MARKS.Mistake.color)
  })
})
