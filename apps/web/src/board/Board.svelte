<script lang="ts">
  import { legalUci } from '@chessreview/core'
  import { Chessground } from '@lichess-org/chessground'
  import type { Api } from '@lichess-org/chessground/api'
  import type { Config } from '@lichess-org/chessground/config'
  import type { DrawShape } from '@lichess-org/chessground/draw'
  import type { Key } from '@lichess-org/chessground/types'
  import { onMount, tick } from 'svelte'
  import { describePosition } from './describe'

  let {
    fen,
    flipped = false,
    lastMove = null,
    check = false,
    shapes = [],
    movable = true,
    onmove,
  }: {
    fen: string
    flipped?: boolean
    /** The move that led here, in UCI. */
    lastMove?: string | null
    check?: boolean
    shapes?: DrawShape[]
    movable?: boolean
    onmove?: (from: string, to: string) => void
  } = $props()

  let el: HTMLDivElement
  let api: Api | undefined

  function dests(): Map<Key, Key[]> {
    const out = new Map<Key, Key[]>()
    if (!movable) return out
    for (const uci of legalUci(fen)) {
      const from = uci.slice(0, 2) as Key
      out.set(from, [...(out.get(from) ?? []), uci.slice(2, 4) as Key])
    }
    return out
  }

  function config(): Config {
    const turn = fen.split(' ')[1] === 'b' ? 'black' : 'white'
    return {
      fen,
      orientation: flipped ? 'black' : 'white',
      turnColor: turn,
      check,
      lastMove: lastMove ? [lastMove.slice(0, 2) as Key, lastMove.slice(2, 4) as Key] : undefined,
      movable: { free: false, color: movable ? turn : undefined, dests: dests() },
      drawable: { autoShapes: shapes },
    }
  }

  onMount(() => {
    api = Chessground(el, {
      ...config(),
      animation: { enabled: !matchMedia('(prefers-reduced-motion: reduce)').matches, duration: 180 },
      movable: {
        ...config().movable,
        events: {
          // Chessground has already moved the piece; once the owner has reacted, show its position again.
          after: async (from, to) => {
            onmove?.(from, to)
            await tick()
            api?.set(config())
          },
        },
      },
      premovable: { enabled: false },
      drawable: {
        autoShapes: shapes,
        brushes: {
          green: { key: 'g', color: '#629924', opacity: 0.85, lineWidth: 10 },
          red: { key: 'r', color: '#db3031', opacity: 0.8, lineWidth: 10 },
          blue: { key: 'b', color: '#3692e7', opacity: 0.7, lineWidth: 10 },
          yellow: { key: 'y', color: '#e69f00', opacity: 0.9, lineWidth: 10 },
        },
      },
    })
    return () => api?.destroy()
  })

  // Chessground merges what it is given into its own state, so every prop is sent again on a change.
  $effect(() => api?.set(config()))
</script>

<div class="board" role="group" aria-label={`Board. ${describePosition(fen)}`}>
  <div bind:this={el} class="ground"></div>
</div>

<style>
  .board {
    width: 100%;
    aspect-ratio: 1;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
  }
  .ground {
    width: 100%;
    height: 100%;
  }
</style>
