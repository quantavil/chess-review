<script lang="ts">
  import type { PresetName } from '@chessreview/core'
  import { reviewService } from '../data'
  import Icon from './Icon.svelte'
  import { prefs, setPrefs, type Theme } from './prefs.svelte'

  const THEMES: [Theme, string][] = [
    ['auto', 'System'],
    ['light', 'Light'],
    ['dark', 'Dark'],
  ]
  const DEPTHS: [PresetName, string][] = [
    ['quick', 'Quick'],
    ['standard', 'Standard'],
    ['deep', 'Deep'],
  ]

  async function erase() {
    if (!confirm('Delete every saved review and puzzle on this device?')) return
    await (await reviewService()).clearAll()
    location.hash = '#/'
    location.reload()
  }
</script>

<button type="button" class="gear" popovertarget="settings" aria-label="Settings">
  <Icon name="gear" size={20} />
</button>

<div id="settings" popover class="panel">
  <fieldset>
    <legend>Theme</legend>
    {#each THEMES as [value, label] (value)}
      <label>
        <input
          type="radio"
          name="theme"
          checked={prefs.theme === value}
          onchange={() => setPrefs({ theme: value })}
        >
        {label}
      </label>
    {/each}
  </fieldset>
  <fieldset>
    <legend>Analysis depth</legend>
    {#each DEPTHS as [value, label] (value)}
      <label>
        <input
          type="radio"
          name="preset"
          checked={prefs.preset === value}
          onchange={() => setPrefs({ preset: value })}
        >
        {label}
      </label>
    {/each}
    <p>Deeper analysis is slower. Applies to games reviewed from now on.</p>
  </fieldset>
  <p>
    Reviews and puzzles are saved only on this device, in this browser's IndexedDB storage — never uploaded or
    synced. Clearing this site's data deletes them.
  </p>
  <button type="button" class="btn" onclick={erase}>Delete saved data</button>
</div>

<style>
  .gear {
    margin-left: auto;
    display: flex;
    padding: 8px;
    border: 0;
    background: none;
    color: inherit;
    cursor: pointer;
  }
  [popover] {
    position: fixed;
    inset: 56px 16px auto auto;
    width: 260px;
    padding: 14px 16px;
    border: 1px solid var(--line);
    color: var(--text);
    text-transform: none;
  }
  fieldset {
    border: 0;
    margin-bottom: 14px;
  }
  legend {
    margin-bottom: 6px;
    font-weight: 700;
    color: var(--strong);
  }
  label {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 3px 0;
    cursor: pointer;
  }
  p {
    margin-top: 4px;
    font-size: 12px;
    color: var(--dim);
  }
</style>
