import type { Side, Sides } from '@chessreview/core'
import type { Slip, Summary } from '../data/db'

export type Outcome = { word: 'Won' | 'Lost' | 'Draw'; tone: 'won' | 'lost' | 'draw' } | null

export function sideIn(white: string, black: string, user: string): Side | null {
  const u = user.trim().toLowerCase()
  if (!u) return null
  return white.toLowerCase() === u ? 'white' : black.toLowerCase() === u ? 'black' : null
}

export function outcomeFor(result: string, side: Side | null): Outcome {
  if (result === '1/2-1/2') return { word: 'Draw', tone: 'draw' }
  if (side === null || (result !== '1-0' && result !== '0-1')) return null
  const won = (result === '1-0') === (side === 'white')
  return won ? { word: 'Won', tone: 'won' } : { word: 'Lost', tone: 'lost' }
}

/** "Bullet 1+0", "Rapid 10+5", "Daily". `control` is "<seconds>+<increment>" or a days-per-move ratio. */
export function speedName(timeClass: string, control: string): string {
  const name = timeClass.charAt(0).toUpperCase() + timeClass.slice(1)
  const m = /^(\d+)(?:\+(\d+))?$/.exec(control)
  if (!m) return name
  const minutes = Number(m[1]) / 60
  const base = Number.isInteger(minutes) ? String(minutes) : minutes.toFixed(1)
  return `${name} ${base}+${m[2] ?? 0}`
}

/** The slip a row shows: the reader's own, or the game's biggest when they are not one of the players. */
export function slipFor(worst: Sides<Slip | null>, side: Side | null): Slip | null {
  if (side) return worst[side]
  return worst.white ?? worst.black
}

export type GameFilter = 'all' | 'reviewed' | 'to-review' | 'won' | 'lost'

/** The facts about a row a filter can ask about, kept apart from the row itself for testing. */
export interface Filterable {
  reviewed: boolean
  outcome: Outcome
}

export function rowMatches(filter: GameFilter, row: Filterable): boolean {
  switch (filter) {
    case 'all':
      return true
    case 'reviewed':
      return row.reviewed
    case 'to-review':
      return !row.reviewed
    case 'won':
      return row.outcome?.word === 'Won'
    case 'lost':
      return row.outcome?.word === 'Lost'
  }
}

export function accuracyText(accuracy: Summary['accuracy'], side: Side | null): string {
  return side
    ? `${accuracy[side].toFixed(1)}%`
    : `${Math.round(accuracy.white)} – ${Math.round(accuracy.black)}`
}
