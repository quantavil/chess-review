import {
  ANALYSIS_VERSION,
  type AnalyseResult,
  isKeyMoment,
  type Label,
  type PresetName,
  type PuzzleRecord,
  type Review,
  type Side,
  type Sides,
} from '@chessreview/core'
import { type DBSchema, openDB } from 'idb'

/** A side's costliest error, for the games list: which move, and the position it was played in. */
export interface Slip {
  ply: number
  number: number
  color: 'w' | 'b'
  san: string
  label: Label
  fen: string
}

export interface Summary {
  accuracy: Sides<number>
  worst: Sides<Slip | null>
}

/** Lightweight index row kept beside each stored review, so lists never load whole reviews. */
interface ReviewMeta {
  id: string
  white: string
  black: string
  result: string
  createdAt: number
  summary: Summary
}

export interface StoredReview {
  id: string
  pgn: string
  review: Review
  createdAt: number
}

/** A review the user asked for. Kept until it finishes, so a reload mid-analysis can resume. */
interface StoredRequest {
  id: string
  pgn: string
  preset: PresetName
  createdAt: number
}

/** One deterministic engine evaluation cached by exact position and settings. */
interface CachedEval {
  key: string
  result: AnalyseResult
  at: number
}

/** Upper bound on cached single-position evaluations (~240 KB). */
const MAX_CACHED_EVALS = 2000

/** Refresh a cached evaluation's age only once it is at least this old, to avoid write churn. */
const EVAL_TOUCH_MS = 60_000

export interface ReviewStore {
  /** Undefined for a review made under other analysis rules: it has to be made again. */
  getReview(id: string): Promise<StoredReview | undefined>
  putReview(r: StoredReview): Promise<void>
  deleteReview(id: string): Promise<void>
  summaries(ids: readonly string[]): Promise<Map<string, Summary>>
  allMeta(): Promise<ReviewMeta[]>
  getRequest(id: string): Promise<StoredRequest | undefined>
  /** Requests still waiting to finish, e.g. interrupted by closing the tab. */
  allRequests(): Promise<StoredRequest[]>
  putRequest(r: StoredRequest): Promise<void>
  deleteRequest(id: string): Promise<void>
  /** Puzzles made from the player's mistakes. Each holds its own position, so it outlives its review. */
  allPuzzles(): Promise<PuzzleRecord[]>
  putPuzzles(records: readonly PuzzleRecord[]): Promise<void>
  getEval(key: string, now?: number): Promise<AnalyseResult | undefined>
  putEval(key: string, result: AnalyseResult, at?: number): Promise<void>
  clearAll(): Promise<void>
}

export function summarize(review: Review): Summary {
  const worst = (side: Side): Slip | null => {
    const color = side === 'white' ? 'w' : 'b'
    let found: Review['moves'][number] | null = null
    for (const m of review.moves) {
      if (m.color === color && isKeyMoment(m.label) && (!found || m.loss > found.loss)) found = m
    }
    if (!found) return null
    const { ply, number, san, label } = found
    return { ply, number, color, san, label, fen: review.fens[ply - 1]! }
  }
  return { accuracy: review.accuracy, worst: { white: worst('white'), black: worst('black') } }
}

function metaOf({ id, review, createdAt }: StoredReview): ReviewMeta {
  const { white, black, result } = review
  return { id, white, black, result, createdAt, summary: summarize(review) }
}

const current = (r: StoredReview | undefined) =>
  r?.review.schemaVersion === ANALYSIS_VERSION ? r : undefined

export function memoryStore(maxEvals = MAX_CACHED_EVALS): ReviewStore {
  const reviews = new Map<string, StoredReview>()
  const requests = new Map<string, StoredRequest>()
  const puzzles = new Map<string, PuzzleRecord>()
  const evals = new Map<string, CachedEval>()
  return {
    getReview: async (id) => current(reviews.get(id)),
    putReview: async (r) => void reviews.set(r.id, r),
    deleteReview: async (id) => void reviews.delete(id),
    summaries: async (ids) =>
      new Map(
        ids.flatMap((id) => {
          const r = current(reviews.get(id))
          return r ? [[id, summarize(r.review)] as const] : []
        }),
      ),
    allMeta: async () => [...reviews.values()].map(metaOf),
    getRequest: async (id) => requests.get(id),
    allRequests: async () => [...requests.values()],
    putRequest: async (r) => void requests.set(r.id, r),
    deleteRequest: async (id) => void requests.delete(id),
    allPuzzles: async () => [...puzzles.values()],
    putPuzzles: async (rs) => {
      for (const r of rs) puzzles.set(r.id, r)
    },
    getEval: async (key, now = Date.now()) => {
      const hit = evals.get(key)
      if (!hit) return undefined
      if (now - hit.at >= EVAL_TOUCH_MS) evals.set(key, { ...hit, at: now })
      return hit.result
    },
    putEval: async (key, result, at = Date.now()) => {
      evals.set(key, { key, result, at })
      if (evals.size <= maxEvals) return
      const drop = Math.max(1, Math.ceil(maxEvals * 0.2))
      for (const e of [...evals.values()].sort((a, b) => a.at - b.at).slice(0, drop)) evals.delete(e.key)
    },
    clearAll: async () => {
      reviews.clear()
      requests.clear()
      puzzles.clear()
      evals.clear()
    },
  }
}

interface Schema extends DBSchema {
  reviews: { key: string; value: StoredReview }
  meta: { key: string; value: ReviewMeta }
  requests: { key: string; value: StoredRequest }
  puzzles: { key: string; value: PuzzleRecord }
  evals: { key: string; value: CachedEval; indexes: { 'by-at': number } }
}

const STORES = ['reviews', 'meta', 'requests', 'puzzles', 'evals'] as const

/** IndexedDB-backed store. */
export async function indexedDbStore(
  name = 'chess-review',
  maxEvals = MAX_CACHED_EVALS,
): Promise<ReviewStore> {
  const db = await openDB<Schema>(name, 1, {
    upgrade(d) {
      d.createObjectStore('reviews', { keyPath: 'id' })
      d.createObjectStore('meta', { keyPath: 'id' })
      d.createObjectStore('requests', { keyPath: 'id' })
      d.createObjectStore('puzzles', { keyPath: 'id' })
      d.createObjectStore('evals', { keyPath: 'key' }).createIndex('by-at', 'at')
    },
  })
  return {
    getReview: async (id) => current(await db.get('reviews', id)),
    putReview: async (r) => {
      const tx = db.transaction(['reviews', 'meta'], 'readwrite')
      void tx.objectStore('reviews').put(r)
      void tx.objectStore('meta').put(metaOf(r))
      await tx.done
    },
    deleteReview: async (id) => {
      const tx = db.transaction(['reviews', 'meta'], 'readwrite')
      void tx.objectStore('reviews').delete(id)
      void tx.objectStore('meta').delete(id)
      await tx.done
    },
    summaries: async (ids) => {
      const out = new Map<string, Summary>()
      const tx = db.transaction('meta')
      for (const id of ids) {
        const m = await tx.store.get(id)
        if (m) out.set(id, m.summary)
      }
      return out
    },
    allMeta: () => db.getAll('meta'),
    getRequest: (id) => db.get('requests', id),
    allRequests: () => db.getAll('requests'),
    putRequest: async (r) => void (await db.put('requests', r)),
    deleteRequest: (id) => db.delete('requests', id),
    allPuzzles: () => db.getAll('puzzles'),
    putPuzzles: async (rs) => {
      const tx = db.transaction('puzzles', 'readwrite')
      for (const r of rs) void tx.store.put(r)
      await tx.done
    },
    getEval: async (key, now = Date.now()) => {
      const hit = await db.get('evals', key)
      if (!hit) return undefined
      if (now - hit.at >= EVAL_TOUCH_MS) await db.put('evals', { ...hit, at: now })
      return hit.result
    },
    putEval: async (key, result, at = Date.now()) => {
      const tx = db.transaction('evals', 'readwrite')
      await tx.store.put({ key, result, at })
      const count = await tx.store.count()
      if (count > maxEvals) {
        let left = Math.max(1, Math.ceil(maxEvals * 0.2))
        for (let c = await tx.store.index('by-at').openCursor(); c && left > 0; c = await c.continue()) {
          await c.delete()
          left--
        }
      }
      await tx.done
    },
    clearAll: async () => {
      const tx = db.transaction(STORES, 'readwrite')
      for (const s of STORES) void tx.objectStore(s).clear()
      await tx.done
    },
  }
}

/** IndexedDB where available (some private windows have none); otherwise memory, so the app still works. */
export async function openStore(): Promise<ReviewStore> {
  try {
    return await indexedDbStore()
  } catch (e) {
    console.warn('IndexedDB unavailable, reviews will not persist after this tab closes.', e)
    return memoryStore()
  }
}
