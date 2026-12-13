import { PRESETS, type PresetName } from '@chessreview/core'

export type Theme = 'auto' | 'light' | 'dark'
export type Source = 'chesscom' | 'lichess'
export type BoardTheme = 'brown' | 'green' | 'blue' | 'grey'

export interface Prefs {
  theme: Theme
  /** Square colours; applied as `data-board` on the root element, as the theme is. */
  board: BoardTheme
  /** Rank and file labels on the board, read by `Board.svelte`. */
  coords: boolean
  /** How hard the engine works on each position. Part of a review's id. */
  preset: PresetName
  /** Whose games were last loaded, and from where. */
  player: string
  /** The player the last opened review said "you" are, e.g. from a userscript link. */
  me: string
  /** Whose puzzles were last picked; remembered across visits. */
  puzzlePlayer: string
  source: Source
}

const KEY = 'chess-review.prefs'

/** Picks `value` if it is one of the allowed options, else the first. Stored data is untrusted. */
const pick = <T extends string>(value: unknown, allowed: readonly [T, ...T[]]): T =>
  allowed.find((a) => a === value) ?? allowed[0]

function load(): Prefs {
  let o: Record<string, unknown> = {}
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    if (typeof raw === 'object' && raw !== null) o = raw as Record<string, unknown>
  } catch {
    /* unreadable or blocked storage: start from the defaults */
  }
  return {
    theme: pick(o.theme, ['auto', 'light', 'dark']),
    board: pick(o.board, ['brown', 'green', 'blue', 'grey']),
    coords: o.coords !== false,
    preset: pick(o.preset, ['standard', ...(Object.keys(PRESETS) as PresetName[])]),
    player: typeof o.player === 'string' ? o.player : '',
    me: typeof o.me === 'string' ? o.me : '',
    puzzlePlayer: typeof o.puzzlePlayer === 'string' ? o.puzzlePlayer : '',
    source: pick(o.source, ['chesscom', 'lichess']),
  }
}

function apply(theme: Theme, board: BoardTheme) {
  if (theme === 'auto') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', theme)
  document.documentElement.setAttribute('data-board', board)
}

export const prefs: Prefs = $state(load())
apply(prefs.theme, prefs.board) // at import, before first paint

export function setPrefs(patch: Partial<Prefs>) {
  Object.assign(prefs, patch)
  apply(prefs.theme, prefs.board)
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs))
  } catch {
    /* private mode: the choice lasts for this tab only */
  }
}
