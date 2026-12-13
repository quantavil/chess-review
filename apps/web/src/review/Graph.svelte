<script lang="ts">
  import { moveName, type Review } from '@chessreview/core'
  import { evalText } from '../shell/format'
  import { graphSummary } from './model'

  let {
    review,
    ply,
    points,
    onselect,
  }: { review: Review; ply: number; points: number[]; onselect: (ply: number) => void } = $props()

  const n = $derived(review.winSeries.length - 1)
  const x = (i: number) => (i / Math.max(1, n)) * 1000
  const line = $derived(
    review.winSeries.map((v, i) => `${x(i).toFixed(1)},${(100 - v).toFixed(1)}`).join(' '),
  )
  const current = $derived(review.moves[ply - 1])
  /** Cursor position as percentages, for the number that follows it along the curve. */
  const nowX = $derived(Math.min(96, Math.max(4, (ply / Math.max(1, n)) * 100)))
  const nowY = $derived(100 - (review.winSeries[ply] ?? 50))
  const nowEval = $derived(review.evals[ply] ? evalText(review.evals[ply]) : '')
</script>

<div class="graph">
  <svg viewBox="0 0 1000 100" preserveAspectRatio="none" role="img" aria-label={graphSummary(review)}>
    <polygon class="area" points="0,50 {line} 1000,50" />
    <polyline class="curve" points={line} />
    <line class="mid" x1="0" x2="1000" y1="50" y2="50" />
    {#each points as p (p)}
      {@const y = 100 - review.winSeries[p]!}
      <line class="turn" x1={x(p)} x2={x(p)} y1="0" y2="100" />
      <line class="dot" class:on={p === ply} x1={x(p)} x2={x(p)} y1={y} y2={y + 0.01} />
    {/each}
    <line class="cursor" x1={x(ply)} x2={x(ply)} y1="0" y2="100" />
  </svg>
  <!-- White's win chance on the vertical axis, and the evaluation at the cursor. -->
  <span class="axis a-top">100</span>
  <span class="axis a-mid">50</span>
  <span class="axis a-bot">0</span>
  {#if nowEval}
    <span class="now" class:below={nowY < 30} style:left="{nowX}%" style:top="{nowY}%">{nowEval}</span>
  {/if}
  <!-- A range input over the picture gives click, drag and keyboard seeking natively. -->
  <input
    type="range"
    min="0"
    max={n}
    value={ply}
    aria-label="Position in the game"
    aria-valuetext={current ? moveName(current) : 'Start'}
    oninput={(e) => onselect(Number(e.currentTarget.value))}
  >
</div>

<style>
  .graph {
    position: relative;
    height: 100%;
    padding: 6px 0;
    background: var(--panel);
    border-radius: 5px;
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  line,
  polyline {
    vector-effect: non-scaling-stroke;
  }
  .area {
    fill: var(--area);
  }
  .curve {
    fill: none;
    stroke: #d85000;
    stroke-width: 2;
  }
  .axis {
    position: absolute;
    left: 6px;
    font-size: 10px;
    line-height: 1;
    color: var(--dim);
    pointer-events: none;
  }
  .a-top {
    top: 5px;
  }
  .a-mid {
    top: 50%;
    transform: translateY(-50%);
  }
  .a-bot {
    bottom: 5px;
  }
  .now.below {
    transform: translate(-50%, 60%);
  }
  .now {
    position: absolute;
    transform: translate(-50%, -150%);
    padding: 1px 5px;
    border: 1px solid var(--line);
    border-radius: 3px;
    background: var(--panel2);
    color: var(--strong);
    font-size: 11px;
    font-weight: 700;
    line-height: 1.3;
    pointer-events: none;
  }
  .mid {
    stroke: #707070;
    stroke-width: 1;
  }
  .turn {
    stroke: #777;
    stroke-width: 1;
  }
  .dot {
    stroke: #db3031;
    stroke-width: 9;
    stroke-linecap: round;
  }
  .dot.on {
    stroke-width: 12;
  }
  .cursor {
    stroke: var(--accent);
    stroke-width: 2;
  }
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    appearance: none;
    background: none;
    cursor: pointer;
    opacity: 0;
  }
  input::-webkit-slider-thumb {
    appearance: none;
    width: 2px;
    height: 100%;
  }
  input::-moz-range-thumb {
    width: 2px;
    height: 100%;
    border: 0;
  }
  .graph:has(input:focus-visible) {
    outline: 2px solid var(--accent);
  }
</style>
