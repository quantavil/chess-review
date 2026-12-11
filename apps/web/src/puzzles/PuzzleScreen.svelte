<script lang="ts">
  import { legalUci, type PuzzleRecord, pickNext, playersIn, queue, replay } from '@chessreview/core'
  import { onMount, untrack } from 'svelte'
  import Board from '../board/Board.svelte'
  import { lineMoves } from '../board/explore'
  import { moveFromText } from '../board/move-text'
  import { arrow } from '../board/shapes'
  import { puzzleService, reviewService } from '../data'
  import type { SyncProgress } from '../data/puzzles'
  import { prefs } from '../shell/prefs.svelte'
  import { reviewHash } from '../shell/route'
  import { defaultPlayer } from './model'

  type Status = 'asking' | 'wrong' | 'solved' | 'shown'

  let players = $state.raw<{ name: string; games: number }[] | null>(null)
  let chosen = $state<string | null>(null)
  const player = $derived(chosen ?? defaultPlayer(players ?? [], [prefs.me, prefs.player]))

  let records = $state.raw<PuzzleRecord[] | null>(null)
  let progress = $state.raw<SyncProgress | null>(null)
  let failed = $state(false)
  let currentId = $state<string | null>(null)
  let asked = new Set<string>()

  let status = $state<Status>('asking')
  let hint = $state(false)
  let wrong = $state<string | null>(null)
  let typed = $state('')
  let unclear = $state(false)
  /** Only the first answer counts towards the schedule; trying again is practice. */
  let recorded = false

  onMount(() => {
    reviewService()
      .then(async (s) => (players = playersIn(await s.allMeta())))
      .catch(() => (failed = true))
  })

  // Finds new puzzles in the background; the ones already made can be played meanwhile.
  $effect(() => {
    const who = player
    if (!who) return
    const abort = new AbortController()
    untrack(() => {
      records = null
      currentId = null
      asked = new Set()
    })
    ;(async () => {
      const service = await puzzleService()
      const refresh = async () => {
        const list = await service.list(who)
        if (!abort.signal.aborted) records = list
      }
      await refresh()
      await service.sync(
        who,
        (p) => {
          if (abort.signal.aborted) return
          progress = p
          void refresh()
        },
        abort.signal,
      )
      await refresh()
      if (!abort.signal.aborted) progress = null
    })().catch((e) => {
      console.warn('Could not prepare the puzzles', e)
      if (!abort.signal.aborted) failed = true
    })
    return () => abort.abort()
  })

  // Takes the first puzzle as soon as there is one; puzzles found later never replace it mid-answer.
  $effect(() => {
    if (!records || untrack(() => currentId) !== null) return
    currentId = pickNext(records, Date.now())?.id ?? null
  })

  const current = $derived(records?.find((r) => r.id === currentId) ?? null)
  const puzzle = $derived(current?.puzzle ?? null)
  const done = $derived(status === 'solved' || status === 'shown')
  const after = $derived(puzzle ? (replay(puzzle.fen, [puzzle.solution]).at(-1)?.after ?? puzzle.fen) : '')
  const fromGame = $derived(records?.filter((r) => r.puzzle && r.gameId === current?.gameId) ?? [])
  const waiting = $derived(records ? queue(records, Date.now()).waiting.length : 0)
  const colour = $derived(puzzle?.color === 'b' ? 'Black' : 'White')
  const shapes = $derived.by(() => {
    if (!puzzle) return []
    if (done) return [arrow(puzzle.solution, 'green')]
    return hint ? [{ orig: arrow(puzzle.solution, 'green').orig, brush: 'green' }] : []
  })

  async function record(correct: boolean) {
    if (recorded || !current) return
    recorded = true
    const next = await (await puzzleService()).answer(current, correct)
    records = records?.map((r) => (r.id === next.id ? next : r)) ?? records
  }

  function submit(uci: string) {
    if (!puzzle || done) return
    unclear = false
    const correct = uci === puzzle.solution
    void record(correct && !hint)
    status = correct ? 'solved' : 'wrong'
    wrong = correct ? null : uci
  }

  function move(from: string, to: string) {
    if (!puzzle) return
    const legal = legalUci(puzzle.fen)
    const uci = legal.find((m) => m === from + to) ?? legal.find((m) => m === `${from}${to}q`)
    if (uci) submit(uci)
  }

  function check(e: SubmitEvent) {
    e.preventDefault()
    const uci = puzzle && moveFromText(puzzle.fen, typed)
    if (!uci) {
      unclear = true
      return
    }
    typed = ''
    submit(uci)
  }

  function reveal() {
    void record(false)
    status = 'shown'
  }

  function next() {
    if (!records || !current) return
    asked.add(current.id)
    currentId = pickNext(records, Date.now(), asked)?.id ?? null
    status = 'asking'
    hint = false
    wrong = null
    typed = ''
    unclear = false
    recorded = false
  }
</script>

<svelte:head><title>Puzzles · chessreview</title></svelte:head>

{#if puzzle && current}
  <div class="puzzle">
    <div class="boardcell">
      <Board
        fen={done ? after : puzzle.fen}
        flipped={puzzle.color === 'b'}
        lastMove={done ? puzzle.solution : null}
        movable={!done}
        {shapes}
        onmove={move}
      />
    </div>

    <aside class="panel">
      <div class="head">
        <h1>
          {status === 'solved'
            ? 'Correct'
            : status === 'shown'
              ? 'The best move'
              : `Find the best move for ${colour}`}
        </h1>
        From your game against {current.opponent}, move {Math.floor(puzzle.moveIndex / 2) + 1}.
      </div>

      <div class="body">
        <div role="status">
          {#if done}
            <p><b>{puzzle.solutionSan}</b> was the move. In the game you played <b>{puzzle.playedSan}</b>.</p>
          {:else if status === 'wrong'}
            <p>
              {wrong === puzzle.playedUci
                ? 'That is what you played in the game.'
                : 'That is not the best move.'}
              Try again.
            </p>
          {:else}
            <p>In the game you played <b>{puzzle.playedSan}</b>. There was something much stronger.</p>
          {/if}
        </div>

        {#if done}
          <p class="line">
            {lineMoves(puzzle.fen, puzzle.line)
              .map((m) => m.text)
              .join(' ')}
          </p>
          <button type="button" class="btn primary" onclick={next}>Next puzzle</button>
          <a class="btn" href={reviewHash(current.gameId, current.player, puzzle.moveIndex + 1)}
            >Open the game</a
          >
        {:else}
          <button type="button" class="btn primary" disabled={hint} onclick={() => (hint = true)}>
            Get a hint
          </button>
          <button type="button" class="btn" onclick={reveal}>Show the answer</button>
          <form onsubmit={check}>
            <label for="move">Or type your move</label>
            <input
              id="move"
              class="field"
              bind:value={typed}
              placeholder="Nxd5"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
            >
            <button type="submit" class="btn">Check</button>
          </form>
          {#if unclear}
            <p class="error" role="alert">That is not a legal move here. Write it like Nxd5 or e2e4.</p>
          {/if}
        {/if}
      </div>

      <div class="foot">
        <span>
          Puzzle {fromGame.findIndex((r) => r.id === current.id) + 1} of {fromGame.length} from this game
        </span>
        {#if players && players.length > 1}
          <label>
            Player
            <select class="field" value={player} onchange={(e) => (chosen = e.currentTarget.value)}>
              {#each players as p (p.name)}
                <option value={p.name}>{p.name}</option>
              {/each}
            </select>
          </label>
        {/if}
      </div>
    </aside>
  </div>
{:else}
  <div class="panel notice">
    <h1>Puzzles</h1>
    {#if failed}
      <p class="error" role="alert">The puzzles couldn’t be prepared. Reload the page to try again.</p>
    {:else if players?.length === 0}
      <p>Puzzles come from your own mistakes. Review a game first.</p>
      <a class="btn primary" href="#/">Go to your games</a>
    {:else if progress && progress.done < progress.total}
      <p role="status">Looking through your mistakes: {progress.done} of {progress.total}.</p>
    {:else if records === null}
      <p role="status">Reading your reviews…</p>
    {:else}
      <p>
        {#if waiting > 0}
          Nothing is due. {waiting} {waiting === 1 ? 'puzzle comes' : 'puzzles come'} back later.
        {:else if records.some((r) => r.puzzle)}
          That is all of them for now.
        {:else}
          No clear puzzles yet. A mistake becomes one when a single move was much better than the rest.
        {/if}
      </p>
      <a class="btn" href="#/">Go to your games</a>
    {/if}
    {#if players && players.length > 1}
      <label class="who">
        Player
        <select class="field" value={player} onchange={(e) => (chosen = e.currentTarget.value)}>
          {#each players as p (p.name)}
            <option value={p.name}>{p.name}</option>
          {/each}
        </select>
      </label>
    {/if}
  </div>
{/if}

<style>
  .puzzle {
    --board: max(360px, min(100dvh - var(--header) - 24px, 100vw - 440px, 760px));
    display: grid;
    grid-template-columns: var(--board) minmax(0, 380px);
    justify-content: center;
    align-items: start;
    gap: 24px;
    padding: 8px 8px 12px;
  }
  h1 {
    font-size: 22px;
    color: var(--strong);
  }
  .head {
    padding: 18px;
    border-bottom: 1px solid var(--line);
  }
  .body {
    padding: 18px;
  }
  .body p {
    margin-bottom: 14px;
  }
  .body .btn {
    margin-right: 8px;
  }
  form {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 16px;
  }
  form label {
    flex-basis: 100%;
    color: var(--dim);
  }
  form input {
    width: 140px;
  }
  .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 12px 18px;
    border-top: 1px solid var(--line);
    color: var(--dim);
  }
  .who {
    display: block;
    margin-top: 16px;
  }
  @media (max-width: 800px) {
    .puzzle {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 0;
      padding: 0 0 24px;
    }
    .boardcell {
      align-self: center;
      width: min(100%, 600px);
    }
    h1 {
      font-size: 19px;
    }
    aside {
      border-radius: 0;
    }
  }
</style>
