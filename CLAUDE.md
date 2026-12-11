# chessreview

Chess game review that runs entirely in the browser (Stockfish WASM in Web Workers, no backend). Bun workspace:
`packages/core` (pure review logic), `packages/engine` (Stockfish), `apps/web` (Svelte 5 UI, chessground).

## Commands

- `bun run check`: case clashes, types, lint and format (Biome), unit and integration tests with real Stockfish
- `bun run e2e`: production build, then Playwright against that build and its CSP
- `bun run build && bun run budget`: download-size budget
- `bun run tactics-eval`, `label-audit`, `explain-corpus`: precision of detectors, labels and explanations

## Verify before you say done

- Every change: run `bun run check` and quote its summary line (`Tests 346 passed`).
- Changed `apps/web`, the engine worker or routing: also run `bun run e2e`.
- UI: open it in Playwright at desktop width and 390 px, in light and dark, and look at the screenshots.
- Bug fix: first write the test that fails because of the bug.
- Detector, label or explanation change: run the matching corpus script and report its numbers.
- Never retry, skip or loosen a test to get green. A flaky test is a bug: find its cause.

## Rules

- `packages/core` stays pure: its tsconfig has `types: []`, so no DOM or Node APIs.
- `packages/core` must reproduce the golden fixtures (`packages/core/test/fixtures/`) exactly. To change a
  review rule (label thresholds, accuracy, `ANALYSIS_VERSION`), follow "Changing a rule" in CONTRIBUTING.md.
  Never edit a fixture by hand.
- No LLM calls, telemetry or third-party APIs. Widen the CSP (`apps/web/vite.config.ts`) only for one named
  origin, with an e2e test for it.
- The `#/import?z=` link is used by an outside tool: keep it working.
- UI follows Lichess's analysis board: "Things to avoid" in CONTRIBUTING.md.
- `main` takes PRs only. Use the template: Summary, Evidence, Decisions, Not done.
