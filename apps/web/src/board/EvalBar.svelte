<script lang="ts">
  import type { Eval } from '@chessreview/core'
  import { evalText } from '../shell/format'

  let {
    eval: shown,
    whiteShare,
    flipped = false,
  }: {
    eval: Eval | null
    /** White's winning chance in percent, as in the review's win series. */
    whiteShare: number
    flipped?: boolean
  } = $props()
</script>

<!--
  The vertical gauge beside the board, Lichess-style: the white fill rises from the
  White side, and the board's orientation decides which end that is. On a narrow
  screen it flattens to a strip under the board instead (parents order it there).
-->
<div
  class="evalbar"
  class:flipped
  role="img"
  aria-label={`Evaluation ${shown ? evalText(shown) : 'unknown'}`}
  style:--white="{whiteShare}%"
>
  <div class="fill"></div>
  {#if shown}
    <span class="num">{evalText(shown)}</span>
  {/if}
</div>

<style>
  .evalbar {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    background: #403d39;
  }
  .evalbar.flipped {
    justify-content: flex-start;
  }
  .fill {
    height: var(--white);
    background: #e6e6e6;
  }
  .num {
    position: absolute;
    left: 50%;
    bottom: 8px;
    transform: translateX(-50%) rotate(180deg);
    writing-mode: vertical-rl;
    padding: 4px 2px;
    background: var(--panel);
    color: var(--strong);
    font-size: 10px;
    font-weight: 700;
    line-height: 1;
    white-space: nowrap;
  }
  .evalbar.flipped .num {
    bottom: auto;
    top: 8px;
    transform: translateX(-50%);
  }
  @media (max-width: 800px) {
    .evalbar {
      flex-direction: row;
      justify-content: flex-start;
      height: 7px;
    }
    .evalbar.flipped {
      justify-content: flex-end;
    }
    .fill {
      width: var(--white);
      height: 100%;
    }
    .num {
      display: none;
    }
  }
</style>
