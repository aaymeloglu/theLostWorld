/**
 * Movement Track movement rules for Dinosaurs of the Lost World.
 *
 * Handles validation and path calculation for moving expedition figures
 * around the outer Movement Track, including VP-gated corner squares.
 *
 * Key rules (section 5.2):
 * - Each numbered corner can be passed through exactly once.
 * - To pass, the player must have VP >= the corner's vpRequired AND not have
 *   already passed through it.
 * - A player who qualifies MUST pass (cannot voluntarily reverse).
 * - If blocked, the player reverses direction at the corner, counting the
 *   corner square as one square of movement.
 * - Once a corner is passed, it becomes a permanent wall behind the player.
 * - The Start square is always a reversal point after the opening departure.
 */

import type { GameState } from './gameState'
import { getSquare, getTrackLength } from './board'

/**
 * Returns true if the player is allowed to pass through the given corner.
 * A corner can be passed if:
 *   (a) the player has NOT already passed it, AND
 *   (b) the player has VP >= the corner's vpRequired
 */
export function canPassCorner(
  state: GameState,
  playerIndex: number,
  cornerIndex: number,
): boolean {
  const player = state.players[playerIndex]
  const corner = getSquare(cornerIndex)

  if (corner.isStart) {
    return false
  }

  // Already passed this corner — it's now a wall
  if (player.cornersUnlocked.includes(cornerIndex)) {
    return false
  }

  return player.victoryPoints >= corner.vpRequired
}

function isInitialDepartureFromStart(state: GameState, playerIndex: number): boolean {
  const player = state.players[playerIndex]
  return player.movementTrackPosition === 0
    && state.turnNumber === 1
    && player.cornersUnlocked.length === 0
}

/**
 * Simulate stepping along the track, handling corner reversal logic.
 * Returns the path of squares traversed (not including the starting square).
 */
function simulatePath(
  state: GameState,
  playerIndex: number,
  diceSum: number,
): number[] {
  const player = state.players[playerIndex]
  const trackLength = getTrackLength()
  let current = player.movementTrackPosition
  let forward = true
  const path: number[] = []

  // If the player is already standing on a corner they can't pass,
  // they must reverse immediately (they landed here on a previous turn).
  // Exception: the Start square's VP gate only applies when wrapping around
  // the board, not when departing it at game start.
  const currentSquare = getSquare(current)
  if (
    currentSquare.isCorner &&
    !canPassCorner(state, playerIndex, current)
    && !isInitialDepartureFromStart(state, playerIndex)
  ) {
    forward = false
  }

  for (let step = 0; step < diceSum; step++) {
    // Compute next square in current direction
    const next = forward
      ? (current + 1) % trackLength
      : (current - 1 + trackLength) % trackLength

    const nextSquare = getSquare(next)

    if (nextSquare.isCorner && forward) {
      // We are about to step onto a corner square while moving forward.
      // The corner counts as one square entered.
      path.push(next)
      current = next

      if (!canPassCorner(state, playerIndex, next)) {
        // Blocked at corner — reverse direction
        forward = false
      }
      // If we can pass, we continue forward through the corner on subsequent steps.
    } else {
      path.push(next)
      current = next
    }
  }

  return path
}

/**
 * Returns the array of valid square indices the player can land on
 * after moving exactly `diceSum` squares.
 *
 * In the standard game there is exactly one valid destination per dice roll
 * (the rules are deterministic given position, VP, and corners unlocked).
 */
export function getValidTrackMoves(
  state: GameState,
  playerIndex: number,
  diceSum: number,
): number[] {
  const path = simulatePath(state, playerIndex, diceSum)
  if (path.length === 0) return []
  return [path[path.length - 1]]
}

/**
 * Returns the actual path of squares traversed (for animation purposes).
 * Shows each square stepped through, ending at the final position.
 * Does not include the starting square.
 */
export function calculateMovementPath(
  state: GameState,
  playerIndex: number,
  diceSum: number,
): number[] {
  return simulatePath(state, playerIndex, diceSum)
}
