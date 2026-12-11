<script lang="ts">
  import { reviewService } from '../data'
  import { formatRemaining } from '../data/eta'
  import type { JobState } from '../data/reviews'
  import ReviewView from './ReviewView.svelte'

  let { id, me, ply }: { id: string; me: string | null; ply: number } = $props()

  let job = $state.raw<JobState | null>(null)

  $effect(() => {
    let off = () => {}
    let stale = false
    reviewService().then((service) => {
      if (!stale) off = service.subscribe(id, (state) => (job = state))
    })
    return () => {
      stale = true
      off()
    }
  })

  async function cancel() {
    ;(await reviewService()).cancel(id)
    location.hash = '#/'
  }
</script>

{#if job?.status === 'done'}
  <ReviewView review={job.review} {me} initialPly={ply} />
{:else if job?.status === 'running'}
  <div class="panel notice">
    <h1>Analysing the game</h1>
    <p role="status">
      {#if job.total}
        {job.done} of {job.total} positions{job.etaMs === null ? '' : `. ${formatRemaining(job.etaMs)}.`}
      {:else}
        Waiting for the engine…
      {/if}
    </p>
    <progress max={job.total || 1} value={job.done} aria-label="Analysis progress"></progress>
    <button type="button" class="btn" onclick={cancel}>Cancel</button>
  </div>
{:else if job?.status === 'error'}
  <div class="panel notice">
    <h1>The analysis didn’t finish</h1>
    <p class="error" role="alert">{job.message}</p>
    <a class="btn" href="#/">Go to your games</a>
  </div>
{:else if job?.status === 'missing'}
  <div class="panel notice">
    <h1>No review here</h1>
    <p>This review isn’t saved on this device. Open the game again to analyse it.</p>
    <a class="btn" href="#/">Go to your games</a>
  </div>
{/if}

<style>
  progress {
    display: block;
    width: 100%;
    height: 8px;
    margin-bottom: 16px;
    accent-color: var(--accent);
  }
</style>
