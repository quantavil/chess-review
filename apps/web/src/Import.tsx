import { InvalidPgnError, ShareLinkError } from '@chessreview/core'
import { useEffect } from 'react'
import { AppHeader } from './AppHeader'
import { useAsync } from './hooks'
import { usePrefs } from './prefs'
import { engineIdFor, getReviewService } from './services'
import { parseImportHash } from './services/share'

/**
 * Starts a local review directly from `#/import?z=<deflate-base64url>` (or `#/import?pgn=<pgn>`)
 * so external tools such as userscripts can open a finished game in one click.
 */
export function ImportPage({ hash }: { hash: string }) {
  const { preset, engine } = usePrefs()
  const engineId = engineIdFor(engine)
  const { compressed, pgn, me, ply } = parseImportHash(hash)

  const started = useAsync(`import|${hash}|${preset}|${engineId}`, async () => {
    let pgnText = pgn?.trim() ?? ''
    if (compressed) {
      const { decodePgnImportToken } = await import('./services/share')
      pgnText = await decodePgnImportToken(compressed)
    }
    if (!pgnText) {
      throw new ShareLinkError('This import link can’t be opened: no PGN data was provided.')
    }
    const id = await (await getReviewService()).start(pgnText, preset, engineId)
    const params = new URLSearchParams()
    if (me) params.set('u', me)
    if (ply > 0) params.set('ply', String(ply))
    const query = params.size > 0 ? `?${params.toString()}` : ''
    return `#/review/${id}${query}`
  })

  const targetHash = started.value && !started.loading && !started.error ? started.value : null
  useEffect(() => {
    if (targetHash) location.replace(targetHash)
  }, [targetHash])

  const message =
    started.error instanceof ShareLinkError
      ? started.error.message
      : started.error instanceof InvalidPgnError
        ? `That PGN couldn’t be read: ${started.error.message}`
        : started.error instanceof Error
          ? started.error.message
          : 'This import link could not be opened.'

  return (
    <>
      <AppHeader active="games" />
      <main className="page narrow">
        {started.error ? (
          <>
            <p className="error" role="alert">
              {message}
            </p>
            <a href="#/">Back to your games</a>
          </>
        ) : (
          <p className="muted" role="status">
            Opening game review…
          </p>
        )}
      </main>
    </>
  )
}
