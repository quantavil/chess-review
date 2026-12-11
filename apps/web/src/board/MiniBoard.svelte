<script lang="ts">
  let { fen, flipped = false }: { fen: string; flipped?: boolean } = $props()

  const ROLES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' } as const

  const pieces = $derived.by(() => {
    const out: { key: string; role: string; color: string; x: number; y: number }[] = []
    const rows = fen.split(' ')[0]!.split('/')
    rows.forEach((row, rank) => {
      let file = 0
      for (const ch of row) {
        if (/\d/.test(ch)) {
          file += Number(ch)
          continue
        }
        out.push({
          key: `${file}${rank}`,
          role: ROLES[ch.toLowerCase() as keyof typeof ROLES],
          color: ch === ch.toUpperCase() ? 'white' : 'black',
          x: (flipped ? 7 - file : file) * 12.5,
          y: (flipped ? 7 - rank : rank) * 12.5,
        })
        file++
      }
    })
    return out
  })
</script>

<!-- Chessground's own board and piece styles, without a board instance per row. -->
<div class="cg-wrap mini" aria-hidden="true">
  <cg-board></cg-board>
  {#each pieces as p (p.key)}
    <piece class="{p.color} {p.role}" style:left="{p.x}%" style:top="{p.y}%"></piece>
  {/each}
</div>

<style>
  .mini {
    width: 100%;
    aspect-ratio: 1;
    border-radius: 2px;
    overflow: hidden;
  }
</style>
