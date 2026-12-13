<script lang="ts">
  import type { PresetName } from '@chessreview/core'
  import { reviewService } from '../data'
  import Icon from './Icon.svelte'
  import { type BoardTheme, prefs, setPrefs, type Theme } from './prefs.svelte'

  const THEMES: [Theme, string][] = [
    ['auto', 'System'],
    ['light', 'Light'],
    ['dark', 'Dark'],
  ]
  /** Square colours, light then dark; brown is the imported chessground set, the rest are flat CSS. */
  const BOARDS: [BoardTheme, string, string, string][] = [
    ['brown', 'Brown', '#f0d9b5', '#b58863'],
    ['green', 'Green', '#eeeed2', '#769656'],
    ['blue', 'Blue', '#dee3e6', '#8ca2ad'],
    ['grey', 'Grey', '#f0f0f0', '#9e9e9e'],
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
    <legend>Board colours</legend>
    <div class="swatches">
      {#each BOARDS as [value, label, light, dark] (value)}
        <button
          type="button"
          class="swatch"
          class:selected={prefs.board === value}
          aria-pressed={prefs.board === value}
          aria-label={`${label} board`}
          title={label}
          style:background="conic-gradient({dark} 0 25%, {light} 0 50%, {dark} 0 75%, {light} 0)"
          onclick={() => setPrefs({ board: value })}
        ></button>
      {/each}
    </div>
    <label>
      <input
        type="checkbox"
        checked={prefs.coords}
        onchange={(e) => setPrefs({ coords: e.currentTarget.checked })}
      >
      Coordinates
    </label>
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
    inset: calc(var(--header) + 8px) 16px auto auto;
    width: 292px;
    max-width: calc(100vw - 24px);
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
  input[type="checkbox"] {
    accent-color: var(--accent);
  }
  .swatches {
    display: flex;
    gap: 8px;
  }
  .swatch {
    width: 44px;
    height: 32px;
    border: 1px solid var(--line);
    border-radius: 4px;
    cursor: pointer;
  }
  .swatch.selected {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
  p {
    margin-top: 4px;
    font-size: 12px;
    color: var(--dim);
  }
</style>
