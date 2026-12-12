<script lang="ts">
  let {
    players,
    value,
    onchange,
  }: {
    players: readonly { name: string }[]
    value: string | null
    onchange: (name: string) => void
  } = $props()
</script>

<!-- Segmented player choice, in place of a dropdown: every player visible at once. -->
<div class="pick" role="group" aria-label="Player">
  {#each players as p (p.name)}
    <button
      type="button"
      class="btn"
      title={p.name}
      class:primary={value === p.name}
      aria-pressed={value === p.name}
      onclick={() => onchange(p.name)}
    >
      {p.name}
    </button>
  {/each}
</div>

<style>
  .pick {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .pick .btn {
    max-width: 180px;
    padding: 6px 12px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
