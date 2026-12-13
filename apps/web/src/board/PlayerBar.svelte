<script lang="ts">
  import { capturedBy, materialDiff } from './captured'

  let {
    name,
    sub = '',
    color,
    fen = null,
    active = false,
    accuracy = null,
    clock = '',
    class: klass = '',
  }: {
    name: string
    /** Elo, "you", the engine name: whatever sits after the name in dim type. */
    sub?: string
    color: 'w' | 'b'
    /** When given, the pieces this side has captured and the material lead are shown. */
    fen?: string | null
    /** This side is to move: a dot on the avatar, the way Lichess marks the turn. */
    active?: boolean
    accuracy?: number | null
    clock?: string
    class?: string
  } = $props()

  const ROLES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' } as const
  const NAMES = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' } as const
  const caps = $derived(fen ? capturedBy(fen, color) : [])
  const lead = $derived(fen ? materialDiff(fen) * (color === 'w' ? 1 : -1) : 0)
  const capColor = $derived(color === 'w' ? 'black' : 'white')
</script>

<div class="playerbar {klass}" class:active>
  <span class="avatar {color}" aria-hidden="true">
    {name.trim().charAt(0).toUpperCase() || '?'}
    {#if active}
      <span class="dot"></span>
    {/if}
  </span>
  <span class="who">
    <span class="line">
      <strong>{name}</strong>
      {#if sub}
        <small>{sub}</small>
      {/if}
      {#if lead > 0}
        <b class="lead">+{lead}</b>
      {/if}
    </span>
    {#if caps.length}
      <span
        class="caps cg-wrap"
        role="img"
        aria-label={`Captured: ${caps.map((c) => NAMES[c as keyof typeof NAMES]).join(', ')}`}
      >
        {#each caps as cap, i (i)}
          <span class="cap"><piece class="{capColor} {ROLES[cap as keyof typeof ROLES]}"></piece></span>
        {/each}
      </span>
    {/if}
  </span>
  {#if accuracy !== null}
    <span class="accuracy" title="Accuracy"><strong>{accuracy.toFixed(1)}%</strong>accuracy</span>
  {/if}
  {#if clock}
    <time>{clock}</time>
  {/if}
</div>

<style>
  .playerbar {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 42px;
    padding: 4px 2px;
  }
  .avatar {
    position: relative;
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: #fff;
    color: #222;
    box-shadow: inset 0 0 0 1px var(--line);
    font-size: 15px;
    font-weight: 700;
  }
  .avatar.b {
    background: #403d39;
    color: #e6e6e6;
  }
  .dot {
    position: absolute;
    right: -1px;
    bottom: -1px;
    width: 10px;
    height: 10px;
    border: 2px solid var(--bg);
    border-radius: 50%;
    background: var(--accent);
  }
  .who {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .line {
    display: flex;
    align-items: baseline;
    gap: 7px;
    min-width: 0;
    color: var(--strong);
    font-size: 15px;
  }
  .line strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
  }
  .line small {
    font-size: 12px;
    color: var(--dim);
  }
  .lead {
    color: var(--good);
  }
  .caps {
    display: flex;
  }
  .cap {
    position: relative;
    flex: none;
    width: 22px;
    height: 21px;
  }
  .cap + .cap {
    margin-left: -8px;
  }
  /* A pale halo keeps solid black captures readable on the dark page; invisible on the light one. */
  /* biome-ignore lint/correctness/noUnknownTypeSelector: <piece> is chessground's element */
  .caps .cap piece.black {
    filter: drop-shadow(0 0 1px #fff);
  }
  /* biome-ignore lint/correctness/noUnknownTypeSelector: <piece> is chessground's element */
  .caps .cap piece {
    width: 100%;
    height: 100%;
  }
  .accuracy {
    margin-left: auto;
    flex: none;
    text-align: right;
    font-size: 11px;
    color: var(--dim);
  }
  .accuracy strong {
    display: block;
    font-size: 17px;
    font-weight: 700;
    color: var(--strong);
  }
  time {
    flex: none;
    min-width: 72px;
    padding: 1px 10px;
    background: var(--panel);
    border-radius: 3px;
    text-align: right;
    font-size: 20px;
    font-weight: 700;
    color: var(--strong);
  }
</style>
