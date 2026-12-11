/** Whose puzzles to show first: the first of `names` with reviewed games, else whoever has the most. */
export function defaultPlayer(players: readonly { name: string }[], names: readonly string[]): string | null {
  for (const name of names) {
    const found = players.find((p) => p.name.toLowerCase() === name.toLowerCase())
    if (found) return found.name
  }
  return players[0]?.name ?? null
}
