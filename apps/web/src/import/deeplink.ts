/** The `#/import?z=<deflate-raw base64url PGN>` link that other tools (a userscript) use to open a game. */

/** Max token length: ~12 KB compressed, well beyond a 200-move game. */
export const MAX_TOKEN_CHARS = 16_384
/** Hard cap on decompressed bytes, to defeat deflate bombs in crafted links. */
const MAX_DECOMPRESSED_BYTES = 512 * 1024

const BASE64URL = /^[A-Za-z0-9_-]+$/
const BROKEN = 'This import link can’t be opened: the link is incomplete or corrupted.'

export class LinkError extends Error {
  override name = 'LinkError'
}

function fromBase64Url(token: string): Uint8Array<ArrayBuffer> {
  if (!token || !BASE64URL.test(token)) {
    throw new LinkError(BROKEN)
  }
  const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (token.length % 4)) % 4)
  let binary: string
  try {
    binary = atob(padded)
  } catch {
    throw new LinkError(BROKEN)
  }
  const out = new Uint8Array(new ArrayBuffer(binary.length))
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

async function readBounded(readable: ReadableStream<Uint8Array>, maxBytes: number): Promise<Uint8Array> {
  const reader = readable.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel()
        throw new LinkError('This import link can’t be opened: the link data is too large.')
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.byteLength
  }
  return out
}

async function pipeStream(
  input: Uint8Array<ArrayBuffer>,
  transform: TransformStream<BufferSource, Uint8Array>,
  maxOutBytes: number,
): Promise<Uint8Array> {
  const writer = transform.writable.getWriter()
  // Read and write concurrently so backpressure never stalls on streams larger than the internal buffer.
  const writeDone = writer
    .write(input)
    .then(() => writer.close())
    .catch((e: unknown) => (e instanceof Error ? e : new Error(String(e))))
  const out = await readBounded(transform.readable, maxOutBytes)
  const writeErr = await writeDone
  if (writeErr !== undefined) throw writeErr
  return out
}

async function inflateRaw(
  bytes: Uint8Array<ArrayBuffer>,
  maxBytes = MAX_DECOMPRESSED_BYTES,
): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new LinkError('This browser does not support opening import links.')
  }
  try {
    return await pipeStream(bytes, new DecompressionStream('deflate-raw'), maxBytes)
  } catch (e) {
    if (e instanceof LinkError) throw e
    throw new LinkError(BROKEN)
  }
}

/** Decompresses a raw PGN string from a `#/import?z=<token>` URL fragment. */
export async function decodePgnImportToken(
  token: string,
  maxBytes = MAX_DECOMPRESSED_BYTES,
): Promise<string> {
  if (!token || token.length > MAX_TOKEN_CHARS) {
    throw new LinkError('This import link can’t be opened: the link is incomplete or too long.')
  }
  const inflated = await inflateRaw(fromBase64Url(token), maxBytes)
  const pgn = new TextDecoder().decode(inflated).trim()
  if (!pgn) {
    throw new LinkError('This import link can’t be opened: no PGN data was provided.')
  }
  return pgn
}

function parseImportPly(raw: string | null): number {
  const n = raw !== null && /^\d+$/.test(raw) ? Number(raw) : 0
  return Number.isSafeInteger(n) ? n : 0
}

export interface ImportTarget {
  compressed: string | null
  pgn: string | null
  me: string | null
  ply: number
}

/** Parses `#/import?z=<compressed-pgn>[&pgn=...][&u=<player>][&ply=<n>]` into its raw parameters. */
export function parseImportHash(hash: string): ImportTarget {
  const q = new URLSearchParams(hash.split('?')[1] ?? '')
  return {
    compressed: q.get('z'),
    pgn: q.get('pgn'),
    me: q.get('u') || null,
    ply: parseImportPly(q.get('ply')),
  }
}
