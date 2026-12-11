# Scripts

| Script               | What                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `copy-engine.mjs`    | Copies the Stockfish WASM build into `apps/web/public/engine` (runs before `dev`/`build`). |
| `build-openings.mjs` | Builds `packages/core/src/data/openings.json` from `data/openings.tsv` (`bun run data`).   |
| `review-games.ts`    | Reviews a PGN file with the shipped engine in Node and writes the reviews as JSON lines.   |
| `explain-corpus.ts`  | Runs the tactic explanations over those reviews and reports coverage; `--print` to audit.  |
| `tactics-eval.ts`    | Measures the tactic detectors against the theme tags of the Lichess puzzle database.       |
| `label-audit.ts`     | Audits the move labels over a set of reviews; for reviewing label thresholds.              |

The `.ts` scripts run with Bun and are type-checked by `bun run typecheck`.

## Measuring the explanations

    bun run review-games data/corpus/lichess-40.pgn /tmp/reviews.ndjson --preset standard
    bun run explain-corpus /tmp/reviews.ndjson            # coverage by label and by kind
    bun run explain-corpus /tmp/reviews.ndjson --print    # every explanation with its board

Reviewing the 40-game corpus takes about seven minutes on four cores. Results are deterministic, so
the same corpus, preset and engine always give the same explanations.

For the detectors on their own, download the [Lichess puzzle database](https://database.lichess.org/#puzzles)
(CC0), convert the CSV rows to JSON lines with the fields `PuzzleId`, `FEN`, `Moves` and `Themes`, and run

    bun run tactics-eval puzzles.ndjson [limit] [--examples fork]

`--examples <kind>` prints puzzles where the detector fired but Lichess did not tag that theme, for
checking by hand.
