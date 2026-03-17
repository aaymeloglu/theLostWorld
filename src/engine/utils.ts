/**
 * Shared utility functions for the game engine.
 */

/**
 * Fisher-Yates shuffle. Returns a new array; does not mutate the input.
 */
export function shuffle<T>(arr: T[]): T[] {
  const result = [...arr]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/**
 * If `deck` is empty and `discard` has cards, shuffle discard into deck.
 * Mutates both arrays in-place.
 */
export function reshuffleDeckIfEmpty<T>(deck: T[], discard: T[]): void {
  if (deck.length === 0 && discard.length > 0) {
    deck.push(...shuffle(discard))
    discard.length = 0
  }
}
