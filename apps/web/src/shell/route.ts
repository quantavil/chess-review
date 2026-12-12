export type Route =
  | { name: 'games' }
  | { name: 'review'; id: string; me: string | null; ply: number }
  | { name: 'puzzles' }
  | { name: 'play' }
  | { name: 'import' }

/** Reads the hash route. Anything unknown is the games list, the app's front page. */
export function parseRoute(hash: string): Route {
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?')
  const [head, id] = path.split('/')
  if (head === 'review' && id) {
    const q = new URLSearchParams(query)
    const ply = Number(q.get('ply'))
    return { name: 'review', id, me: q.get('u'), ply: Number.isSafeInteger(ply) && ply > 0 ? ply : 0 }
  }
  if (head === 'puzzles') return { name: 'puzzles' }
  if (head === 'play') return { name: 'play' }
  if (head === 'import') return { name: 'import' }
  return { name: 'games' }
}

export function reviewHash(id: string, me: string | null = null, ply = 0): string {
  const q = new URLSearchParams()
  if (me) q.set('u', me)
  if (ply > 0) q.set('ply', String(ply))
  const query = q.toString()
  return `#/review/${id}${query ? `?${query}` : ''}`
}
