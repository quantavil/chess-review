import type { MoveReview, Review } from '@chessreview/core'
import { describe, expect, it } from 'vitest'
import {
  clocksAt,
  commentary,
  graphSummary,
  headline,
  labelCounts,
  reviewPgn,
  sideFor,
  turningPoints,
} from '../src/review/model'

const move = (ply: number, san: string, over: Partial<MoveReview> = {}): MoveReview =>
  ({
    ply,
    number: Math.ceil(ply / 2),
    color: ply % 2 ? 'w' : 'b',
    san,
    uci: 'a2a3',
    bestSan: 'Nf3',
    bestUci: 'g1f3',
    label: 'Best',
    loss: 0,
    winBefore: 50,
    winAfter: 50,
    gap: null,
    clockMs: null,
    ...over,
  }) as MoveReview

const game = (moves: MoveReview[], winSeries: number[] = []) => ({ moves, winSeries }) as unknown as Review

describe('turningPoints', () => {
  const moves = [
    move(1, 'a3', { label: 'Mistake', loss: 12, winBefore: 60, winAfter: 48 }),
    move(2, 'b6', { label: 'Inaccuracy', loss: 9 }),
    move(3, 'g4', { label: 'Blunder', loss: 41, winBefore: 55, winAfter: 14 }),
    move(4, 'f5', { label: 'Blunder', loss: 30, winBefore: 80, winAfter: 50 }),
    move(5, 'h4', { label: 'Mistake', loss: 15 }),
  ]

  it('takes the costliest errors, in game order, and leaves inaccuracies out', () => {
    expect(turningPoints(game(moves), null).map((t) => t.move.san)).toEqual(['g4', 'f5', 'h4'])
  })

  it("speaks to the reader about their own moves and calls the opponent's their chance", () => {
    expect(turningPoints(game(moves), 'white').map((t) => t.note)).toEqual([
      'you: 55% → 14%',
      'your chance',
      'you: 50% → 50%',
    ])
    expect(turningPoints(game(moves), null)[1]!.note).toBe('Black: 80% → 50%')
  })
})

describe('headline', () => {
  const blunder = (winBefore: number, winAfter: number) =>
    move(94, 'Nd2', { label: 'Blunder', winBefore, winAfter })

  it('says what an error did to the game', () => {
    expect(headline(blunder(93, 28), 'black')).toBe('47… Nd2 loses your advantage')
    expect(headline(blunder(93, 28), null)).toBe('47… Nd2 loses Black’s advantage')
    expect(headline(blunder(90, 70), 'black')).toBe('47… Nd2 gives up part of the lead')
    expect(headline(blunder(50, 10), 'black')).toBe('47… Nd2 gives White the advantage')
    expect(headline(blunder(50, 10), 'white')).toBe('47… Nd2 gives you the advantage')
    expect(headline(blunder(20, 2), 'black')).toBe('47… Nd2 makes a bad position worse')
  })

  it('names other labels plainly', () => {
    expect(headline(move(1, 'e4', { label: 'Book' }), 'white')).toBe('1. e4 is a book move')
  })
})

describe('commentary', () => {
  it('puts the tactic first, then what it cost, speaking to the reader', () => {
    const m = move(3, 'g4', { label: 'Blunder', loss: 41 })
    const tactic = { text: 'It allows a fork.' } as Parameters<typeof commentary>[3]
    expect(commentary(m, 'white', '', tactic)).toBe('It allows a fork. It cost you 41% of win chance.')
    expect(commentary(m, 'black', '', null)).toBe('It cost White 41% of win chance. Nf3 was best.')
  })
})

describe('graphSummary', () => {
  it('names the start, the end and the three biggest swings, in game order', () => {
    const moves = ['e4', 'Qh4', 'Nc3', 'Qxf2', 'Kxf2', 'g6'].map((san, i) => move(i + 1, san))
    expect(graphSummary(game(moves, [50, 52, 30, 31, 80, 70, 99]))).toBe(
      "White's win chance over the game, from 50% to 99%. Biggest swings: 1… Qh4 (down 22%), 2… Qxf2 (up 49%), 3… g6 (up 29%).",
    )
  })

  it('says when nothing swung', () => {
    expect(graphSummary(game([move(1, 'e4')], [50, 51]))).toContain('No move swung it by 10% or more.')
  })
})

describe('clocksAt', () => {
  it('gives each side the last clock it had by that ply', () => {
    const r = game([move(1, 'e4', { clockMs: 59_000 }), move(2, 'e5', { clockMs: 58_000 }), move(3, 'Nf3')])
    expect(clocksAt(r, 1)).toEqual({ white: 59_000, black: null })
    expect(clocksAt(r, 3)).toEqual({ white: 59_000, black: 58_000 })
  })
})

describe('labelCounts', () => {
  it('counts only the reader’s moves, best label first, skipping the rest', () => {
    const moves = [
      move(1, 'e4', { label: 'Book' }),
      move(2, 'e5', { label: 'Blunder' }),
      move(3, 'Nf3', { label: 'Brilliant' }),
      move(4, 'Nc6', { label: 'Mistake' }),
      move(5, 'Bc4', { label: 'Book' }),
    ]
    expect(labelCounts(game(moves), 'white')).toEqual([
      { label: 'Brilliant', count: 1 },
      { label: 'Book', count: 2 },
    ])
    expect(labelCounts(game(moves), null)).toEqual([
      { label: 'Brilliant', count: 1 },
      { label: 'Book', count: 2 },
    ])
  })
})

describe('reviewPgn', () => {
  it('rebuilds the game from its moves and headers', () => {
    const r = {
      moves: [move(1, 'e4'), move(2, 'e5')],
      headers: { White: 'Legal', Black: 'Saint Brie', Result: '1-0' },
    } as unknown as Review
    const pgn = reviewPgn(r)
    expect(pgn).toContain('[White "Legal"]')
    expect(pgn).toContain('1. e4 e5 1-0')
  })
})

describe('sideFor', () => {
  const r = { white: 'Hikaru', black: 'Bob' } as Review

  it("takes a player's name, or the side the userscript link names", () => {
    expect(sideFor(r, 'bob')).toBe('black')
    expect(sideFor(r, 'Black')).toBe('black')
    expect(sideFor(r, 'White')).toBe('white')
    expect(sideFor(r, 'someone else')).toBeNull()
    expect(sideFor(r, null)).toBeNull()
  })

  it('prefers a player whose name is literally the other side', () => {
    expect(sideFor({ white: 'Black', black: 'Bob' } as Review, 'Black')).toBe('white')
  })
})
