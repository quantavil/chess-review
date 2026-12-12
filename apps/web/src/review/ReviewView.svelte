<script lang="ts">
  import {
    explainReviewMove,
    isNotable,
    PRESETS,
    type Review,
    replay,
    type Side,
    sanOf,
    winPercent,
  } from '@chessreview/core'
  import { onMount, untrack } from 'svelte'
  import Board from '../board/Board.svelte'
  import { type Exploration, explore, fenOf, lineMoves, play, stepTo } from '../board/explore'
  import { arrow, tacticShapes } from '../board/shapes'
  import { liveAnalysis } from '../data'
  import type { LiveEval } from '../data/live'
  import Badge from '../shell/Badge.svelte'
  import { evalText, formatClock } from '../shell/format'
  import Icon from '../shell/Icon.svelte'
  import { prefs, setPrefs } from '../shell/prefs.svelte'
  import Graph from './Graph.svelte'
  import MoveList from './MoveList.svelte'
  import { clocksAt, commentary, headline, sideFor, turningPoints } from './model'

  let { review, me: asked, initialPly }: { review: Review; me: string | null; initialPly: number } = $props()

  const n = $derived(review.moves.length)
  const me = $derived(sideFor(review, asked ?? prefs.player))
  const points = $derived(turningPoints(review, me))

  // The starting values are read once: from here on the player is in charge of both.
  let ply = $state(untrack(() => Math.min(initialPly, review.moves.length)))
  let flipped = $state(untrack(() => me === 'black'))
  /** Moves being tried out from a position of the game; never stored. */
  let line = $state.raw<Exploration | null>(null)
  /** True while the reader is looking for a better move than the one played, so no hints are shown. */
  let trying = $state(false)
  let live = $state.raw<LiveEval | null>(null)
  let liveFailed = $state(false)

  const move = $derived(ply > 0 ? review.moves[ply - 1]! : null)
  /** The classification badge sits on the piece that just moved; sidelines have no badge. */
  const boardBadge = $derived(!line && move ? { label: move.label, square: move.uci.slice(2, 4) } : null)
  const tactic = $derived(ply > 0 ? explainReviewMove(review, ply - 1) : null)
  const fen = $derived(line ? fenOf(line) : review.fens[ply]!)
  const lastMove = $derived(
    line && line.at > 0 ? line.moves[line.at - 1]! : line ? null : (move?.uci ?? null),
  )
  const check = $derived(
    line
      ? (replay(line.root, line.moves.slice(0, line.at)).at(-1)?.check ?? false)
      : /[+#]$/.test(move?.san ?? ''),
  )
  const better = $derived(!!move?.bestUci && move.bestUci !== move.uci)
  const shapes = $derived.by(() => {
    if (line) return trying ? [] : tacticShapes(tactic, fen)
    if (!move || !isNotable(move.label)) return []
    return better ? [arrow(move.bestUci, 'green'), arrow(move.uci, 'red')] : []
  })

  // A link that says which side is the reader's also tells the puzzles and the games list who they are.
  onMount(() => {
    const side = sideFor(review, asked)
    if (side) setPrefs({ me: review[side] })
  })

  // The engine looks at any position that is not part of the game.
  const unexplored = $derived(line && line.at > 0 ? fen : null)
  $effect(() => {
    const target = unexplored
    const limits = PRESETS[prefs.preset]
    live = null
    liveFailed = false
    if (!target) return
    const abort = new AbortController()
    liveAnalysis()
      .analyse(target, limits, abort.signal)
      .then((result) => {
        if (!abort.signal.aborted) live = result
      })
      .catch(() => {
        if (!abort.signal.aborted) liveFailed = true
      })
    return () => abort.abort()
  })

  const whiteShare = $derived(line && live ? winPercent(live.eval.cp) : review.winSeries[ply]!)
  const shownEval = $derived(line ? (live?.eval ?? null) : review.evals[ply]!)
  const clocks = $derived(clocksAt(review, ply))
  const order = $derived<Side[]>(flipped ? ['white', 'black'] : ['black', 'white'])

  function goto(to: number) {
    line = null
    trying = false
    ply = Math.max(0, Math.min(n, to))
  }
  function step(to: 'first' | 'prev' | 'next' | 'last') {
    if (line) {
      const at = { first: 0, prev: line.at - 1, next: line.at + 1, last: line.moves.length }[to]
      line = stepTo(line, at)
    } else goto({ first: 0, prev: ply - 1, next: ply + 1, last: n }[to])
  }
  function tryMove(from: string, to: string) {
    const next = play(line ?? explore(fen), from, to)
    if (next) line = next
  }
  function tryYourself() {
    trying = true
    line = explore(review.fens[ply - 1]!)
  }
  /** The engine's line from before the move at `at`, with `count` of its moves on the board. */
  function showLine(at: number, count = 1) {
    ply = at
    trying = false
    line = explore(review.fens[at - 1]!, (review.lines[at - 1] ?? []).slice(0, 8), count)
  }
  function back() {
    line = null
    trying = false
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return
    if (e.target instanceof Element && e.target.closest('input, textarea, select, [popover]')) return
    const keys: Record<string, () => void> = {
      ArrowLeft: () => step('prev'),
      ArrowRight: () => step('next'),
      Home: () => step('first'),
      End: () => step('last'),
      f: () => (flipped = !flipped),
      Escape: back,
    }
    const run = keys[e.key]
    if (!run) return
    e.preventDefault()
    run()
  }
</script>

<svelte:window {onkeydown} />
<svelte:head><title>{review.white} vs {review.black} · chessreview</title></svelte:head>

<div class="review">
  <div
    class="gauge"
    class:flipped
    role="img"
    aria-label={`Evaluation ${shownEval ? evalText(shownEval) : 'unknown'}`}
    style:--white="{whiteShare}%"
  >
    <div></div>
    {#if shownEval}
      <span class="gauge-num">{evalText(shownEval)}</span>
    {/if}
  </div>

  <div class="boardcell">
    <Board {fen} {flipped} {lastMove} {check} {shapes} badge={boardBadge} onmove={tryMove} />
  </div>

  <div class="graphcell">
    <Graph {review} {ply} points={points.map((p) => p.ply)} onselect={goto} />
  </div>

  <aside class="panel">
    {#each order as side, i (side)}
      <div class="player" class:bottom={i === 1}>
        <span class="name">{review[side]}</span>
        <small>
          {review.headers[side === 'white' ? 'WhiteElo' : 'BlackElo'] ?? ''}{me === side ? ' · you' : ''}
        </small>
        <span class="accuracy" title="Accuracy">{review.accuracy[side].toFixed(1)}%</span>
        {#if clocks[side] !== null}
          <time>{formatClock(clocks[side])}</time>
        {/if}
      </div>
    {/each}

    <div class="turns" role="group" aria-label="Turning points">
      {#each points as t (t.ply)}
        <button type="button" aria-pressed={ply === t.ply} onclick={() => goto(t.ply)}>
          <strong
            >{t.move.number}{t.move.color === 'w' ? '.' : '…'}{t.move.san}<Badge
              label={t.move.label}
              size={19}
            /></strong
          >
          {t.note}
        </button>
      {:else}
        <p>No mistakes or blunders in this game.</p>
      {/each}
    </div>

    <div class="say" aria-live="polite">
      {#if line}
        {#if trying && line.at === 0}
          <h1>Your turn</h1>
          <p>Find a better move than {move?.san}.</p>
        {:else}
          <h1>
            {#if !trying}
              The engine’s line
            {:else if line.moves[0] === move?.bestUci}
              That’s the engine’s move
            {:else}
              Your line
            {/if}
          </h1>
          <p>
            {#if liveFailed}
              The engine couldn’t analyse this position.
            {:else if line.at === 0}
              Step forward to follow the line.
            {:else if live}
              Evaluation {evalText(live.eval)}{live.line[0]
                ? `. Best reply: ${sanOf(fen, live.line[0])}`
                : ''}.
            {:else}
              Thinking…
            {/if}
          </p>
          <p class="moves">
            {#each lineMoves(line.root, line.moves) as m (m.index)}
              <button
                type="button"
                aria-current={m.index + 1 === line.at ? 'step' : undefined}
                onclick={() => (line = stepTo(line!, m.index + 1))}
              >
                {m.text}
              </button>
            {/each}
          </p>
        {/if}
        <button type="button" class="btn primary" onclick={back}>Back to the game</button>
        {#if trying}
          <button type="button" class="btn" onclick={() => showLine(ply)}>Show the answer</button>
        {/if}
      {:else if !move}
        <h1>{review.opening || 'Start of the game'}</h1>
        <p>
          Accuracy: {review.white} {review.accuracy.white.toFixed(1)}%, {review.black}
          {review.accuracy.black.toFixed(1)}%.
        </p>
        {#if points[0]}
          <button type="button" class="btn primary" onclick={() => goto(points[0]!.ply)}>
            First turning point
          </button>
        {/if}
      {:else}
        <h1><Badge label={move.label} size={26} />{headline(move, me)}</h1>
        <p>{commentary(move, me, review.opening, tactic)}</p>
        {#if better}
          <button type="button" class="btn primary" onclick={tryYourself}>Try it yourself</button>
          <button type="button" class="btn" onclick={() => showLine(ply)}>Show the line</button>
        {/if}
      {/if}
    </div>

    <MoveList {review} ply={line ? -1 : ply} onselect={goto} online={showLine} />

    <div class="controls">
      <button type="button" aria-label="First move" onclick={() => step('first')}>
        <Icon name="first" />
      </button>
      <button type="button" aria-label="Previous move" onclick={() => step('prev')}>
        <Icon name="prev" />
      </button>
      <button type="button" aria-label="Next move" onclick={() => step('next')}><Icon name="next" /></button>
      <button type="button" aria-label="Last move" onclick={() => step('last')}><Icon name="last" /></button>
      <button type="button" aria-label="Flip board" onclick={() => (flipped = !flipped)}>
        <Icon name="flip" />
      </button>
    </div>
  </aside>
</div>

<style>
  .review {
    --board: max(360px, min(100dvh - var(--header) - 152px, 100vw - 500px, 720px));
    display: grid;
    grid-template-columns: 14px var(--board) minmax(0, 440px);
    grid-template-rows: var(--board) 120px;
    justify-content: center;
    column-gap: 8px;
    row-gap: 12px;
    padding: 8px 8px 12px;
  }
  .gauge {
    position: relative;
    grid-area: 1 / 1;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    overflow: hidden;
    background: #403d39;
    outline: 1px solid var(--line);
    border-radius: 2px;
  }
  .gauge-num {
    position: absolute;
    left: 50%;
    bottom: 8px;
    transform: translateX(-50%) rotate(180deg);
    writing-mode: vertical-rl;
    padding: 4px 2px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: var(--panel);
    color: var(--strong);
    font-size: 10px;
    font-weight: 700;
    line-height: 1;
  }
  .gauge.flipped {
    justify-content: flex-start;
  }
  .gauge div {
    height: var(--white);
    background: #e6e6e6;
    transition: height 0.2s;
  }
  .boardcell {
    grid-area: 1 / 2;
  }
  .graphcell {
    grid-area: 2 / 2;
  }
  aside {
    grid-area: 1 / 3 / 3 / 4;
    display: flex;
    flex-direction: column;
    margin-left: 12px;
    min-height: 0;
    overflow: hidden;
  }
  .player {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    padding: 8px 14px;
    font-size: 15px;
    color: var(--strong);
  }
  .player small,
  .accuracy {
    font-size: 13px;
    color: var(--dim);
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .accuracy {
    margin-left: auto;
  }
  time {
    min-width: 72px;
    padding: 1px 10px;
    background: var(--panel2);
    border-radius: 3px;
    text-align: right;
    font-size: 20px;
    font-weight: 700;
  }
  .turns {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    border-block: 1px solid var(--line);
  }
  .turns button {
    padding: 8px 4px;
    border: 0;
    border-bottom: 3px solid transparent;
    background: none;
    color: var(--dim);
    font-size: 12px;
    cursor: pointer;
  }
  .turns button[aria-pressed="true"] {
    border-bottom-color: var(--accent);
    background: var(--panel2);
  }
  .turns strong {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    font-size: 16px;
    color: var(--strong);
  }
  .turns p {
    padding: 12px 16px;
  }
  .say {
    padding: 14px 16px;
  }
  h1 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
    font-size: 19px;
    color: var(--strong);
  }
  .say p {
    margin-bottom: 12px;
  }
  .say .btn {
    margin-right: 8px;
  }
  .moves button {
    padding: 2px 5px;
    border: 0;
    border-radius: 3px;
    background: none;
    color: var(--strong);
    cursor: pointer;
  }
  .moves button[aria-current] {
    background: var(--current);
    color: #fff;
  }
  .controls {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    border-top: 1px solid var(--line);
    background: var(--panel);
  }
  .controls button {
    display: flex;
    justify-content: center;
    padding: 12px;
    border: 0;
    background: none;
    color: var(--text);
    cursor: pointer;
  }
  .controls button:hover {
    background: var(--panel2);
  }

  @media (max-width: 800px) {
    .review {
      display: flex;
      flex-direction: column;
      gap: 0;
      padding: 0 0 54px;
    }
    aside {
      display: contents;
    }
    .player {
      order: 1;
      min-height: 34px;
      padding: 4px 12px;
    }
    .boardcell {
      order: 2;
      align-self: center;
      width: min(100%, 600px);
    }
    .gauge,
    .gauge.flipped {
      order: 3;
      flex-direction: row;
      justify-content: flex-start;
      height: 6px;
      border-radius: 0;
    }
    .gauge div {
      width: var(--white);
      height: 100%;
    }
    .gauge-num {
      display: none;
    }
    .player.bottom {
      order: 4;
    }
    time {
      font-size: 17px;
    }
    .turns {
      order: 5;
      background: var(--panel);
    }
    .say {
      order: 6;
      padding: 10px 12px;
      background: var(--panel);
    }
    h1 {
      font-size: 17px;
    }
    .graphcell {
      order: 7;
      height: 58px;
    }
    .controls {
      position: fixed;
      z-index: 10;
      inset: auto 0 0;
      height: 54px;
    }
    .review :global(.list) {
      display: none;
    }
  }
</style>
