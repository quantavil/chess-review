---
name: chessreview
description: Lichess's analysis board, with the turning points first.
colors:
  bg: "light-dark(#edebe9, #161512)"
  panel: "light-dark(#fff, #262421)"
  panel2: "light-dark(#f2f1f0, #302e2c)"
  line: "light-dark(#d9d9d9, #3a3835)"
  text: "light-dark(#4d4d4d, #bababa)"
  strong: "light-dark(#222, #e3e3e3)"
  dim: "light-dark(#636363, #999794)"
  accent: "#3692e7"
  primary: "#1b78d0"
  current: "#1b5d99"
  inaccuracy: "light-dark(#1c6f9e, #56b4e9)"
  mistake: "light-dark(#8f6200, #e69f00)"
  blunder: "light-dark(#c22728, #f87171)"
  square-light: "#f0d9b5"
  square-dark: "#b58863"
  on-fill: "#fff"
  on-fill-dim: "#cfe3f5"
  shadow: "rgba(0, 0, 0, 0.18)"
  shadow-board: "rgba(0, 0, 0, 0.3)"
  coord-dark: "#946743"
  brush-green: "#629924"
  brush-red: "#db3031"
  brush-yellow: "#e69f00"
  graph-line: "#d85000"
  graph-midline: "#707070"
  graph-turn: "#777"
  gauge-black: "#403d39"
  gauge-white: "#e6e6e6"
typography:
  body:
    fontFamily: "'Noto Sans Variable', sans-serif"
    fontSize: "14px"
    lineHeight: 1.4
  heading:
    fontFamily: "'Noto Sans Variable', sans-serif"
    fontSize: "19px"
    fontWeight: 700
  coord:
    fontSize: "11px"
  caption:
    fontSize: "12px"
  small:
    fontSize: "13px"
  list:
    fontSize: "15px"
  tab:
    fontSize: "16px"
  name:
    fontSize: "17px"
  title:
    fontSize: "20px"
  puzzle-title:
    fontSize: "22px"
  brand:
    fontSize: "26px"
rounded:
  mark: "2px"
  chip: "3px"
  control: "4px"
  panel: "5px"
components:
  button:
    backgroundColor: "{colors.panel2}"
    textColor: "{colors.strong}"
    rounded: "{rounded.control}"
    padding: "9px 16px"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#fff"
---

## Overview

The app follows Lichess's analysis board and improves one thing: the moves that decided the game are
the first thing in the panel. Tokens live in `src/app.css`.

## Colors

Warm charcoal in dark, warm grey in light, switched by `color-scheme`. Blue means "where you are"
(current move, selected turning point, primary action). Red, orange and light blue are move marks and
nothing else; they always come with the mark (`??`, `?`, `?!`), so colour never carries meaning alone.

## Typography

Noto Sans, self-hosted, with tabular figures. Body is 14px; lists and tabs run 12–17px, titles 19–22px. Buttons and the top nav are bold or tracked capitals;
everything else is sentence case.

## Layout

Review, wide: eval gauge, board, 440px panel; the graph sits under the board. The board takes the
height that is left, so board and explanation are visible without scrolling. At 800px and below the
panel dissolves around a full-width board, the move list is hidden and the step controls are fixed to
the bottom of the screen.

## Elevation & Depth

Flat panels with one soft shadow; the board has a slightly stronger one. Nothing else floats except
the settings popover.

## Shapes

Small radii: 2–3px on marks and move chips, 4px on controls, 5px on panels. Board squares are square.

## Components

- Board: chessground with its brown board and cburnett pieces. Red arrow: the move played. Green
  arrow: the engine's move. The current move's classification badge is pinned to the top-right
  corner of the square its piece landed on, Chess.com-style.
- Turning-point tabs: move and mark on top, what it meant underneath; the selected one has a blue
  underline.
- Graph: White's share of the win chance around the midline, turning points as red dots.
- Icons: drawn as SVG paths in `src/shell/Icon.svelte`.

## Do's and Don'ts

- Do keep the board and the explanation of the current move on screen together.
- Do hide the engine's arrows while the reader is looking for the move themselves.
- Don't add gradients, card grids, entrance animations or glyph characters as icons.
