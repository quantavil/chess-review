import 'fake-indexeddb/auto'
import { ANALYSIS_VERSION, freshProgress, type PuzzleRecord, type Review } from '@chessreview/core'
import { openDB } from 'idb'
import { beforeEach, describe, expect, it } from 'vitest'
import { indexedDbStore, memoryStore, type ReviewStore, type StoredReview, summarize } from '../src/data/db'

const move = (ply: number, label: string, loss: number, san: string) => ({
  ply,
  number: Math.ceil(ply / 2),
  color: ply % 2 ? 'w' : 'b',
  san,
  label,
  loss,
})

const review = (over: Partial<Review> = {}): Review =>
  ({
    schemaVersion: ANALYSIS_VERSION,
    white: 'Ann',
    black: 'Bob',
    result: '1-0',
    accuracy: { white: 90, black: 80 },
    moves: [],
    fens: [],
    ...over,
  }) as unknown as Review

const stored = (id: string, r = review()): StoredReview => ({ id, pgn: '1. e4 *', review: r, createdAt: 1 })

const puzzle = (id: string): PuzzleRecord => ({
  id,
  player: 'me',
  gameId: 'g',
  opponent: 'you',
  date: null,
  checkedWith: { depth: 18, nodes: 1 },
  puzzle: null,
  progress: freshProgress(),
})

describe('summarize', () => {
  it("keeps each side's costliest error and the position it was played in", () => {
    const r = review({
      fens: ['f0', 'f1', 'f2', 'f3', 'f4', 'f5'],
      moves: [
        move(1, 'Mistake', 12, 'g4'),
        move(2, 'Inaccuracy', 8, 'a6'),
        move(3, 'Blunder', 40, 'f3'),
        move(4, 'Best', 0, 'e5'),
        move(5, 'Mistake', 15, 'h4'),
      ] as unknown as Review['moves'],
    })
    expect(summarize(r).worst).toEqual({
      white: { ply: 3, number: 2, color: 'w', san: 'f3', label: 'Blunder', fen: 'f2' },
      black: null, // an inaccuracy is not a turning point
    })
    expect(summarize(r).accuracy).toEqual({ white: 90, black: 80 })
  })
})

const backends: Array<[string, () => Promise<ReviewStore>]> = [
  ['memory', async () => memoryStore(10)],
  ['IndexedDB', () => indexedDbStore('test', 10)],
]

describe.each(backends)('%s store', (_, open) => {
  let store: ReviewStore
  beforeEach(async () => {
    store = await open()
    await store.clearAll()
  })

  it('round-trips a review and lists it, then forgets it', async () => {
    await store.putReview(stored('a'))
    expect((await store.getReview('a'))?.review.white).toBe('Ann')
    expect(await store.allMeta()).toMatchObject([{ id: 'a', white: 'Ann', black: 'Bob', result: '1-0' }])
    expect([...(await store.summaries(['a', 'b'])).keys()]).toEqual(['a'])
    await store.deleteReview('a')
    expect(await store.getReview('a')).toBeUndefined()
    expect(await store.allMeta()).toEqual([])
  })

  it('treats a review made under other analysis rules as not there', async () => {
    await store.putReview(stored('old', review({ schemaVersion: ANALYSIS_VERSION - 1 })))
    expect(await store.getReview('old')).toBeUndefined()
  })

  it('stores and deletes requests', async () => {
    await store.putRequest({ id: 'r', pgn: '1. e4 *', preset: 'quick', createdAt: 1 })
    expect((await store.getRequest('r'))?.preset).toBe('quick')
    expect(await store.allRequests()).toHaveLength(1)
    await store.deleteRequest('r')
    expect(await store.allRequests()).toEqual([])
  })

  it('replaces a puzzle written again', async () => {
    await store.putPuzzles([puzzle('p')])
    await store.putPuzzles([{ ...puzzle('p'), opponent: 'them' }])
    expect(await store.allPuzzles()).toMatchObject([{ id: 'p', opponent: 'them' }])
  })

  it('caps cached evaluations, keeping the recently used ones', async () => {
    const result = { eval: { cp: 1, mate: null }, best: null, pv: [], depth: 1, nodes: 1 }
    for (let i = 0; i < 10; i++) await store.putEval(`k${i}`, result, i * 100_000)
    expect(await store.getEval('k0', 2_000_000)).toEqual(result) // used now, so no longer the oldest
    await store.putEval('k10', result, 2_000_001)
    expect(await store.getEval('k1')).toBeUndefined()
    expect(await store.getEval('k0')).toEqual(result)
  })

  it('clears everything at once', async () => {
    await store.putReview(stored('a'))
    await store.putPuzzles([puzzle('p')])
    await store.clearAll()
    expect(await store.allMeta()).toEqual([])
    expect(await store.allPuzzles()).toEqual([])
  })
})

describe('the database', () => {
  it('is separate from the old app’s, whose newer schema would refuse to open', async () => {
    await (await openDB('chessreview', 3)).close()
    await expect(indexedDbStore()).resolves.toBeDefined()
  })
})
