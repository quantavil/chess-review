<script lang="ts">
  import { legalUci, type PuzzleRecord, pickNext, playersIn, queue, replay } from '@chessreview/core'
  import { onMount, untrack } from 'svelte'
  import Board from '../board/Board.svelte'
  import { lineMoves } from '../board/explore'
  import MiniBoard from '../board/MiniBoard.svelte'
  import { moveFromText } from '../board/move-text'
  import PlayerBar from '../board/PlayerBar.svelte'
  import { arrow } from '../board/shapes'
  import { puzzleService, reviewService } from '../data'
  import type { SyncProgress } from '../data/puzzles'
  import Badge from '../shell/Badge.svelte'
  import Icon from '../shell/Icon.svelte'
  import { prefs, setPrefs } from '../shell/prefs.svelte'
  import { reviewHash } from '../shell/route'
  import { defaultPlayer } from './model'
  import PlayerPick from './PlayerPick.svelte'

  type Status = 'asking' | 'wrong' | 'solved' | 'shown'

  let players = $state.raw<{ name: string; games: number }[] | null>(null)
  let chosen = $state<string | null>(null)
  const player = $derived(
    chosen ?? defaultPlayer(players ?? [], [prefs.puzzlePlayer, prefs.me, prefs.player]),
  )

  /** Picks whose puzzles to show, and remembers the choice for the next visit. */
  function pickPlayer(name: string) {
    chosen = name
    setPrefs({ puzzlePlayer: name })
    sessionAsked = 0
    sessionSolved = 0
  }

  /** Clean solves this visit, out of first attempts: the score the foot of the panel keeps. */
  let sessionAsked = $state(0)
  let sessionSolved = $state(0)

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
  /** The hub shown when nothing is due: how many puzzles exist, and the ones coming back. */
  const hubQueue = $derived(records ? queue(records, Date.now()) : null)
  const upcoming = $derived(hubQueue?.waiting ?? [])
  const available = $derived((hubQueue?.due.length ?? 0) + (hubQueue?.fresh.length ?? 0))
  const totalPuzzles = $derived(records?.filter((r) => r.puzzle).length ?? 0)
  const solvedTotal = $derived(records?.reduce((sum, r) => sum + r.progress.solved, 0) ?? 0)

  const dueText = (due: number) =>
    new Date(due).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

  /** Train a puzzle before it is due; the answer still counts towards its schedule. */
  function practiceEarly(id: string) {
    currentId = id
    status = 'asking'
    hint = false
    wrong = null
    typed = ''
    unclear = false
    recorded = false
  }
  const colour = $derived(puzzle?.color === 'b' ? 'Black' : 'White')
  const shownFen = $derived(puzzle ? (done ? after : puzzle.fen) : '')
  const topColor = $derived<'w' | 'b'>(puzzle?.color === 'w' ? 'b' : 'w')
  const barName = (c: 'w' | 'b') =>
    !current || !puzzle ? '' : c === puzzle.color ? current.player : current.opponent
  const barSub = (c: 'w' | 'b') =>
    `${c === 'w' ? 'White' : 'Black'}${puzzle && c === puzzle.color ? ' · you' : ''}`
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
    if (!recorded) {
      sessionAsked++
      if (correct && !hint) sessionSolved++
    }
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
    if (!recorded) sessionAsked++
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
    <div class="left">
      <PlayerBar
        name={barName(topColor)}
        sub={barSub(topColor)}
        color={topColor}
        fen={shownFen}
        active={puzzle.color === topColor}
      />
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
      <PlayerBar
        name={barName(puzzle.color)}
        sub={barSub(puzzle.color)}
        color={puzzle.color}
        fen={shownFen}
        active={!done}
      />
    </div>

    <aside class="panel" class:solved={status === 'solved'} class:wrong={status === 'wrong'}>
      <div class="head">
        <h1>
          {#if status === 'solved'}
            <Icon name="check" size={22} />Correct
          {:else if status === 'wrong'}
            <Icon name="x" size={20} />{`Find the best move for ${colour}`}
          {:else if status === 'shown'}
            The best move
          {:else}
            {`Find the best move for ${colour}`}
          {/if}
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
            <Icon name="bulb" size={16} />Get a hint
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
          {#if sessionAsked}
            · session {sessionSolved}/{sessionAsked} solved
          {/if}
        </span>
        {#if players && players.length > 1}
          <PlayerPick {players} value={player} onchange={pickPlayer} />
        {/if}
      </div>
    </aside>
  </div>
{:else if failed || players?.length === 0 || (progress && progress.done < progress.total) || records === null}
  <div class="panel notice">
    <h1>Puzzles</h1>
    {#if failed}
      <p class="error" role="alert">The puzzles couldn’t be prepared. Reload the page to try again.</p>
    {:else if players?.length === 0}
      <p>Puzzles come from your own mistakes. Review a game first — the Games tab is up top.</p>
    {:else if progress && progress.done < progress.total}
      <p role="status">Looking through your mistakes: {progress.done} of {progress.total}.</p>
    {:else}
      <p role="status">Reading your reviews…</p>
    {/if}
    {#if players && players.length > 1}
      <PlayerPick {players} value={player} onchange={pickPlayer} />
    {/if}
  </div>
{:else}
  <div class="hub">
    <div class="panel notice hub-head">
      <div class="hub-top">
        <div class="hub-intro">
          <h1>Puzzles</h1>
          <p>
            {#if waiting > 0}
              Nothing is due right now. {waiting} {waiting === 1 ? 'puzzle comes' : 'puzzles come'} back later
              — or train one early below.
            {:else if records.some((r) => r.puzzle)}
              That is all of them for now.
            {:else}
              No clear puzzles yet. A mistake becomes one when a single move was much better than the rest.
            {/if}
          </p>
        </div>
        {#if players && players.length > 1}
          <PlayerPick {players} value={player} onchange={pickPlayer} />
        {/if}
      </div>
      <div class="stats" role="group" aria-label="Puzzle progress">
        <span><strong>{available}</strong>due now</span>
        <span><strong>{upcoming.length}</strong>coming back</span>
        <span><strong>{totalPuzzles}</strong>from your games</span>
        <span><strong>{solvedTotal}</strong>times solved</span>
      </div>
    </div>

    {#if upcoming.length}
      <h2>Coming back</h2>
      <p class="hint">Your mistakes, on a schedule. Tap one to train it now instead of waiting.</p>
      <div class="tiles">
        {#each upcoming as r (r.id)}
          {@const p = r.puzzle}
          <button
            type="button"
            class="panel tile"
            onclick={() => practiceEarly(r.id)}
            aria-label={`Train puzzle from your game against ${r.opponent}, move ${Math.floor(p.moveIndex / 2) + 1}, due ${dueText(r.progress.due)}`}
          >
            <MiniBoard fen={p.fen} flipped={p.color === 'b'} />
            <Badge label={p.label} size={20} />
            <span class="tile-meta">
              <strong>vs {r.opponent}</strong>
              <small>Move {Math.floor(p.moveIndex / 2) + 1} · back {dueText(r.progress.due)}</small>
            </span>
          </button>
        {/each}
      </div>
    {/if}
  </div>
{/if}

<style>
  .puzzle {
    --board: max(340px, min(100dvh - var(--header) - 118px, 100vw - 440px, 760px));
    display: grid;
    grid-template-columns: var(--board) minmax(0, 380px);
    justify-content: center;
    align-items: start;
    gap: 24px;
    padding: 8px 8px 12px;
  }
  .left {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  h1 {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 22px;
    color: var(--strong);
  }
  aside.solved {
    --puz: var(--good);
  }
  aside.wrong {
    --puz: var(--blunder);
  }
  aside.solved,
  aside.wrong {
    box-shadow:
      inset 0 3px 0 var(--puz),
      0 2px 6px rgba(0, 0, 0, 0.18);
  }
  aside.solved h1,
  aside.wrong h1 {
    color: var(--puz);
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
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 12px 18px;
    border-top: 1px solid var(--line);
    color: var(--dim);
    text-align: center;
  }
  .notice :global(.pick) {
    margin-top: 16px;
  }
  .hub {
    max-width: 980px;
    margin: 24px auto;
    padding: 0 16px 32px;
  }
  .hub .notice {
    max-width: none;
    margin: 0;
  }
  .hub-top {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 14px 24px;
  }
  .hub-intro {
    max-width: 560px;
  }
  .hub-intro p {
    margin-top: 6px;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    margin-top: 20px;
    padding-top: 16px;
    border-top: 1px solid var(--line);
    color: var(--dim);
    font-size: 12px;
  }
  .stats span {
    padding: 0 18px;
    border-inline-start: 1px solid var(--line);
  }
  .stats span:first-child {
    padding-inline-start: 0;
    border-inline-start: 0;
  }
  .stats strong {
    display: block;
    font-size: 24px;
    font-weight: 400;
    color: var(--strong);
  }
  .hub h2 {
    margin: 24px 0 4px;
    font-size: 17px;
    color: var(--strong);
  }
  .hint {
    color: var(--dim);
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 12px;
    margin-top: 14px;
  }
  .tile {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px;
    border: 0;
    color: var(--strong);
    text-align: left;
    cursor: pointer;
  }
  .tile:hover {
    background: var(--panel2);
  }
  .tile :global(.badge) {
    position: absolute;
    top: 16px;
    right: 16px;
  }
  .tile-meta {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .tile-meta small {
    color: var(--dim);
  }
  @media (max-width: 800px) {
    .stats {
      grid-template-columns: repeat(2, 1fr);
      gap: 14px 0;
    }
    .stats span:nth-child(3) {
      padding-inline-start: 0;
      border-inline-start: 0;
    }
    .hub-top {
      flex-direction: column;
    }
  }
  @media (max-width: 800px) {
    .puzzle {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 0;
      padding: 0 0 24px;
    }
    .left {
      padding: 6px 10px 0;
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
