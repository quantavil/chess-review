import { describe, expect, it } from 'vitest'
import { defaultPlayer } from '../src/puzzles/model'

const players = [
  { name: 'Bryanl106', games: 1 },
  { name: 'Hikaru', games: 1 },
]

describe('defaultPlayer', () => {
  it('takes the first remembered name that has reviewed games, whatever its case', () => {
    expect(defaultPlayer(players, ['hikaru', 'Bryanl106'])).toBe('Hikaru')
    expect(defaultPlayer(players, ['', 'someone else', 'HIKARU'])).toBe('Hikaru')
  })

  it('falls back to whoever has the most games, and to nobody without any', () => {
    expect(defaultPlayer(players, [''])).toBe('Bryanl106')
    expect(defaultPlayer([], ['Hikaru'])).toBeNull()
  })
})
