<script lang="ts">
  import { reviewService } from '../data'
  import { prefs } from '../shell/prefs.svelte'
  import { reviewHash } from '../shell/route'
  import { decodePgnImportToken, parseImportHash } from './deeplink'

  let { hash }: { hash: string } = $props()

  async function open(link: string): Promise<void> {
    const { compressed, pgn, me, ply } = parseImportHash(link)
    const text = compressed ? await decodePgnImportToken(compressed) : (pgn?.trim() ?? '')
    if (!text) throw new Error('This import link can’t be opened: no PGN data was provided.')
    const id = await (await reviewService()).start(text, prefs.preset)
    location.replace(reviewHash(id, me, ply))
  }

  const opening = $derived(open(hash))
</script>

<div class="panel notice">
  {#await opening}
    <p role="status">Opening the game…</p>
  {:catch e}
    <h1>That link didn’t open</h1>
    <p class="error" role="alert">{e.message}</p>
    <a class="btn" href="#/">Go to your games</a>
  {/await}
</div>
