<script lang="ts">
  import { isKeyMoment, type MoveReview, type Review } from '@chessreview/core'
  import { lineMoves } from '../board/explore'
  import Badge from '../shell/Badge.svelte'
  import { evalText, MARKS } from '../shell/format'

  let {
    review,
    ply,
    onselect,
    online,
  }: {
    review: Review
    ply: number
    onselect: (ply: number) => void
    /** Shows `count` moves of the engine's line from the position before the move at `ply`. */
    online: (ply: number, count: number) => void
  } = $props()

  let list: HTMLDivElement

  const rows = $derived.by(() => {
    const out: { number: number; white?: MoveReview; black?: MoveReview }[] = []
    for (const m of review.moves) {
      let row = out.at(-1)
      if (!row || row.number !== m.number) out.push((row = { number: m.number }))
      row[m.color === 'w' ? 'white' : 'black'] = m
    }
    return out
  })

  // The list scrolls itself; scrollIntoView would move the page too.
  $effect(() => {
    const el = list.querySelector<HTMLElement>(`[data-ply="${ply}"]`)
    if (ply === 0) list.scrollTop = 0
    else if (el) list.scrollTop = el.offsetTop - list.clientHeight / 2 + el.clientHeight
  })
</script>

<div class="list" bind:this={list} role="group" aria-label="Moves">
  {#each rows as row (row.number)}
    <span class="number">{row.number}</span>
    {#each [row.white, row.black] as m, i (i)}
      {#if m}
        <button
          type="button"
          class="move"
          data-ply={m.ply}
          aria-current={m.ply === ply ? 'step' : undefined}
          onclick={() => onselect(m.ply)}
        >
          <span class="san">{m.san}<Badge label={m.label} /></span>
          <small>{evalText(review.evals[m.ply]!)}</small>
        </button>
      {:else}
        <span></span>
      {/if}
    {/each}
    {#each [row.white, row.black] as m, i (i)}
      {#if m && isKeyMoment(m.label) && m.bestUci !== m.uci}
        <div class="variation">
          <b style:color={MARKS[m.label]?.color}>{m.label}.</b>
          {m.bestSan} was best.
          <div class="line">
            {#each lineMoves(
              review.fens[m.ply - 1]!,
              (review.lines[m.ply - 1] ?? []).slice(0, 6),
            ) as step (step.index)}
              <button type="button" onclick={() => online(m.ply, step.index + 1)}>{step.text}</button>
            {/each}
          </div>
        </div>
      {/if}
    {/each}
  {/each}
</div>

<style>
  .list {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    display: grid;
    grid-template-columns: 44px 1fr 1fr;
    align-content: start;
    border-top: 1px solid var(--line);
  }
  .number {
    padding: 6px 0;
    background: var(--panel2);
    text-align: center;
    color: var(--dim);
  }
  button {
    border: 0;
    background: none;
    color: inherit;
    cursor: pointer;
  }
  .move {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 10px;
    font-size: 15px;
    color: var(--strong);
  }
  .move:hover {
    background: var(--panel2);
  }
  .san {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .move small {
    font-size: 12px;
    color: var(--dim);
  }
  .move[aria-current] {
    background: var(--current);
    color: #fff;
  }
  .move[aria-current] small {
    color: #cfe3f5;
  }
  .variation {
    grid-column: 1 / -1;
    padding: 7px 14px;
    background: var(--panel2);
    border-block: 1px solid var(--line);
    font-size: 13px;
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    color: var(--dim);
  }
  .line button {
    padding: 2px 4px;
    font-size: 13px;
  }
  .line button:hover {
    color: var(--strong);
  }
</style>
