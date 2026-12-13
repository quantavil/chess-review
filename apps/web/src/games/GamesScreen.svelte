<script lang="ts">
  import { moveName, parseGame } from '@chessreview/core'
  import { onMount, untrack } from 'svelte'
  import MiniBoard from '../board/MiniBoard.svelte'
  import { reviewService } from '../data'
  import type { Summary } from '../data/db'
  import { fetchMonth, listMonths, type RemoteGame } from '../import/chesscom'
  import { fetchLichessGames } from '../import/lichess'
  import Badge from '../shell/Badge.svelte'
  import { MARKS } from '../shell/format'
  import { prefs, type Source, setPrefs } from '../shell/prefs.svelte'
  import { reviewHash } from '../shell/route'
  import { accuracyText, type GameFilter, outcomeFor, rowMatches, sideIn, slipFor, speedName } from './model'

  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
  const SOURCES: [Source, string][] = [
    ['chesscom', 'chess.com'],
    ['lichess', 'Lichess'],
  ]
  /** Rows drawn at a time; also how many games Lichess is asked for. */
  const PAGE = 30

  /** What was last loaded from a site. */
  interface Loaded {
    source: Source
    user: string
    games: RemoteGame[]
    months: string[]
    month: string
    count: number
  }
  interface Row {
    id: string
    pgn: string | null
    white: string
    black: string
    result: string
    when: string
    /** Position to draw when there is no slip to show. */
    fen: string
    summary: Summary | null
    progress: number | null
  }

  let source = $state<Source>(prefs.source)
  let name = $state(prefs.player)
  let loaded = $state.raw<Loaded | null>(null)
  let busy = $state(false)
  let error = $state('')
  let pasting = $state(false)
  let pgn = $state('')
  let rows = $state.raw<Row[] | null>(null)
  /** Bumped by the review service, so rows pick up progress and finished reviews. */
  let changes = $state(0)
  let latest = 0
  let shown = $state(PAGE)
  /** Final positions by PGN: parsing is too slow to repeat on every progress step of a review. */
  const positions = new Map<string, string>()

  const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')
  const date = (ms: number) =>
    new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

  async function load(from: Source, who: string, month?: string, count = PAGE) {
    const mine = ++latest
    busy = true
    error = ''
    try {
      let next: Loaded
      if (from === 'lichess') {
        next = {
          source: from,
          user: who,
          games: await fetchLichessGames(who, count),
          months: [],
          month: '',
          count,
        }
      } else {
        const months = await listMonths(who)
        const shown = month ?? months[0] ?? ''
        next = {
          source: from,
          user: who,
          games: shown ? await fetchMonth(who, shown) : [],
          months,
          month: shown,
          count,
        }
      }
      if (mine !== latest) return
      shown = count
      loaded = next
      setPrefs({ player: who, source: from })
    } catch (e) {
      if (mine === latest) error = message(e)
    } finally {
      if (mine === latest) busy = false
    }
  }

  function finalPosition(text: string): string {
    let fen = positions.get(text)
    if (fen === undefined) {
      try {
        fen = parseGame(text).fens.at(-1)!
      } catch {
        fen = START
      }
      positions.set(text, fen)
    }
    return fen
  }

  /** A chess.com month arrives whole and is drawn a page at a time; Lichess is asked for more. */
  function more() {
    if (!loaded) return
    if (shown < loaded.games.length) shown += PAGE
    else load('lichess', loaded.user, undefined, loaded.count + PAGE)
  }

  async function remoteRows(games: RemoteGame[]): Promise<Row[]> {
    const service = await reviewService()
    const ids = await Promise.all(games.map((g) => service.idFor(g.pgn, prefs.preset)))
    const summaries = await service.summaries(ids)
    const running = new Map(
      service.active().map((a) => [a.id, a.state.total ? a.state.done / a.state.total : 0]),
    )
    return games.map((g, i) => ({
      id: ids[i]!,
      pgn: g.pgn,
      white: g.white,
      black: g.black,
      result: g.result,
      when: `${speedName(g.timeClass, g.timeControl)} · ${date(g.endTime * 1000)}`,
      fen: finalPosition(g.pgn),
      summary: summaries.get(ids[i]!) ?? null,
      progress: running.get(ids[i]!) ?? null,
    }))
  }

  /** With nothing loaded from a site, the list is what has been reviewed on this device. */
  async function savedRows(): Promise<Row[]> {
    const service = await reviewService()
    const saved = (await service.allMeta()).sort((a, b) => b.createdAt - a.createdAt)
    return saved.map((m) => ({
      id: m.id,
      pgn: null,
      white: m.white,
      black: m.black,
      result: m.result,
      when: `Reviewed ${date(m.createdAt)}`,
      fen: START,
      summary: m.summary,
      progress: null,
    }))
  }

  $effect(() => {
    const games = loaded?.games.slice(0, shown)
    void changes
    void prefs.preset
    let stale = false
    untrack(() => (games ? remoteRows(games) : savedRows()))
      .then((next) => {
        if (!stale) rows = next
      })
      .catch((e) => {
        if (!stale) error = message(e)
      })
    return () => {
      stale = true
    }
  })

  onMount(() => {
    let off = () => {}
    let gone = false
    reviewService().then((service) => {
      if (!gone) off = service.onChange(() => changes++)
    })
    if (prefs.player) load(prefs.source, prefs.player)
    return () => {
      gone = true
      off()
    }
  })

  async function start(text: string, who: string | null) {
    error = ''
    try {
      const id = await (await reviewService()).start(text, prefs.preset)
      location.hash = reviewHash(id, who)
    } catch (e) {
      error = message(e)
    }
  }

  const me = $derived(loaded?.user ?? (prefs.player || prefs.me))

  let filter = $state<GameFilter>('all')
  const FILTERS: [GameFilter, string][] = [
    ['all', 'All games'],
    ['reviewed', 'Reviewed'],
    ['to-review', 'To review'],
    ['won', 'Won'],
    ['lost', 'Lost'],
  ]
  const visible = $derived(
    rows?.filter((r) =>
      rowMatches(filter, {
        reviewed: r.summary !== null,
        outcome: outcomeFor(r.result, sideIn(r.white, r.black, me)),
      }),
    ) ?? null,
  )

  function open(row: Row) {
    const who = sideIn(row.white, row.black, me) ? me : null
    if (row.summary) location.hash = reviewHash(row.id, who)
    else if (row.pgn) start(row.pgn, who)
  }
</script>

<svelte:head><title>Games · chessreview</title></svelte:head>

<div class="games">
  <h1 class="sr-only">Your games</h1>

  <form
    class="find panel"
    onsubmit={(e) => {
      e.preventDefault()
      if (name.trim()) load(source, name.trim())
    }}
  >
    <div class="seg" role="group" aria-label="Games from">
      {#each SOURCES as [value, label] (value)}
        <button type="button" class="btn" aria-pressed={source === value} onclick={() => (source = value)}>
          {label}
        </button>
      {/each}
    </div>
    <input
      class="field"
      bind:value={name}
      aria-label="Username"
      placeholder="Username"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
    >
    <button type="submit" class="btn" disabled={busy || !name.trim()}>
      {busy ? 'Loading…' : 'Load games'}
    </button>
    <button type="button" class="btn" aria-expanded={pasting} onclick={() => (pasting = !pasting)}>
      Paste PGN
    </button>
  </form>

  {#if pasting}
    <form
      class="paste panel"
      onsubmit={(e) => {
        e.preventDefault()
        if (pgn.trim()) start(pgn, null)
      }}
    >
      <textarea
        class="field"
        bind:value={pgn}
        rows="7"
        aria-label="PGN"
        placeholder="1. e4 e5 2. Nf3 …"
        spellcheck="false"
      ></textarea>
      <button type="submit" class="btn primary" disabled={!pgn.trim()}>Review this game</button>
    </form>
  {/if}

  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}

  {#if loaded?.months.length}
    <label class="month">
      Month
      <select
        class="field"
        value={loaded.month}
        onchange={(e) => load('chesscom', loaded!.user, e.currentTarget.value)}
      >
        {#each loaded.months as m (m)}
          <option value={m}>{m}</option>
        {/each}
      </select>
    </label>
  {:else if rows?.length && !loaded}
    <h2>Reviewed on this device</h2>
  {/if}

  {#if rows?.length}
    <div class="seg filters" role="group" aria-label="Filter games">
      {#each FILTERS as [value, label] (value)}
        <button type="button" class="btn" aria-pressed={filter === value} onclick={() => (filter = value)}>
          {label}
        </button>
      {/each}
    </div>
  {/if}

  {#if rows}
    <ul>
      {#each visible as row, i (`${row.id}-${i}`)}
        {@const side = sideIn(row.white, row.black, me)}
        {@const outcome = outcomeFor(row.result, side)}
        {@const slip = row.summary ? slipFor(row.summary.worst, side) : null}
        <li>
          <button type="button" class="row panel" onclick={() => open(row)}>
            <span class="board"><MiniBoard fen={slip?.fen ?? row.fen} flipped={side === 'black'} /></span>
            <span class="who">
              <strong>{row.white} – {row.black}</strong>
              <span>{row.when}</span>
              <b class={outcome?.tone}>{outcome?.word ?? ''} {row.result.replaceAll('1/2', '½')}</b>
            </span>
            {#if row.summary}
              <span class="number"><strong>{accuracyText(row.summary.accuracy, side)}</strong>accuracy</span>
              <span class="number">
                {#if slip}
                  <strong class="slip" style:color={MARKS[slip.label].color}
                    ><Badge label={slip.label} />{moveName(slip)}</strong
                  >
                  {side ? 'your biggest slip' : 'biggest slip'}
                {:else}
                  <strong>None</strong>mistakes or blunders
                {/if}
              </span>
            {:else}
              <span></span>
              <span class="number">
                {#if row.progress === null}
                  <span class="btn primary">Review</span>
                {:else}
                  <span
                    class="track"
                    role="progressbar"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow={Math.round(row.progress * 100)}
                    aria-label="Analysis progress"
                  >
                    <span class="fill" style:width="{Math.round(row.progress * 100)}%"></span>
                  </span>
                  <strong>{Math.round(row.progress * 100)}%</strong>analysing
                {/if}
              </span>
            {/if}
          </button>
        </li>
      {:else}
        <li class="empty">
          {rows.length
            ? 'No games match this filter.'
            : loaded
              ? 'No standard games here.'
              : 'Load your games, or paste a PGN, to review one.'}
        </li>
      {/each}
    </ul>
  {/if}

  {#if loaded && (shown < loaded.games.length || (loaded.source === 'lichess' && loaded.games.length))}
    <button type="button" class="btn more" disabled={busy} onclick={more}>Load more</button>
  {/if}
</div>

<style>
  .games {
    max-width: 1000px;
    margin: 0 auto;
    padding: 8px 16px 32px;
  }
  .find {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 16px;
    padding: 12px;
  }
  .filters {
    margin-bottom: 12px;
    flex-wrap: wrap;
  }
  .track {
    display: block;
    width: 112px;
    height: 6px;
    margin-bottom: 5px;
    border-radius: 3px;
    background: var(--panel2);
    overflow: hidden;
  }
  .fill {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .find input {
    flex: 1;
    min-width: 160px;
  }
  .paste {
    display: grid;
    justify-items: start;
    gap: 8px;
    margin-bottom: 16px;
    padding: 12px;
  }
  textarea {
    width: 100%;
    resize: vertical;
  }
  .error,
  .month,
  h2 {
    display: block;
    margin-bottom: 12px;
  }
  h2 {
    font-size: 17px;
    color: var(--strong);
  }
  ul {
    list-style: none;
  }
  li {
    margin-bottom: 10px;
  }
  .row {
    display: grid;
    grid-template-columns: 104px minmax(0, 1fr) 130px 150px;
    align-items: center;
    gap: 18px;
    width: 100%;
    padding: 10px 18px 10px 10px;
    border: 0;
    color: var(--text);
    text-align: left;
    cursor: pointer;
  }
  .row:hover {
    background: var(--panel2);
  }
  .who strong,
  .who span,
  .who b {
    display: block;
  }
  .who strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 17px;
    color: var(--strong);
  }
  .who b {
    margin-top: 6px;
  }
  .won {
    color: var(--good);
  }
  .lost {
    color: var(--blunder);
  }
  .number {
    font-size: 12px;
    color: var(--dim);
  }
  .number strong {
    display: block;
    font-size: 20px;
    font-weight: 400;
    color: var(--strong);
  }
  .number strong.slip {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .empty {
    padding: 24px 0;
    text-align: center;
    color: var(--dim);
  }
  .more {
    display: block;
    margin: 16px auto 0;
  }
  @media (max-width: 800px) {
    .games {
      padding: 4px 8px 24px;
    }
    .find input {
      flex-basis: 100%;
    }
    .row {
      grid-template-columns: 92px 1fr 1fr;
      gap: 4px 12px;
      padding: 8px;
    }
    .board {
      grid-row: span 2;
    }
    .who {
      grid-column: 2 / 4;
    }
    .who strong {
      font-size: 14px;
    }
    .number strong {
      font-size: 16px;
    }
  }
</style>
