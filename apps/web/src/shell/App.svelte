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
  <a class="brand" href="#/">chessreview</a>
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
    display: flex;
    align-items: center;
    gap: 26px;
    height: var(--header);
    padding: 0 24px;
    font-size: 13px;
    letter-spacing: 0.02em;
    text-transform: uppercase;
  }
  a {
    color: inherit;
    text-decoration: none;
  }
  .brand {
    margin-right: 6px;
    font-size: 26px;
    letter-spacing: 0;
    text-transform: none;
    color: var(--strong);
  }
  nav {
    display: flex;
    gap: 26px;
  }
  nav a {
    padding: 8px 0;
  }
  nav a[aria-current] {
    font-weight: 700;
    color: var(--strong);
  }
  @media (max-width: 800px) {
    header {
      gap: 10px;
      padding: 0 10px;
      font-size: 11px;
    }
    nav {
      gap: 10px;
    }
    .brand {
      font-size: 17px;
      margin-right: 0;
    }
  }
</style>
