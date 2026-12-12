import type { Eval, Label } from '@chessreview/core'

/** "+1.3", "−0.4", "M3", "#". From White's side. */
export function evalText(e: Eval): string {
  if (e.mate !== null) return e.mate === 0 ? '#' : `${e.mate < 0 ? '−' : ''}M${Math.abs(e.mate)}`
  return `${e.cp >= 0 ? '+' : '−'}${Math.abs(e.cp / 100).toFixed(1)}`
}

/** "1:05", "0:09", "1:02:03", rounded down to the second. */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/**
 * The badge colour of every label, plus the text glyph Lichess uses where it has one.
 * Labels without a Lichess glyph (Book, Best, Excellent, Good) carry an empty glyph: the
 * Badge component shows them by shape and colour alone.
 */
export const MARKS: Record<Label, { glyph: string; color: string }> = {
  Brilliant: { glyph: '!!', color: 'var(--brilliant)' },
  Great: { glyph: '!', color: 'var(--great)' },
  Book: { glyph: '', color: 'var(--book)' },
  Best: { glyph: '', color: 'var(--best)' },
  Excellent: { glyph: '', color: 'var(--excellent)' },
  Good: { glyph: '', color: 'var(--goodmove)' },
  Inaccuracy: { glyph: '?!', color: 'var(--inaccuracy)' },
  Mistake: { glyph: '?', color: 'var(--mistake)' },
  Miss: { glyph: '?', color: 'var(--miss)' },
  Blunder: { glyph: '??', color: 'var(--blunder)' },
}
