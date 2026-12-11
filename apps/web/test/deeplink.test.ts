import { deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { decodePgnImportToken, LinkError, MAX_TOKEN_CHARS, parseImportHash } from '../src/import/deeplink'

const PGN = '[White "Ann"]\n[Black "Bob"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0'
/** What the userscript does: raw deflate, then base64url. */
const token = (text: string) => deflateRawSync(Buffer.from(text)).toString('base64url')

describe('import links', () => {
  it('reads the PGN back from a compressed token', async () => {
    expect(await decodePgnImportToken(token(PGN))).toBe(PGN)
  })

  it('parses the token, the player and the ply from the hash', () => {
    expect(parseImportHash('#/import?z=abc&u=White&ply=7')).toEqual({
      compressed: 'abc',
      pgn: null,
      me: 'White',
      ply: 7,
    })
    expect(parseImportHash('#/import?pgn=1.%20e4%20*&ply=-3')).toEqual({
      compressed: null,
      pgn: '1. e4 *',
      me: null,
      ply: 0,
    })
  })

  it('rejects a truncated, non-base64url or over-long token', async () => {
    const good = token(PGN)
    for (const bad of [good.slice(0, 10), 'not base64!', '', 'A'.repeat(MAX_TOKEN_CHARS + 1)]) {
      await expect(decodePgnImportToken(bad)).rejects.toBeInstanceOf(LinkError)
    }
  })

  it('rejects a token that holds no PGN', async () => {
    await expect(decodePgnImportToken(token('   '))).rejects.toThrow('no PGN data')
  })

  it('stops decompressing a deflate bomb at the byte cap', async () => {
    await expect(decodePgnImportToken(token('a'.repeat(100_000)), 1_000)).rejects.toThrow('too large')
  })
})
