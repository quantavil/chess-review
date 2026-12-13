<script lang="ts">
  import GamesScreen from '../games/GamesScreen.svelte'
  import ImportScreen from '../import/ImportScreen.svelte'
  import PlayScreen from '../play/PlayScreen.svelte'
  import PuzzleScreen from '../puzzles/PuzzleScreen.svelte'
  import ReviewScreen from '../review/ReviewScreen.svelte'
  import { router } from './router.svelte'
  import Settings from './Settings.svelte'

  const route = $derived(router.route)

  // The "Review" tab returns to the game last looked at.
  let lastReview = $state<string | null>(null)
  $effect(() => {
    if (route.name === 'review') lastReview = router.hash
  })
</script>

<header>
  <a class="brand" href="#/" aria-label="chessreview">
    <svg class="mark" viewBox="0 0 32 32" aria-hidden="true">
      <clipPath id="brand-clip"><rect width="32" height="32" rx="7" /></clipPath>
      <g clip-path="url(#brand-clip)">
        <rect width="32" height="32" fill="#b58863" />
        <rect width="16" height="16" fill="#f0d9b5" />
        <rect x="16" y="16" width="16" height="16" fill="#f0d9b5" />
      </g>
    </svg>
    <span class="word">chess<strong>review</strong></span>
  </a>
  <nav>
    <a href="#/" aria-current={route.name === 'games' ? 'page' : undefined}>Games</a>
    {#if lastReview}
      <a href={lastReview} aria-current={route.name === 'review' ? 'page' : undefined}>Review</a>
    {/if}
    <a href="#/play" aria-current={route.name === 'play' ? 'page' : undefined}>Play</a>
    <a href="#/puzzles" aria-current={route.name === 'puzzles' ? 'page' : undefined}>Puzzles</a>
  </nav>
  <Settings />
</header>

<main>
  {#if route.name === 'review'}
    {#key route.id}
      <ReviewScreen id={route.id} me={route.me} ply={route.ply} />
    {/key}
  {:else if route.name === 'play'}
    <PlayScreen />
  {:else if route.name === 'puzzles'}
    <PuzzleScreen />
  {:else if route.name === 'import'}
    {#key router.hash}
      <ImportScreen hash={router.hash} />
    {/key}
  {:else}
    <GamesScreen />
  {/if}
</main>

<style>
  header {
    position: sticky;
    top: 0;
    z-index: 30;
    display: flex;
    align-items: center;
    gap: 22px;
    height: var(--header);
    padding: 0 20px;
    border-bottom: 1px solid var(--line);
    background: var(--bg);
    font-size: 13px;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }
  a {
    color: inherit;
    text-decoration: none;
  }
  .brand {
    display: flex;
    flex: none;
    align-items: center;
    gap: 10px;
  }
  .mark {
    width: 28px;
    height: 28px;
  }
  .word {
    font-size: 23px;
    text-transform: none;
    color: var(--dim);
  }
  .word strong {
    font-weight: 800;
    color: var(--strong);
  }
  nav {
    display: flex;
    align-self: stretch;
    flex: 1;
    min-width: 0;
    gap: 4px;
    overflow-x: auto;
  }
  nav a {
    position: relative;
    display: flex;
    flex: none;
    align-items: center;
    padding: 0 13px;
    white-space: nowrap;
  }
  nav a:hover {
    color: var(--strong);
    background: var(--panel2);
  }
  nav a[aria-current] {
    font-weight: 700;
    color: var(--strong);
  }
  nav a[aria-current]::after {
    content: "";
    position: absolute;
    right: 10px;
    bottom: 0;
    left: 10px;
    height: 3px;
    border-radius: 3px 3px 0 0;
    background: var(--accent);
  }
  @media (max-width: 800px) {
    header {
      gap: 8px;
      padding: 0 8px;
      font-size: 11px;
    }
    .word {
      display: none;
    }
    nav a {
      padding: 0 9px;
    }
  }
</style>
