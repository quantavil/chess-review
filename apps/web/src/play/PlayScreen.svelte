<script lang="ts">
  import { type Color, type Eval, turnOf, winPercent } from '@chessreview/core'
  import Board from '../board/Board.svelte'
  import EvalBar from '../board/EvalBar.svelte'
  import PlayerBar from '../board/PlayerBar.svelte'
  import { liveAnalysis, reviewService } from '../data'
  import { evalText } from '../shell/format'
  import Icon from '../shell/Icon.svelte'
  import { prefs } from '../shell/prefs.svelte'
  import { reviewHash } from '../shell/route'
  import { applyMove, BOT_LEVELS, playPgn, resolveMove, resultText, START_FEN } from './model'

  let side = $state<Color>('w')
  /** Which side is at the bottom of the screen; independent of the side being played. */
  let viewFlipped = $state(false)
  let level = $state('casual')
  let fen = $state(START_FEN)
  /** Every position of the game, for take-back. Parallel to `sans`, starting position first. */
  let stack = $state<string[]>([START_FEN])
  let sans = $state<string[]>([])
  let ucis = $state<string[]>([])
  let lastUci = $state<string | null>(null)
  let thinking = $state(false)
  let over = $state<string | null>(null)
  let resigned = $state(false)
  let failed = $state(false)
  let lastEval = $state.raw<Eval | null>(null)
  let copied = $state(false)
  let reviewing = $state(false)
  let reviewFailed = $state(false)
  let movesEl = $state<HTMLDivElement | null>(null)

  /** Bumped whenever the game changes under a running search, so its result is dropped. */
  let token = 0
  let abort: AbortController | null = null

  const bot = $derived(BOT_LEVELS.find((l) => l.id === level) ?? BOT_LEVELS[1]!)
  const userTurn = $derived(turnOf(fen) === side && !thinking && !over)
  const check = $derived(/(?:\+|#)$/.test(sans.at(-1) ?? ''))
  const pgn = $derived(playPgn(sans, fen, side, resigned))
  const whiteShare = $derived(lastEval ? winPercent(lastEval.cp) : 50)
  const bottomColor = $derived<Color>(viewFlipped ? 'b' : 'w')
  const topColor = $derived<Color>(bottomColor === 'w' ? 'b' : 'w')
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

  // The score sheet follows the last move, as on Lichess and Chess.com.
  $effect(() => {
    void sans.length
    if (movesEl) movesEl.scrollTop = movesEl.scrollHeight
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
      const result = await (await liveAnalysis()).analyse(fromFen, bot.limits, abort.signal)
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
    viewFlipped = next === 'b'
    fen = START_FEN
    stack = [START_FEN]
    sans = []
    ucis = []
    lastUci = null
    thinking = false
    over = null
    resigned = false
    failed = false
    lastEval = null
    copied = false
    reviewing = false
    reviewFailed = false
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
    resigned = false
    failed = false
    lastEval = null
  }

  function resign() {
    token++
    abort?.abort()
    thinking = false
    over = 'You resigned. Computer wins.'
    resigned = true
  }

  async function copyPgn() {
    try {
      await navigator.clipboard.writeText(pgn)
      copied = true
      setTimeout(() => (copied = false), 2000)
    } catch {
      copied = false
    }
  }

  /** The game-over button Chess.com leads with: review this game on the review board. */
  async function reviewGame() {
    if (sans.length === 0 || reviewing) return
    reviewing = true
    reviewFailed = false
    try {
      const id = await (await reviewService()).start(pgn, prefs.preset)
      location.hash = reviewHash(id, side === 'w' ? 'White' : 'Black')
    } catch {
      reviewing = false
      reviewFailed = true
    }
  }

  const barName = (c: Color) => (c === side ? 'You' : 'Computer')
  const barSub = (c: Color) =>
    c === side ? (side === 'w' ? 'White' : 'Black') : `${bot.label} · ${c === 'w' ? 'White' : 'Black'}`
</script>

<svelte:head><title>Play · chessreview</title></svelte:head>

<div class="play">
  <div class="left">
    <PlayerBar
      name={barName(topColor)}
      sub={barSub(topColor)}
      color={topColor}
      {fen}
      active={!over && turnOf(fen) === topColor}
    />
    <div class="boardrow">
      <div class="evalcell">
        <EvalBar eval={lastEval} {whiteShare} flipped={viewFlipped} />
      </div>
      <div class="boardcell">
        <Board {fen} flipped={viewFlipped} lastMove={lastUci} {check} movable={userTurn} onmove={move} />
      </div>
    </div>
    <PlayerBar
      name={barName(bottomColor)}
      sub={barSub(bottomColor)}
      color={bottomColor}
      {fen}
      active={!over && turnOf(fen) === bottomColor}
    />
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
      <p class="caption">
        {bot.label} computer · you play {side === 'w' ? 'White' : 'Black'}. On this device: no account,
        nothing uploaded. Pawns promote to a queen.
      </p>
      {#if failed}
        <p class="error" role="alert">The engine couldn’t run. Start a new game to try again.</p>
      {:else if lastEval}
        <p>Last evaluation {evalText(lastEval)} (from White).</p>
      {/if}
      {#if reviewFailed}
        <p class="error" role="alert">The review couldn’t start. Copy the PGN and load it from Games.</p>
      {/if}
      {#if over && sans.length}
        <div class="after">
          <button type="button" class="btn primary" onclick={reviewGame} disabled={reviewing}>
            <Icon name="check" size={16} />{reviewing ? 'Starting review…' : 'Review this game'}
          </button>
          <button type="button" class="btn" onclick={copyPgn}>
            <Icon name={copied ? 'check' : 'copy'} size={16} />{copied ? 'Copied' : 'Copy PGN'}
          </button>
        </div>
      {/if}
    </div>

    <div class="moves" role="group" aria-label="Moves played" bind:this={movesEl}>
      {#each rows as row (row.number)}
        <span class="number">{row.number}.</span>
        <span
          class="san"
          class:current={sans.length === (row.number - 1) * 2 + 1}
          aria-current={sans.length === (row.number - 1) * 2 + 1 ? 'step' : undefined}
          >{row.white ?? ''}</span
        >
        <span
          class="san"
          class:current={sans.length === row.number * 2}
          aria-current={sans.length === row.number * 2 ? 'step' : undefined}
          >{row.black ?? ''}</span
        >
      {:else}
        <p class="empty">No moves yet.</p>
      {/each}
    </div>

    <div class="controls">
      <div class="seg full" role="group" aria-label="Play as">
        <button
          type="button"
          class="btn"
          aria-pressed={side === 'w'}
          disabled={thinking}
          onclick={() => newGame('w')}
        >
          <span class="disc w" aria-hidden="true"></span>White
        </button>
        <button
          type="button"
          class="btn"
          aria-pressed={side === 'b'}
          disabled={thinking}
          onclick={() => newGame('b')}
        >
          <span class="disc b" aria-hidden="true"></span>Black
        </button>
      </div>
      <div class="seg full" role="group" aria-label="Computer strength">
        {#each BOT_LEVELS as l (l.id)}
          <button
            type="button"
            class="btn"
            title={l.blurb}
            aria-pressed={level === l.id}
            disabled={thinking}
            onclick={() => (level = l.id)}
          >
            {l.label}
          </button>
        {/each}
      </div>
      <p class="blurb">{bot.blurb} Takes effect on the computer’s next move.</p>
      <button type="button" class="btn primary" onclick={() => newGame(side)} disabled={thinking}>
        <Icon name="plus" size={15} />New game
      </button>
      <button type="button" class="btn" onclick={undo} disabled={thinking || sans.length === 0}>
        <Icon name="undo" size={15} />Take back
      </button>
      <button type="button" class="btn" onclick={() => (viewFlipped = !viewFlipped)} title="Flip board">
        <Icon name="flip" size={15} />Flip
      </button>
      <button
        type="button"
        class="btn danger"
        onclick={resign}
        disabled={thinking || over !== null || sans.length === 0}
      >
        <Icon name="flag" size={15} />Resign
      </button>
      {#if sans.length}
        <button type="button" class="btn copy" onclick={copyPgn}>
          <Icon name={copied ? 'check' : 'copy'} size={15} />{copied ? 'Copied' : 'Copy PGN'}
        </button>
      {/if}
    </div>
  </aside>
</div>

<style>
  .play {
    --board: max(320px, min(100dvh - var(--header) - 118px, 100vw - 470px, 720px));
    display: grid;
    grid-template-columns: calc(var(--board) + 24px) minmax(0, 380px);
    justify-content: center;
    align-items: stretch;
    gap: 24px;
    padding: 8px 8px 12px;
  }
  .left {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .boardrow {
    display: grid;
    grid-template-columns: 16px minmax(0, 1fr);
    gap: 8px;
    min-height: 0;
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
    padding: 16px 18px;
    border-bottom: 1px solid var(--line);
  }
  .head p {
    margin-top: 6px;
  }
  .caption {
    font-size: 12.5px;
    color: var(--dim);
  }
  .after {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }
  .moves {
    display: grid;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    grid-template-columns: 44px 1fr 1fr;
    align-content: start;
    padding: 8px 12px;
    color: var(--strong);
    font-size: 15px;
  }
  .moves .number {
    padding: 5px 0;
    color: var(--dim);
    text-align: center;
  }
  .moves .san {
    padding: 5px 10px;
    border-radius: 3px;
  }
  .moves .san.current {
    background: var(--current);
    color: #fff;
  }
  .moves .empty {
    grid-column: 1 / -1;
    padding: 5px 10px;
    color: var(--dim);
  }
  .controls {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    padding: 12px 14px 14px;
    border-top: 1px solid var(--line);
  }
  .controls .btn {
    padding: 9px 4px;
    font-size: 12px;
  }
  .seg.full {
    display: flex;
    grid-column: 1 / -1;
  }
  .seg.full .btn {
    flex: 1;
  }
  .disc {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #fff;
  }
  .disc.b {
    background: #403d39;
  }
  .blurb {
    grid-column: 1 / -1;
    font-size: 12px;
    color: var(--dim);
  }
  .controls .copy {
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
    .left {
      padding: 6px 10px 0;
    }
    .boardrow {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .boardcell {
      order: 1;
      align-self: center;
      width: min(100%, 600px);
    }
    .evalcell {
      order: 2;
    }
    aside {
      border-radius: 0;
    }
    .moves {
      flex: none;
      min-height: 120px;
      max-height: 180px;
    }
  }
</style>
