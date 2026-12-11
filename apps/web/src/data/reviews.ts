import {
  AnalysisAborted,
  buildReview,
  evaluatePositions,
  InvalidPgnError,
  type OpeningBook,
  type PresetName,
  parseGame,
  type Review,
  reviewKey,
  settingsFor,
} from '@chessreview/core'
import { EngineError } from '@chessreview/engine'
import type { ReviewStore } from './db'
import type { EngineHost } from './engine-host'
import { remainingMs } from './eta'
import { cachedEngine } from './eval-cache'

export type JobState =
  /** `etaMs` is the estimated time left, or null until there is enough progress to estimate it. */
  | { status: 'running'; done: number; total: number; etaMs: number | null }
  | { status: 'done'; review: Review }
  | { status: 'error'; message: string }
  /** Nothing stored and nothing to resume: e.g. a link opened on another device. */
  | { status: 'missing' }

interface Job {
  state: JobState
  listeners: Set<(s: JobState) => void>
  controller: AbortController
}

export interface ReviewServiceDeps {
  store: ReviewStore
  engine: EngineHost
  loadBook: () => Promise<OpeningBook>
  /** The engine build; part of every review's id, so changing it re-analyses games. */
  engineId: string
  now?: () => number
}

/** Maximum number of completed, unobserved reviews kept hot in memory. */
const MAX_CACHED_REVIEWS = 16

/**
 * Starts, tracks and persists reviews. One analysis runs at a time (the engine pool already uses
 * every core); others wait their turn. Requests are written to storage first, so a reload during
 * a review resumes it instead of losing it.
 */
export class ReviewService {
  private jobs = new Map<string, Job>()
  private opening = new Map<string, Promise<JobState>>()
  private queue: Promise<unknown> = Promise.resolve()
  private watchers = new Set<() => void>()
  /** Bumped whenever stored reviews change, so lists know to read them again. */
  revision = 0

  constructor(private deps: ReviewServiceDeps) {}

  /** The id a game would have under the given preset and engine. Stable across sessions and devices. */
  idFor(pgn: string, preset: PresetName): Promise<string> {
    return reviewKey(pgn, settingsFor(preset, this.deps.engineId))
  }

  /** Starts a review (or finds the finished one) and returns its id. */
  async start(pgn: string, preset: PresetName): Promise<string> {
    const id = await this.idFor(pgn, preset)
    if (this.jobs.get(id)?.state.status === 'running') return id
    if (await this.deps.store.getReview(id)) return id
    parseGame(pgn) // reject bad input before queueing anything
    await this.deps.store.putRequest({ id, pgn, preset, createdAt: (this.deps.now ?? Date.now)() })
    this.launch(id, pgn, preset)
    return id
  }

  /** The stored review with its PGN. */
  stored(id: string) {
    return this.deps.store.getReview(id)
  }

  /** Reviews that are running or waiting their turn, in queue order. */
  active(): Array<{ id: string; state: Extract<JobState, { status: 'running' }> }> {
    return [...this.jobs].flatMap(([id, job]) =>
      job.state.status === 'running' ? [{ id, state: job.state }] : [],
    )
  }

  /** Called whenever any review's state changes. Returns an unsubscribe function. */
  onChange(listener: () => void): () => void {
    this.watchers.add(listener)
    return () => this.watchers.delete(listener)
  }

  /** Cancels every running and waiting review. */
  cancelAll(): void {
    for (const { id } of this.active()) this.cancel(id)
  }

  /** Picks up requests left unfinished in an earlier session (a closed tab, a reload), oldest first. */
  async resumePending(): Promise<void> {
    const pending = (await this.deps.store.allRequests()).sort((a, b) => a.createdAt - b.createdAt)
    for (const r of pending) await this.open(r.id)
  }

  /** Accuracy and trace for already-reviewed games, keyed by id. Used by the game list. */
  summaries(ids: readonly string[]) {
    return this.deps.store.summaries(ids)
  }

  /** Lightweight metadata for every stored review (no FENs, PGNs or engine lines). */
  allMeta() {
    return this.deps.store.allMeta()
  }

  /** Removes one stored review (and cancels it if running). */
  async deleteReview(id: string): Promise<void> {
    this.cancel(id)
    this.jobs.delete(id)
    await this.deps.store.deleteRequest(id)
    await this.deps.store.deleteReview(id)
    this.revision++
    for (const w of [...this.watchers]) w()
  }

  /** Cancels active jobs and removes everything stored on this device. */
  async clearAll(): Promise<void> {
    this.cancelAll()
    // Tell open screens now: once the jobs are forgotten, their aborted runs have nobody to tell.
    for (const id of [...this.jobs.keys()]) this.set(id, { status: 'missing' })
    this.jobs.clear()
    await this.deps.store.clearAll()
    this.revision++
    for (const w of [...this.watchers]) w()
  }

  /** Makes sure the review for `id` is running, finished or known to be missing, and returns its state. */
  open(id: string): Promise<JobState> {
    const live = this.jobs.get(id)
    if (live) {
      if (live.state.status === 'done') this.touch(id, live)
      return Promise.resolve(live.state)
    }
    const inflight = this.opening.get(id)
    if (inflight) return inflight
    const pending = this.openFromStore(id).finally(() => this.opening.delete(id))
    this.opening.set(id, pending)
    return pending
  }

  private async openFromStore(id: string): Promise<JobState> {
    const stored = await this.deps.store.getReview(id)
    const afterReview = this.jobs.get(id)
    if (afterReview) return afterReview.state
    if (stored) {
      const state = this.track(id, { status: 'done', review: stored.review }).state
      this.evictDone()
      return state
    }
    const request = await this.deps.store.getRequest(id)
    const afterRequest = this.jobs.get(id)
    if (afterRequest) return afterRequest.state
    if (request) {
      this.launch(id, request.pgn, request.preset)
      return this.jobs.get(id)!.state
    }
    return { status: 'missing' }
  }

  /** Current state, then every change. Returns an unsubscribe function. */
  subscribe(id: string, listener: (s: JobState) => void): () => void {
    let active = true
    void this.open(id).then((state) => {
      if (!active) return
      const job = this.jobs.get(id)
      if (job) {
        job.listeners.add(listener)
        listener(job.state)
      } else {
        listener(state)
      }
    })
    return () => {
      active = false
      const job = this.jobs.get(id)
      job?.listeners.delete(listener)
      if (job && job.state.status === 'done' && job.listeners.size === 0) {
        this.touch(id, job)
        this.evictDone()
      }
    }
  }

  cancel(id: string): void {
    const job = this.jobs.get(id)
    if (job?.state.status !== 'running') return
    job.controller.abort()
  }

  private track(id: string, state: JobState): Job {
    const job: Job = { state, listeners: new Set(), controller: new AbortController() }
    this.jobs.set(id, job)
    for (const w of [...this.watchers]) w()
    return job
  }

  private set(id: string, state: JobState): void {
    const job = this.jobs.get(id)
    if (!job) return
    job.state = state
    if (state.status === 'done') {
      this.revision++
      this.touch(id, job)
    }
    for (const l of [...job.listeners]) l(state)
    for (const w of [...this.watchers]) w()
    if (state.status === 'done' && job.listeners.size === 0) this.evictDone()
  }

  /** Moves `id` to the most-recent position in `jobs` for LRU eviction. */
  private touch(id: string, job: Job): void {
    this.jobs.delete(id)
    this.jobs.set(id, job)
  }

  private evictDone(): void {
    let cached = 0
    for (const job of this.jobs.values()) {
      if (job.state.status === 'done' && job.listeners.size === 0) cached++
    }
    if (cached <= MAX_CACHED_REVIEWS) return
    for (const [id, job] of this.jobs) {
      if (cached <= MAX_CACHED_REVIEWS) break
      if (job.state.status === 'done' && job.listeners.size === 0) {
        this.jobs.delete(id)
        cached--
      }
    }
  }

  private launch(id: string, pgn: string, preset: PresetName): void {
    const job = this.track(id, { status: 'running', done: 0, total: 0, etaMs: null })
    const now = this.deps.now ?? Date.now
    let firstStepAt: number | null = null
    const run = async () => {
      if (job.controller.signal.aborted) throw new AnalysisAborted()
      const { engineId, engine: host } = this.deps
      const settings = settingsFor(preset, engineId)
      const game = parseGame(pgn)
      const book = await this.deps.loadBook()
      const records = await host.use((engine) =>
        evaluatePositions(game, cachedEngine(engine, this.deps.store, engineId, settings.hashMb), settings, {
          signal: job.controller.signal,
          onProgress: (done, total) => {
            if (done === 1) firstStepAt = now()
            this.set(id, {
              status: 'running',
              done,
              total,
              etaMs: remainingMs(firstStepAt, now(), done, total),
            })
          },
        }),
      )
      // An engine may finish a search that was already running when the user cancelled.
      if (job.controller.signal.aborted) throw new AnalysisAborted()
      const review = buildReview(game, records, book, settings)
      await this.deps.store.putReview({ id, pgn, review, createdAt: (this.deps.now ?? Date.now)() })
      await this.deps.store.deleteRequest(id)
      this.set(id, { status: 'done', review })
    }
    this.queue = this.queue.then(run).catch(async (e: unknown) => {
      if (e instanceof AnalysisAborted) {
        await this.deps.store.deleteRequest(id)
        this.set(id, { status: 'missing' }) // tell listeners before forgetting the job
        this.jobs.delete(id)
        for (const w of [...this.watchers]) w()
        return
      }
      console.error('review failed', e)
      // A game that can never be analysed must not be retried on every reload.
      if (e instanceof InvalidPgnError) await this.deps.store.deleteRequest(id)
      this.set(id, { status: 'error', message: friendly(e) })
    })
  }
}

function friendly(e: unknown): string {
  if (e instanceof InvalidPgnError) return `That PGN couldn’t be read: ${e.message}`
  if (e instanceof EngineError) {
    return `The chess engine couldn’t run in this browser (${e.message.replace(/\.$/, '')}). Try a current Chrome, Firefox or Safari, and check that no extension is blocking WebAssembly or web workers.`
  }
  if (e instanceof Error) return `The analysis failed: ${e.message}`
  return 'The analysis failed.'
}
