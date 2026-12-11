import { HASH_MB } from '@chessreview/core'
import { defaultConcurrency, UciEngine, workerTransport } from '@chessreview/engine'
import { EngineHost } from './engine-host'

/** The engine build the app ships. Part of every review's id, so changing it re-analyses games. */
export const ENGINE_ID = 'stockfish-19-lite-single'

export function createEngineHost(): EngineHost {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  const url = new URL(`${import.meta.env.BASE_URL}engine/${ENGINE_ID}.js`, document.baseURI)
  return new EngineHost(
    () => UciEngine.start(workerTransport(url), { hashMb: HASH_MB }),
    defaultConcurrency(navigator.hardwareConcurrency, memory),
  )
}
