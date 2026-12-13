<script lang="ts" module>
  const PATHS = {
    first: 'M7 5v14M19 5l-9 7 9 7z',
    prev: 'M16 5l-9 7 9 7z',
    next: 'M8 5l9 7-9 7z',
    last: 'M17 5v14M5 5l9 7-9 7z',
    flip: 'M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4',
    plus: 'M12 5v14M5 12h14',
    undo: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
    flag: 'M4 21V4M4 4c4-2.5 8 2.5 12 0v9c-4 2.5-8-2.5-12 0',
    copy: 'M9 9h11v11H9zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
    check: 'M20 6 9 17l-5-5',
    x: 'M18 6 6 18M6 6l12 12',
    bulb: 'M15 14c.2-1 .7-1.7 1.5-2.5A5 5 0 1 0 7.5 11.5c.8.8 1.3 1.5 1.5 2.5M9 18h6M10 22h4',
    gear: 'M12 9a3 3 0 100 6 3 3 0 000-6zM10.6 2h2.8l.5 2.7 1.7.7 2.3-1.6 2 2-1.6 2.3.7 1.7 2.7.5v2.8l-2.7.5-.7 1.7 1.6 2.3-2 2-2.3-1.6-1.7.7-.5 2.7h-2.8l-.5-2.7-1.7-.7-2.3 1.6-2-2 1.6-2.3-.7-1.7-2.7-.5v-2.8l2.7-.5.7-1.7-1.6-2.3 2-2 2.3 1.6 1.7-.7z',
  }
  const SOLID = new Set(['first', 'prev', 'next', 'last'])
  export type IconName = keyof typeof PATHS
</script>

<script lang="ts">
  let { name, size = 22 }: { name: IconName; size?: number } = $props()
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill={SOLID.has(name) ? 'currentColor' : 'none'}
  stroke="currentColor"
  stroke-width={name === 'gear' ? 1.6 : 2}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={PATHS[name]} />
</svg>
