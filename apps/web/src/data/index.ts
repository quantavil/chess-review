import { HASH_MB, loadBook } from '@chessreview/core'
import { openStore, type ReviewStore } from './db'
import { createEngineHost, ENGINE_ID } from './engine'
import type { EngineHost } from './engine-host'
import { cachedEngine } from './eval-cache'
import { LiveAnalysis } from './live'
import { PuzzleService } from './puzzles'
import { ReviewService } from './reviews'

// One of each for the whole app, made on first use.
let store: Promise<ReviewStore> | undefined
let reviews: Promise<ReviewService> | undefined
let puzzles: Promise<PuzzleService> | undefined
let host: EngineHost | undefined
let live: LiveAnalysis | undefined

const db = () => (store ??= openStore())
/** Reviews, live analysis and puzzle checks share one engine pool. */
const engine = () => (host ??= createEngineHost())

export function reviewService(): Promise<ReviewService> {
  reviews ??= db().then((store) => {
    const service = new ReviewService({ store, engine: engine(), loadBook, engineId: ENGINE_ID })
    // Reviews left unfinished last time (a closed tab) carry on in the background.
    void service.resumePending()
    return service
  })
  return reviews
}

export function puzzleService(): Promise<PuzzleService> {
  puzzles ??= db().then(
    (store) =>
      new PuzzleService({
        store,
        engine: (work) => engine().use((e) => work(cachedEngine(e, store, ENGINE_ID, HASH_MB))),
      }),
  )
  return puzzles
}

export function liveAnalysis(): LiveAnalysis {
  return (live ??= new LiveAnalysis(engine()))
}
