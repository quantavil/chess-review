import { describe, expect, it } from 'vitest'
import { accuracyText, outcomeFor, rowMatches, sideIn, slipFor, speedName } from '../src/games/model'
import { parseRoute, reviewHash } from '../src/shell/route'

describe('games rows', () => {
  it("reads the result from the reader's side", () => {
    expect(sideIn('Hikaru', 'Bob', 'hikaru')).toBe('white')
    expect(sideIn('Hikaru', 'Bob', '')).toBeNull()
    expect(outcomeFor('0-1', 'white')).toEqual({ word: 'Lost', tone: 'lost' })
    expect(outcomeFor('0-1', 'black')).toEqual({ word: 'Won', tone: 'won' })
    expect(outcomeFor('1/2-1/2', null)).toEqual({ word: 'Draw', tone: 'draw' })
    expect(outcomeFor('1-0', null)).toBeNull()
  })

  it('names the speed', () => {
    expect(speedName('bullet', '60+0')).toBe('Bullet 1+0')
    expect(speedName('blitz', '180+2')).toBe('Blitz 3+2')
    expect(speedName('daily', '1/86400')).toBe('Daily')
  })

  it("shows the reader's own slip and accuracy, or the game's when they did not play", () => {
    const slip = { ply: 2, number: 1, color: 'b' as const, san: 'f6', label: 'Blunder' as const, fen: 'f' }
    expect(slipFor({ white: null, black: slip }, 'white')).toBeNull()
    expect(slipFor({ white: null, black: slip }, null)).toBe(slip)
    expect(accuracyText({ white: 70.34, black: 69 }, 'white')).toBe('70.3%')
    expect(accuracyText({ white: 70.6, black: 69 }, null)).toBe('71 – 69')
  })

  it('filters games by reviewed state and by the result from the reader’s side', () => {
    const won = { reviewed: true, outcome: outcomeFor('1-0', 'white') }
    const lost = { reviewed: false, outcome: outcomeFor('0-1', 'white') }
    expect(rowMatches('all', won)).toBe(true)
    expect(rowMatches('reviewed', won)).toBe(true)
    expect(rowMatches('reviewed', lost)).toBe(false)
    expect(rowMatches('to-review', lost)).toBe(true)
    expect(rowMatches('won', won)).toBe(true)
    expect(rowMatches('won', lost)).toBe(false)
    expect(rowMatches('lost', lost)).toBe(true)
    expect(rowMatches('won', { reviewed: false, outcome: null })).toBe(false)
  })
})

describe('routes', () => {
  it('round-trips a review link', () => {
    expect(parseRoute(reviewHash('abc', 'Ann Lee', 7))).toEqual({
      name: 'review',
      id: 'abc',
      me: 'Ann Lee',
      ply: 7,
    })
    expect(parseRoute('#/review/abc')).toEqual({ name: 'review', id: 'abc', me: null, ply: 0 })
  })

  it('knows the import link and falls back to the games list', () => {
    expect(parseRoute('#/import?z=abc&u=White')).toEqual({ name: 'import' })
    expect(parseRoute('#/puzzles')).toEqual({ name: 'puzzles' })
    expect(parseRoute('#/play')).toEqual({ name: 'play' })
    expect(parseRoute('#/review/')).toEqual({ name: 'games' })
    expect(parseRoute('#/insights')).toEqual({ name: 'games' })
    expect(parseRoute('')).toEqual({ name: 'games' })
  })
})
