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

import type { GameState, TrackDirection } from './gameState'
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

/**
 * Simulate stepping along the track, handling corner reversal logic.
 * Returns the path of squares traversed (not including the starting square).
 */
export interface TrackMovementResult {
  path: number[]
  destination: number
  direction: TrackDirection
  passedCorners: number[]
}

/**
 * Simulate a complete move, including the direction and newly passed corners
 * that must be persisted by the turn machine.
 */
export function calculateTrackMovement(
  state: GameState,
  playerIndex: number,
  diceSum: number,
): TrackMovementResult {
  const player = state.players[playerIndex]
  const trackLength = getTrackLength()
  let current = player.movementTrackPosition
  let direction = player.movementTrackDirection
  const path: number[] = []
  const passedCorners = new Set(player.cornersUnlocked)

  const canPass = (cornerIndex: number): boolean => {
    const corner = getSquare(cornerIndex)
    return !corner.isStart
      && !passedCorners.has(cornerIndex)
      && player.victoryPoints >= corner.vpRequired
  }

  // The stored direction already reflects any bounce made when the figure
  // arrived here, so it is kept as-is with one exception: a figure that landed
  // on the next corner with enough VP to pass it, then lost VP before moving
  // on, must now reverse. A figure standing on Start or on a corner it has
  // already passed while facing forward got there by bouncing off it moving
  // backward; turning it around again would carry it back past that wall onto
  // an earlier side, or wrap it from Start onto the final side.
  const currentSquare = getSquare(current)
  if (
    direction === 1
    && currentSquare.isCorner
    && !currentSquare.isStart
    && !passedCorners.has(current)
    && player.victoryPoints < currentSquare.vpRequired
  ) {
    direction = -1
  }

  for (let step = 0; step < diceSum; step++) {
    // Leaving a passable corner in the forward direction is the moment it has
    // actually been passed. Merely landing on it is not enough.
    const square = getSquare(current)
    if (square.isCorner && direction === 1 && canPass(current)) {
      passedCorners.add(current)
    }

    const next = direction === 1
      ? (current + 1) % trackLength
      : (current - 1 + trackLength) % trackLength

    const nextSquare = getSquare(next)

    path.push(next)
    current = next

    if (nextSquare.isCorner) {
      // Corners may only be passed in the forward progression around the
      // board. Approaching one while moving backward always causes a bounce.
      if (direction === -1 || !canPass(next)) {
        direction = direction === 1 ? -1 : 1
      }
    }
  }

  return {
    path,
    destination: current,
    direction,
    passedCorners: [...passedCorners].filter(
      (cornerIndex) => !player.cornersUnlocked.includes(cornerIndex),
    ),
  }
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
  const path = calculateTrackMovement(state, playerIndex, diceSum).path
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
  return calculateTrackMovement(state, playerIndex, diceSum).path
}
