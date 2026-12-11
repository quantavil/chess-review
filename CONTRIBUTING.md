# Contributing

chessreview reviews chess games entirely in the browser: no backend, no accounts, no tracking. Keep it
that way, and keep it light. Setup and commands are in the [README](README.md).

## Before you open a pull request

    bun run check     # types, lint, formatting, unit and integration tests
    bun run e2e       # browser tests against the production build and its CSP
    bun run budget    # after a build

All three run in CI. Never retry or loosen an assertion to make a test pass, and never skip one. For UI
changes, look at it at desktop width and at 390 px, in light and dark.

## Where things go

| Change                                    | Put it in                                      |
| ----------------------------------------- | ---------------------------------------------- |
| Anything about chess or the review itself | `packages/core`, as a pure function with tests |
| Talking to Stockfish                      | `packages/engine`                              |
| Storage, queues, live analysis            | `apps/web/src/data`                            |
| Getting a game in                         | `apps/web/src/import`                          |
| A screen and its logic                    | its folder: `games/`, `review/`, `puzzles/`    |
| Anything every screen uses                | `shell/`, `board/`                             |

Screen logic goes in a plain `.ts` file beside the `.svelte` one, so it can be tested without a browser.

## Rules that keep reviews trustworthy

- **Reviews are reproducible.** One thread, a 16 MB hash, `ucinewgame` before each search, node-limited
  searches, `searchmoves` in sorted UCI order. Don't change these without changing `ANALYSIS_VERSION`.
- **The golden fixtures are frozen.** `packages/core` must reproduce `packages/core/test/fixtures/` exactly.
  Never edit one by hand.
- **Changing a rule** (a label threshold, the accuracy formula): bump `ANALYSIS_VERSION` in
  `packages/core/src/rules.ts`, which makes stored reviews run again, and explain the evidence in the pull
  request. The fixtures came from a Python implementation that has been removed, so such a change must also
  add the script that regenerates them.
- **Explanations are deterministic.** No LLM or remote API: everything a review says follows from the
  engine's output.

## Things to avoid

- Telemetry, analytics, trackers, or any paid or third-party API.
- Loosening the Content-Security-Policy in `apps/web/vite.config.ts`. A new origin means adding exactly
  that origin, with an e2e test that uses it.
- Dependencies without a reason.
- Design drift: the app follows Lichess's analysis board (brown board, cburnett pieces, flat panels, Noto
  Sans, blue for the current move). No gradients, card grids or entrance animations.

## Code and commits

Biome formats and lints (`bun run format`). Comment the why, not the what. Commit messages are one short
imperative line. One focused change per pull request, using the template.

## Licence

By contributing you agree that your work is licensed under GPL-3.0-or-later.
