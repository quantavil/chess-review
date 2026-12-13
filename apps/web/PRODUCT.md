# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Svelte 5 with Vite, chessground for the board, Bun and Biome. `packages/core` and `packages/engine` are kept.

## Users

The owner, a chess player, right after finishing a game. They often arrive from the "Open interactive review"
button of their own userscript (Super Chess Bot). Desktop and phone matter equally, and each gets its own layout.

## Product Purpose

Show where a finished game turned. The first thing wanted from a review is the few moves that decided it, and
jumping between them. Explanations and better lines support that. Mistakes can then be drilled as puzzles.

## Positioning

The engine runs on the player's device: no account, no server, and nothing is uploaded. Explanations come from
the engine's output by fixed rules, never from a language model.

## Operating Context

A game arrives by chess.com or Lichess username, pasted PGN, or a `#/import?z=…` link (deflate-raw, base64url).
Analysis takes a while on the device, so waiting is part of the experience.

## Capabilities and Constraints

- In scope: game import, game review, puzzles made from the player's own mistakes, and playing
  against the computer locally (no online opponents: there is no server) at three search
  strengths, with the finished game one click from a review and its PGN copyable.
- Dropped: Insights statistics, share links, offline mode, the downloadable full engine.
- No backward compatibility: old saved reviews and backups do not need to load.
- The `#/import?z=…` link contract must keep working.
- Static hosting (GitHub Pages). GPL-3.0-or-later, forked from `imrajyavardhan12/chess-review`.
- Keep it light.

## Brand Commitments

The look and layout follow Lichess's analysis board, and improve on it. The owner chose this after rejecting
two rounds of other directions. The owner also rejects the current look and anything that reads as generic AI
output.

## Product Principles

1. Turning points first.
2. The board and the explanation of the current move are visible together, without scrolling.
3. Every claim on screen follows from engine output.
4. A feature that does not serve post-game review is left out.

## Accessibility & Inclusion

Keep what exists: keyboard stepping through moves, text description of the position, reduced-motion support.
