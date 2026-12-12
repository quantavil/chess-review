<script lang="ts">
  import type { Label } from '@chessreview/core'
  import { MARKS } from './format'

  let { label, size = 18 }: { label: Label; size?: number } = $props()
</script>

<!--
  Chess.com-style classification badge: a coloured disc with a drawn shape, one per label.
  Shapes are SVG paths (DESIGN.md: no glyph characters as icons). Good is pale green, so its
  shape is drawn dark green in light mode; every other badge draws white on its colour.
  The label name is available to screen readers and as a hover title, so colour is never
  the only carrier of meaning.
-->
<span
  class="badge"
  title={label}
  style:color={label === 'Good' ? 'var(--goodmove-fg)' : '#fff'}
  style:--badge={MARKS[label]?.color ?? 'var(--dim)'}
>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="var(--badge)" />
    {#if label === 'Brilliant'}
      <path d="M12 2.8 14.1 9.9 21.2 12 14.1 14.1 12 21.2 9.9 14.1 2.8 12 9.9 9.9Z" fill="currentColor" />
    {:else if label === 'Great'}
      <path d="M12 4.6v7.8" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" fill="none" />
      <circle cx="12" cy="17.1" r="1.7" fill="currentColor" />
    {:else if label === 'Book'}
      <path
        d="M12 5.8C9.8 4.4 7 3.9 4.2 4.3v13.4c2.8-.4 5.6.1 7.8 1.5 2.2-1.4 5-1.9 7.8-1.5V4.3C17 3.9 14.2 4.4 12 5.8Z"
        stroke="currentColor"
        stroke-width="1.9"
        stroke-linejoin="round"
        fill="none"
      />
      <path d="M12 5.8v13.4" stroke="currentColor" stroke-width="1.5" fill="none" />
    {:else if label === 'Best'}
      <path
        d="M5 12.6l4.4 4.4L19 7.4"
        stroke="currentColor"
        stroke-width="3"
        stroke-linecap="round"
        stroke-linejoin="round"
        fill="none"
      />
    {:else if label === 'Excellent'}
      <path
        d="M6.4 12.4l3.5 3.5L17.7 8.3"
        stroke="currentColor"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
        fill="none"
      />
    {:else if label === 'Good'}
      <path
        d="M7.6 12.7l2.9 2.9 6.3-6.4"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        fill="none"
      />
    {:else if label === 'Inaccuracy'}
      <path
        d="M7.4 8.4c0-1.6 1.2-2.8 2.7-2.8 1.5 0 2.7 1 2.7 2.3 0 1.8-2 2.3-2.7 3.6"
        stroke="currentColor"
        stroke-width="2.1"
        stroke-linecap="round"
        fill="none"
      />
      <circle cx="9.9" cy="16.6" r="1.3" fill="currentColor" />
      <path d="M16.1 5.6v6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none" />
      <circle cx="16.1" cy="16.6" r="1.3" fill="currentColor" />
    {:else if label === 'Mistake' || label === 'Miss'}
      <path
        d="M9.2 8.4c0-1.8 1.3-3 2.9-3 1.5 0 2.8 1.1 2.8 2.6 0 1.9-2.2 2.4-2.8 4"
        stroke="currentColor"
        stroke-width="2.4"
        stroke-linecap="round"
        fill="none"
      />
      <circle cx="12" cy="17" r="1.5" fill="currentColor" />
    {:else}
      <!-- Blunder: two small question marks -->
      <path
        d="M6.3 8.6c0-1.5 1-2.5 2.2-2.5s2.1.9 2.1 2.1c0 1.4-1.6 1.9-2.1 3.2"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        fill="none"
      />
      <circle cx="8.4" cy="15.9" r="1.2" fill="currentColor" />
      <path
        d="M13.3 8.6c0-1.5 1-2.5 2.2-2.5s2.1.9 2.1 2.1c0 1.4-1.6 1.9-2.1 3.2"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        fill="none"
      />
      <circle cx="15.4" cy="15.9" r="1.2" fill="currentColor" />
    {/if}
  </svg>
  <span class="sr-only">{label}</span>
</span>

<style>
  .badge {
    display: inline-flex;
    flex: none;
    line-height: 0;
    vertical-align: middle;
  }
  .badge svg {
    display: block;
  }
</style>
