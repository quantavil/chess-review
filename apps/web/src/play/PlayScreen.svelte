<script lang="ts">
  import { type Color, type Eval, PRESETS, turnOf } from '@chessreview/core'
  import Board from '../board/Board.svelte'
  import { liveAnalysis } from '../data'
  import { evalText } from '../shell/format'
  import { applyMove, resolveMove, resultText, START_FEN } from './model'

  let side = $state<Color>('w')
  let fen = $state(START_FEN)
  /** Every position of the game, for take-back. Parallel to `sans`, starting position first. */
  let stack = $state<string[]>([START_FEN])
  let sans = $state<string[]>([])
  let ucis = $state<string[]>([])
  let lastUci = $state<string | null>(null)
  let thinking = $state(false)
  let over = $state<string | null>(null)
  let failed = $state(false)
  let lastEval = $state.raw<Eval | null>(null)

  /** Bumped whenever the game changes under a running search, so its result is dropped. */
  let token = 0
  let abort: AbortController | null = null

  const userTurn = $derived(turnOf(fen) === side && !thinking && !over)
  const check = $derived(/(?:\+|#)$/.test(sans.at(-1) ?? ''))
  const rows = $derived.by(() => {
    const out: { number: number; white?: string; black?: string }[] = []
    sans.forEach((san, i) => {
      const number = Math.floor(i / 2) + 1
      let row = out.at(-1)
      if (!row || row.number !== number) out.push((row = { number }))
      if (i % 2 === 0) row.white = san
      else row.black = san
    })
    return out
  })

  /** Plays a move on the board state; returns false when the move is not legal here. */
  function play(uci: string): boolean {
    const step = applyMove(fen, uci)
    if (!step) return false
    fen = step.after
    stack = [...stack, step.after]
    sans = [...sans, step.san]
    ucis = [...ucis, uci]
    lastUci = uci
    over = resultText(fen, side)
    return true
  }

  async function engineMove(fromFen: string) {
    const mine = ++token
    abort?.abort()
    abort = new AbortController()
    thinking = true
    failed = false
    try {
      const result = await (await liveAnalysis()).analyse(fromFen, PRESETS.quick, abort.signal)
      if (mine !== token) return
      lastEval = result.eval
      const uci = result.line[0]
      if (uci) play(uci)
    } catch {
      if (mine === token) failed = true
    } finally {
      if (mine === token) thinking = false
    }
  }

  function move(from: string, to: string) {
    if (!userTurn) return
    const uci = resolveMove(fen, from, to)
    if (uci && play(uci) && !over) void engineMove(fen)
  }

  function newGame(next: Color) {
    token++
    abort?.abort()
    side = next
    fen = START_FEN
    stack = [START_FEN]
    sans = []
    ucis = []
    lastUci = null
    thinking = false
    over = null
    failed = false
    lastEval = null
    if (next === 'b') void engineMove(START_FEN)
  }

  /** Takes back the last pair of moves (or the last move, when the computer has just played). */
  function undo() {
    if (thinking || sans.length === 0) return
    token++
    abort?.abort()
    const back = turnOf(fen) === side ? 2 : 1
    const keep = Math.max(0, sans.length - back)
    sans = sans.slice(0, keep)
    ucis = ucis.slice(0, keep)
    stack = stack.slice(0, keep + 1)
    fen = stack.at(-1)!
    lastUci = ucis.at(-1) ?? null
    over = null
    failed = false
    lastEval = null
  }

  function resign() {
    token++
    abort?.abort()
    thinking = false
    over = 'You resigned. Computer wins.'
  }
</script>

<svelte:head><title>Play · chessreview</title></svelte:head>

<div class="play">
  <div class="boardcell">
    <Board {fen} flipped={side === 'b'} lastMove={lastUci} {check} movable={userTurn} onmove={move} />
  </div>

  <aside class="panel">
    <div class="head">
      <h1>
        {over
          ? over
          : failed
            ? 'The computer couldn’t move'
            : thinking
              ? 'Computer is thinking…'
              : userTurn
                ? 'Your move'
                : 'Computer to move'}
      </h1>
      <p>
        You play {side === 'w' ? 'White' : 'Black'} against the computer, on this device: no account, nothing
        uploaded. Pawns promote to a queen.
      </p>
      {#if failed}
        <p class="error" role="alert">The engine couldn’t run. Start a new game to try again.</p>
      {:else if lastEval}
        <p>Last evaluation {evalText(lastEval)} (from White).</p>
      {/if}
    </div>

    <div class="moves" role="group" aria-label="Moves played">
      {#each rows as row (row.number)}
        <span class="number">{row.number}.</span>
        <span>{row.white ?? ''}</span>
        <span>{row.black ?? ''}</span>
      {:else}
        <p class="empty">No moves yet.</p>
      {/each}
    </div>

    <div class="controls">
      <div class="colours" role="group" aria-label="Play as">
        <button
          type="button"
          class="btn"
          class:primary={side === 'w'}
          aria-pressed={side === 'w'}
          disabled={thinking}
          onclick={() => newGame('w')}
        >
          White
        </button>
        <button
          type="button"
          class="btn"
          class:primary={side === 'b'}
          aria-pressed={side === 'b'}
          disabled={thinking}
          onclick={() => newGame('b')}
        >
          Black
        </button>
      </div>
      <button type="button" class="btn" onclick={() => newGame(side)} disabled={thinking}>New game</button>
      <button type="button" class="btn" onclick={undo} disabled={thinking || sans.length === 0}>
        Take back
      </button>
      <button type="button" class="btn" onclick={resign} disabled={thinking || over !== null}>Resign</button>
    </div>
  </aside>
</div>

<style>
  .play {
    --board: max(360px, min(100dvh - var(--header) - 24px, 100vw - 440px, 760px));
    display: grid;
    grid-template-columns: var(--board) minmax(0, 380px);
    justify-content: center;
    /* Stretch: the side panel runs the full height of the board, controls pinned to its foot. */
    align-items: stretch;
    gap: 24px;
    padding: 8px 8px 12px;
  }
  aside {
    display: flex;
    flex-direction: column;
  }
  h1 {
    font-size: 22px;
    color: var(--strong);
  }
  .head {
    padding: 18px;
    border-bottom: 1px solid var(--line);
  }
  .head p {
    margin-top: 8px;
  }
  .moves {
    display: grid;
    flex: 1;
    grid-template-columns: 44px 1fr 1fr;
    align-content: start;
    padding: 10px 16px;
    color: var(--strong);
  }
  .moves .number {
    color: var(--dim);
  }
  .moves .empty {
    grid-column: 1 / -1;
    color: var(--dim);
  }
  .controls {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    padding: 14px 18px;
    border-top: 1px solid var(--line);
  }
  .controls .btn {
    width: 100%;
  }
  .colours {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    grid-column: 1 / -1;
  }
  @media (max-width: 800px) {
    .play {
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
    aside {
      border-radius: 0;
    }
    .moves {
      flex: none;
      min-height: 120px;
    }
  }
</style>
