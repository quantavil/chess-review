# chessreview

Review your chess games in the browser. Stockfish runs on your own CPU, so there is no server, no account,
and your games never leave your device.

- **Review**: the turning points first, each move labelled, why a mistake was a mistake, and a better line
  you can play through or try yourself.
- **Games**: load them by chess.com or Lichess username, or paste a PGN.
- **Play**: a game against the computer on this device, at three strengths, with the eval bar, captured
  pieces and material shown — and the finished game one click from a review.
- **Puzzles**: your own mistakes, asked again until they stick.

Board colours (brown, green, blue, grey) and coordinates are in Settings, next to the analysis depth.

A fork of [imrajyavardhan12/chess-review](https://github.com/imrajyavardhan12/chess-review), rebuilt with a
Lichess-style analysis board.

## Develop

Needs [Bun](https://bun.sh) 1.4+ and Node 22+ (tests and Playwright run on Node).

    bun install
    bun run dev          # http://localhost:5173
    bun run check        # types, lint, formatting, unit and integration tests with real Stockfish
    bun run e2e          # builds, then drives the production build in a browser
    bun run budget       # after a build: the download stays within its size budget

The first time, install the test browser with `cd apps/web && bunx playwright install chromium`.

## Layout

| Path              | What                                                                     |
| ----------------- | ------------------------------------------------------------------------ |
| `packages/core`   | Pure review logic: labels, accuracy, explanations, opening book, puzzles |
| `packages/engine` | UCI client, Web Worker and Node transports, parallel engine pool         |
| `apps/web/src`    | The Svelte app: one folder per screen, plus `board/`, `data/`, `shell/`  |

## Opening a game from another tool

Link to `#/import?z=<PGN, deflate-raw then base64url>` (or `#/import?pgn=<PGN>`), with `&u=White` or
`&u=Black` to say which side is yours. The PGN stays in the URL fragment, so it is never sent to a server.

## How moves are labelled

Win chance comes from the engine evaluation (the Lichess formula). A move is labelled by how much win chance
it gave up:

| Label                          | Rule                                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------------------- |
| Brilliant                      | within 2% of best, gives up 2+ pawns by exchange, game not already decided (45–90%)           |
| Great                          | the best move, runner-up 20%+ worse, in a contested position (25–75%), and not a recapture    |
| Book                           | the position is on a known opening line                                                       |
| Best / Excellent / Good        | engine's choice / gave up up to 2% / up to 5%                                                 |
| Inaccuracy / Mistake / Blunder | gave up up to 10% / 20% / more                                                                |
| Miss                           | a mistake or blunder right after the opponent made one (10%+), from an at-least-even position |

Explanations come from the engine's own lines by fixed rules, never from a language model. These are
heuristics, not chess.com's rules, so labels differ from theirs.

## Hosting

`.github/workflows/pages.yml` builds with `BASE_PATH=/chess-review/` and deploys to GitHub Pages. The
Content-Security-Policy is written into the page at build time (`apps/web/vite.config.ts`).

## Licence

GPL-3.0-or-later (see `LICENSE`). The bundled engine is Stockfish.js by Nathan Rugg and Chess.com, LLC, built
from Stockfish by the Stockfish developers, also GPL-3.0. The board is [chessground](https://github.com/lichess-org/chessground),
GPL-3.0. Opening data: [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings), CC0.
