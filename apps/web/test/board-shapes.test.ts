import { describe, expect, test } from 'vitest'
import { boardBadgeOrigin, squareOrigin } from '../src/board/shapes'

describe('squareOrigin', () => {
  test('places a8 at the top-left and h1 at the bottom-right for White', () => {
    expect(squareOrigin('a8', false)).toEqual({ x: 0, y: 0 })
    expect(squareOrigin('h1', false)).toEqual({ x: 87.5, y: 87.5 })
    expect(squareOrigin('e4', false)).toEqual({ x: 50, y: 50 })
  })

  test('mirrors both axes when the board is flipped', () => {
    expect(squareOrigin('a8', true)).toEqual({ x: 87.5, y: 87.5 })
    expect(squareOrigin('h1', true)).toEqual({ x: 0, y: 0 })
    expect(squareOrigin('e4', true)).toEqual({ x: 37.5, y: 37.5 })
  })
})

describe('boardBadgeOrigin', () => {
  test('pins the badge inside the top-right corner of the destination square', () => {
    // A square spans 12.5% of the board; the badge is 5.2% wide, inset 0.5% from the corner.
    expect(boardBadgeOrigin('e4', false)).toEqual({ left: 56.8, top: 50.5 })
    expect(boardBadgeOrigin('e4', true)).toEqual({ left: 44.3, top: 38 })
  })

  test('keeps the badge on the board at the edges', () => {
    expect(boardBadgeOrigin('a8', false)).toEqual({ left: 6.8, top: 0.5 })
    expect(boardBadgeOrigin('h1', false).left).toBeLessThan(100 - 5.2)
    expect(boardBadgeOrigin('h8', true).left).toBeLessThan(100 - 5.2)
  })
})
