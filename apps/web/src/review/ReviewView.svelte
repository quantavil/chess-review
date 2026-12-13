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
  import EvalBar from '../board/EvalBar.svelte'
  import { type Exploration, explore, fenOf, lineMoves, play, stepTo } from '../board/explore'
  import PlayerBar from '../board/PlayerBar.svelte'
  import { arrow, tacticShapes } from '../board/shapes'
  import { liveAnalysis } from '../data'
  import type { LiveEval } from '../data/live'
  import Badge from '../shell/Badge.svelte'
  import { evalText, formatClock } from '../shell/format'
  import Icon from '../shell/Icon.svelte'
  import { prefs, setPrefs } from '../shell/prefs.svelte'
  import Graph from './Graph.svelte'
  import MoveList from './MoveList.svelte'
  import { clocksAt, commentary, headline, labelCounts, reviewPgn, sideFor, turningPoints } from './model'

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
  let copied = $state(false)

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
  const counts = $derived(labelCounts(review, me))
  const liveLine = $derived(
    line && live?.line[0]
      ? lineMoves(fen, live.line.slice(0, 6))
          .map((m) => m.text)
          .join(' ')
      : '',
  )

  async function copyPgn() {
    try {
      await navigator.clipboard.writeText(reviewPgn(review))
      copied = true
      setTimeout(() => (copied = false), 2000)
    } catch {
      copied = false
    }
  }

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
  <div class="evalcell">
    <EvalBar eval={shownEval} {whiteShare} {flipped} />
  </div>

  {#each order as side, i (side)}
    <div class="barcell" class:top={i === 0} class:bottom={i === 1}>
      <PlayerBar
        name={review[side]}
        sub={`${review.headers[side === 'white' ? 'WhiteElo' : 'BlackElo'] ?? ''}${me === side ? ' · you' : ''}`}
        color={side === 'white' ? 'w' : 'b'}
        fen={review.fens[ply]}
        active={fen.split(' ')[1] === (side === 'white' ? 'w' : 'b')}
        accuracy={review.accuracy[side]}
        clock={clocks[side] !== null ? formatClock(clocks[side]) : ''}
      />
    </div>
  {/each}

  <div class="boardcell">
    <Board {fen} {flipped} {lastMove} {check} {shapes} badge={boardBadge} onmove={tryMove} />
  </div>

  <div class="graphcell">
    <Graph {review} {ply} points={points.map((p) => p.ply)} onselect={goto} />
  </div>

  <aside class="panel">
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

    {#if counts.length}
      <div class="counts" role="group" aria-label="Move classifications">
        {#each counts as c (c.label)}
          <span title={c.label}><Badge label={c.label} />{c.count}</span>
        {/each}
      </div>
    {/if}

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
          {#if liveLine}
            <p>Best line: {liveLine}</p>
          {/if}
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
      <button type="button" aria-label="First move" title="First move (Home)" onclick={() => step('first')}>
        <Icon name="first" />
      </button>
      <button type="button" aria-label="Previous move" title="Previous move (←)" onclick={() => step('prev')}>
        <Icon name="prev" />
      </button>
      <button type="button" aria-label="Next move" title="Next move (→)" onclick={() => step('next')}>
        <Icon name="next" />
      </button>
      <button type="button" aria-label="Last move" title="Last move (End)" onclick={() => step('last')}>
        <Icon name="last" />
      </button>
      <button
        type="button"
        aria-label="Flip board"
        title="Flip board (F)"
        onclick={() => (flipped = !flipped)}
      >
        <Icon name="flip" />
      </button>
      <button type="button" aria-label="Copy PGN" title={copied ? 'Copied' : 'Copy PGN'} onclick={copyPgn}>
        <Icon name={copied ? 'check' : 'copy'} />
      </button>
    </div>
  </aside>
</div>

<style>
  .review {
    --board: max(340px, min(100dvh - var(--header) - 254px, 100vw - 520px, 720px));
    display: grid;
    grid-template-columns: 16px var(--board) minmax(0, 440px);
    grid-template-rows: auto var(--board) auto 118px;
    justify-content: center;
    column-gap: 10px;
    row-gap: 10px;
    padding: 8px 8px 12px;
  }
  .evalcell {
    grid-area: 2 / 1;
  }
  .barcell.top {
    grid-area: 1 / 2;
  }
  .barcell.bottom {
    grid-area: 3 / 2;
  }
  .boardcell {
    grid-area: 2 / 2;
  }
  .graphcell {
    grid-area: 4 / 2;
  }
  aside {
    grid-area: 1 / 3 / 5 / 4;
    display: flex;
    flex-direction: column;
    margin-left: 6px;
    min-height: 0;
    overflow: hidden;
  }
  .counts {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    padding: 10px 16px;
    border-bottom: 1px solid var(--line);
    font-size: 13px;
    font-weight: 700;
    color: var(--strong);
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
    grid-template-columns: repeat(6, 1fr);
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
    .barcell.top {
      order: 1;
    }
    .boardcell {
      order: 2;
      align-self: center;
      width: min(100%, 600px);
    }
    .evalcell {
      order: 3;
    }
    .barcell.bottom {
      order: 4;
    }
    .counts {
      order: 5;
      padding: 8px 12px;
      background: var(--panel);
    }
    .turns {
      order: 6;
      background: var(--panel);
    }
    .say {
      order: 7;
      padding: 10px 12px;
      background: var(--panel);
    }
    h1 {
      font-size: 17px;
    }
    .graphcell {
      order: 8;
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
