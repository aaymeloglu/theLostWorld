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

  // If the player is already standing on a corner they can't pass,
  // they must reverse immediately (they landed here on a previous turn).
  // Exception: the Start square's VP gate only applies when wrapping around
  // the board, not when departing it at game start.
  const currentSquare = getSquare(current)
  if (currentSquare.isStart && isInitialDepartureFromStart(state, playerIndex)) {
    direction = 1
  } else if (currentSquare.isCorner && direction === 1 && !canPass(current)) {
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
